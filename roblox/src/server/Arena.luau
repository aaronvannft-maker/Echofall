--!nonstrict
-- Arène, déroulé du serveur du web (src/server.js : startRound, roundInfo, checkRound, finishArena) :
-- deux équipes sur la petite carte de 7 secteurs, chacune part de son secteur ; à chaque manche, tout le
-- monde revient en vie avec l'équipement imposé (ArenaKit) et la règle de la manche ; 3 s de gel sans
-- dégâts ; après 70 s, prolongation : la zone se referme vers le centre et blesse ceux qui sont dehors.
-- La dernière équipe debout gagne la manche ; la première à la majorité gagne le match.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local HttpService = game:GetService("HttpService")
local Players = game:GetService("Players")
local Config = require(ReplicatedStorage.Shared.Gen.config)
local W = require(ReplicatedStorage.Shared.Gen.world)
local Scale = require(ReplicatedStorage.Shared.World.Scale)
local ArenaKit = require(ReplicatedStorage.Shared.Logic.ArenaKit)
local Actors = require(script.Parent.Combat.Actors)
local Damage = require(script.Parent.Combat.Damage)
local Cosmetic = require(script.Parent.Combat.Cosmetic)
local ProfileService = require(script.Parent.ProfileService)
local Bots = require(script.Parent.Bots)
local Brain = require(script.Parent.Bots.Brain)
local Remotes = require(script.Parent.Remotes)

local S = Scale.S
local BASE_GRAVITY = 60 -- gravité du projet (default.project.json)
local OT = Config.ARENA_OT
local Arena = {}
local roundEv = Remotes.event("Round")
local A = nil -- état du match (nil hors arène)

local function now(): number
	return workspace:GetServerTimeNow()
end

-- secondes de match (départ = 0), comme le temps du serveur du web
local function clock(): number
	return now() - A.start
end

local function info()
	return {
		n = A.round,
		max = A.max,
		score = { A.score[1], A.score[2] },
		need = A.need,
		live = A.start + A.liveAt,
		rule = A.rule or "normal",
		ot = if A.ot > 0 then A.start + A.ot else 0,
	}
end

local function publish(extra)
	local m = info()
	ReplicatedStorage:SetAttribute("Round", HttpService:JSONEncode(m))
	if extra then
		for k, v in extra do
			m[k] = v
		end
		roundEv:FireAllClients(m)
	end
end

-- pose le modèle debout, pieds en feet (studs), tourné vers le centre de l'arène
local function stand(model: Model, feet: Vector3)
	local hum = model:FindFirstChildOfClass("Humanoid")
	local root = model:FindFirstChild("HumanoidRootPart") :: BasePart?
	local up = (if hum then hum.HipHeight else 2) + (if root then root.Size.Y / 2 else 1)
	local p = feet + Vector3.new(0, up, 0)
	model:PivotTo(CFrame.lookAt(p, Vector3.new(0, p.Y, 0)))
end

-- corps neuf du joueur (habillé, aura) posé en feet
local function body(a, feet: Vector3)
	if a.bot then
		Bots.place(a, CFrame.new(feet))
		if a.model then
			stand(a.model, feet)
		end
		return
	end
	local p = a.player
	if not p or not p.Parent then
		return
	end
	a.model = nil -- l'ancien corps ne doit plus rien signaler (mort à sa destruction)
	p:LoadCharacterAsync()
	local char = p.Character
	if not char then
		return
	end
	if a.cos then
		Cosmetic.dress(char, a.cos.skin)
		Cosmetic.aura(char, a.cos)
	end
	stand(char, feet)
	Actors.attach(a, char)
end

local function equip(a, kit)
	a.inv = {
		slots = { kit.slots[1] and table.clone(kit.slots[1]) or false, kit.slots[2] and table.clone(kit.slots[2]) or false },
		active = if kit.slots[1] then 1 else 3,
		ammo = table.clone(kit.ammo),
		items = table.clone(kit.items),
		armor = kit.armor,
	}
end

function Arena.startRound()
	local world = A.world
	A.round += 1
	A.rule = ArenaKit.rule(A.round, A.bag, function(lo, hi)
		return A.rnd:NextInteger(lo, hi)
	end)
	workspace.Gravity = BASE_GRAVITY * (if A.rule == "lowgrav" then ArenaKit.LOWGRAV else 1)
	local kit = ArenaKit.kit(A.round, A.rule)
	local count = { 0, 0 }
	A.liveAt = clock() + ArenaKit.LIVE_DELAY
	A.ot = A.liveAt + OT.after
	A.nextAt, A.endAt = 0, 0
	publish({ start = true })
	for _, a in Actors.all() do
		if a.left or (a.player and not a.player.Parent) then
			continue
		end
		local h = A.side[a.team] or world.hexes[1]
		local dx, dz = ArenaKit.spot(count[a.team] or 0)
		count[a.team] = (count[a.team] or 0) + 1
		local x, z = h.cx + dx, h.cz + dz
		a.st, a.dying, a.echoUsed, a.lastAtk = "alive", nil, true, nil
		a.place = 0
		equip(a, kit)
		task.spawn(function()
			body(a, Vector3.new(x, world:groundAt(x, z) + 0.2, z) * S)
			if a.hum then
				a.hum.Health = a.hum.MaxHealth
			end
			Actors.setShield(a, Actors.shieldMax(a))
			Actors.equip(a)
			Actors.sync(a)
		end)
	end
end

-- appelée à chaque mort : fin de manche quand une équipe n'a plus personne debout
function Arena.checkRound()
	if not A or A.nextAt > 0 or A.endAt > 0 or A.done then
		return
	end
	local alive = { 0, 0 }
	for _, o in Actors.all() do
		if o.st ~= "dead" and not o.left and alive[o.team] then
			alive[o.team] += 1
		end
	end
	local win, over = ArenaKit.decide(alive[1], alive[2], A.score, A.round, A.need, A.max)
	if win == nil then
		return
	end
	A.ot = 0
	publish({ win = win, done = true, over = over })
	if over then
		A.endAt = clock() + 3
	else
		A.nextAt = clock() + 4.5
	end
end

-- équipe gagnante du match (0 : égalité) et places : 1 pour les gagnants (tous en cas d'égalité), 2 sinon
function Arena.winner(): number
	local win = if A.score[1] > A.score[2] then 1 elseif A.score[2] > A.score[1] then 2 else 0
	for _, o in Actors.all() do
		o.place = if win == 0 or o.team == win then 1 else 2
	end
	return win
end

function Arena.tick()
	if not A or A.done then
		return
	end
	local t = clock()
	if A.nextAt > 0 and t >= A.nextAt then
		Arena.startRound()
	end
	if A.endAt > 0 and t >= A.endAt then
		A.done = true
		task.spawn(A.finish, Arena.winner(), { A.score[1], A.score[2] })
		return
	end
	-- prolongation : hors de la zone qui rétrécit, on perd des PV
	local R = W.otRadius(A.ot, t, OT)
	if R < math.huge and t - A.otLast >= 0.5 then
		A.otLast = t
		for _, a in Actors.all() do
			local r = a.root
			if a.st == "alive" and r and Vector2.new(r.Position.X, r.Position.Z).Magnitude / S > R then
				Damage.apply(a, OT.dps / 2, nil, "storm")
			end
		end
	end
end

-- dégâts : rien pendant le gel du début de manche ; poings plus forts avec la règle « Ancre seulement »
local function scale(_v, amt: number, _att, w: string): number
	if not A or clock() < A.liveAt then
		return 0
	end
	if w == "fists" and A.rule == "anchor" then
		return amt * ArenaKit.FISTS_K
	end
	return amt
end

-- bots : à la chasse de l'ennemi le plus proche ; en prolongation, ils restent dans la zone
local function hunt(a): Vector3?
	local p = a.root.Position
	local R = W.otRadius(A.ot, clock(), OT)
	if R < math.huge and Vector2.new(p.X, p.Z).Magnitude / S > R - 10 then
		return Vector3.new(p.X * 0.2, p.Y, p.Z * 0.2)
	end
	local best, bd = nil, math.huge
	for _, o in Actors.all() do
		if o.team ~= a.team and o.st == "alive" and o.root then
			local d = (o.root.Position - p).Magnitude
			if d < bd then
				best, bd = o, d
			end
		end
	end
	return if best then best.root.Position + Vector3.new(A.rnd:NextNumber(-6, 6), 0, A.rnd:NextNumber(-6, 6)) * S else nil
end

-- équipe d'un joueur qui arrive en cours de match : la moins nombreuse
local function smallerTeam(): number
	local n = { 0, 0 }
	for _, a in Actors.all() do
		if n[a.team] then
			n[a.team] += 1
		end
	end
	return if n[2] < n[1] then 2 else 1
end

local function newPlayer(p: Player, team: number)
	local a = Actors.new(p.DisplayName, team, false, p)
	local prof = ProfileService.wait(p, 8)
	a.cos = if prof then Cosmetic.of(prof) else nil
	a.elo = if prof then prof.p.ranked.elo else 1000
	return a
end

-- joueur arrivé après le début : il regarde et rejoint la manche suivante
function Arena.join(p: Player)
	if not A or Actors.ofPlayer(p) or not p.Parent then
		return
	end
	local a = newPlayer(p, smallerTeam())
	a.st = "dead"
end

-- opts : { world, start (heure serveur du départ), size, rounds, rnd, finish (équipe, score) }
function Arena.start(opts)
	local world = opts.world
	local side = {}
	for _, h in world.hexes do
		if h.r == 0 and (h.q == -1 or h.q == 1) then
			side[if h.q == -1 then 1 else 2] = h
		end
	end
	A = {
		world = world,
		start = opts.start,
		rnd = opts.rnd,
		finish = opts.finish,
		side = side,
		round = 0,
		score = { 0, 0 },
		need = math.ceil(opts.rounds / 2),
		max = opts.rounds,
		bag = {},
		rule = "normal",
		liveAt = 0,
		ot = 0,
		otLast = 0,
		nextAt = 0,
		endAt = 0,
	}
	Damage.scale = scale
	Brain.arena = hunt
	-- humains d'abord (équipes alternées, comme le web), puis les bots jusqu'à 2 × la taille d'équipe
	local i = 0
	for _, p in Players:GetPlayers() do
		i += 1
		newPlayer(p, ArenaKit.team(i))
	end
	local names = table.clone(Config.BOT_NAMES)
	local center = Vector3.new(0, world:groundAt(0, 0), 0)
	while i < math.max(2 * opts.size, #Players:GetPlayers()) do
		i += 1
		local name = names[A.rnd:NextInteger(1, #names)]
		table.remove(names, table.find(names, name))
		Bots.add(world, name, ArenaKit.team(i), opts.start, center, A.rnd:NextNumber(1.2, 2.2))
	end
	Actors.onDied(function()
		task.defer(Arena.checkRound)
	end)
	Arena.startRound()
end

function Arena.active(): boolean
	return A ~= nil
end

-- pour les tests
function Arena.state()
	return A
end

return Arena

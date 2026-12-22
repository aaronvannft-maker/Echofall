-- Dans le vrai moteur : arène 2v2 avec 4 bots — équipes alternées posées sur leurs secteurs avec le kit
-- de la manche 1, gel sans dégâts, fin de manche quand une équipe tombe, manche suivante (tout le monde
-- revient en vie, règle tirée), poings ×1,8 avec « Ancre seulement », prolongation qui blesse hors de la
-- zone, chasse des bots, puis fin du match au meilleur des 3 avec les places.
local RS = game:GetService("ReplicatedStorage")
local SSS = game:GetService("ServerScriptService")
local out = { warnings = {} }
game:GetService("LogService").MessageOut:Connect(function(msg, kind)
	if (kind == Enum.MessageType.MessageWarning or kind == Enum.MessageType.MessageError) and #out.warnings < 8 then
		table.insert(out.warnings, string.sub(msg, 1, 200))
	end
end)
local ok, err = pcall(function()
	local Shared = RS:WaitForChild("Shared", 10)
	local lualib = require(Shared.Gen.lualib_bundle)
	local W = require(Shared.Gen.world)
	local Config = require(Shared.Gen.config)
	local Server = SSS:WaitForChild("Server")
	local Builder = require(Server.World.Builder)
	local CombatService = require(Server.Combat.CombatService)
	local LootService = require(Server.Combat.LootService)
	local Actors = require(Server.Combat.Actors)
	local Damage = require(Server.Combat.Damage)
	local Brain = require(Server.Bots.Brain)
	local Arena = require(Server.Arena)
	local S = 3
	local seed = 4242
	local world = lualib.__TS__New(W.World, seed, { map = "archipel", arena = true })
	out.hexes = #world.hexes
	local b = Builder.build(world, "archipel", {})
	CombatService.init(world, b, seed, false)
	LootService.populate(false)
	out.loot = LootService.count()
	local finished = nil
	Arena.start({
		world = world,
		start = workspace:GetServerTimeNow(),
		size = 2,
		rounds = 3,
		rnd = Random.new(3),
		finish = function(win, score)
			finished = { win = win, s1 = score[1], s2 = score[2] }
		end,
	})
	task.wait(2)
	local A = Arena.state()
	local bots, teams = Actors.all(), { 0, 0 }
	out.fighters = #bots
	local placed, kitOk, shieldOk = 0, 0, 0
	for _, a in bots do
		teams[a.team] += 1
		local h = A.side[a.team]
		if a.root and h and (Vector2.new(a.root.Position.X, a.root.Position.Z) / S - Vector2.new(h.cx, h.cz)).Magnitude < 15 then
			placed += 1
		end
		if a.inv.slots[1] and a.inv.slots[1].key == "strate" and a.inv.slots[2] and a.inv.slots[2].key == "eventail" then
			kitOk += 1
		end
		if a.sh == 100 then
			shieldOk += 1
		end
	end
	out.teams = teams
	out.placed, out.kitOk, out.shieldOk = placed, kitOk, shieldOk
	out.round1Rule = A.rule
	local team1, team2 = {}, {}
	for _, a in bots do
		table.insert(if a.team == 1 then team1 else team2, a)
	end
	-- gel du début de manche
	out.frozenDamage = Damage.apply(team2[1], 40, team1[1], "ar")
	A.liveAt = 0
	out.liveDamage = Damage.apply(team2[1], 40, team1[1], "ar")
	-- bots : chasse de l'ennemi le plus proche
	local goal = Brain.arena and Brain.arena(team1[1])
	out.hunts = goal ~= nil and (goal - team2[1].root.Position).Magnitude < 40
	-- l'équipe 2 tombe : manche 1 pour l'équipe 1
	for _, a in team2 do
		Actors.die(a)
	end
	task.wait(0.5)
	out.score1 = { A.score[1], A.score[2] }
	out.nextSet = A.nextAt > 0
	out.round1Attr = RS:GetAttribute("Round")
	-- manche suivante
	A.nextAt = (workspace:GetServerTimeNow() - A.start) - 0.1
	Arena.tick()
	task.wait(2)
	out.round = A.round
	out.rule2 = A.rule
	out.gravity2 = workspace.Gravity
	local revived = 0
	for _, a in bots do
		if a.st == "alive" and a.hum and a.hum.Health == a.hum.MaxHealth and a.model and a.model.Parent then
			revived += 1
		end
	end
	out.revived = revived
	-- « Ancre seulement » : poings plus forts
	A.liveAt = 0
	A.rule = "anchor"
	out.fistDamage = Damage.apply(team2[2], 10, team1[1], "fists")
	A.rule = "normal"
	-- prolongation : la zone s'est refermée (9 m), tout le monde est dehors
	local v = team1[2]
	local before = v.hum.Health + v.sh
	A.ot = (workspace:GetServerTimeNow() - A.start) - Config.ARENA_OT.dur - 1
	A.otLast = -99
	Arena.tick()
	task.wait(0.1)
	out.stormLoss = before - (v.hum.Health + v.sh)
	A.ot = 0
	-- l'équipe 2 retombe : 2 – 0, fin du match
	for _, a in team2 do
		Actors.die(a)
	end
	task.wait(0.5)
	out.score2 = { A.score[1], A.score[2] }
	out.endSet = A.endAt > 0
	A.endAt = (workspace:GetServerTimeNow() - A.start) - 0.1
	Arena.tick()
	task.wait(0.3)
	out.finished = finished
	out.places = { team1[1].place, team2[1].place }
	workspace.Gravity = 60
end)
out.ok = ok
out.err = if ok then nil else tostring(err)
return game:GetService("HttpService"):JSONEncode(out)

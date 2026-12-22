--!nonstrict
-- Bots de la partie : complètent jusqu'à 30 combattants, embarquent dans le vaisseau, sautent à un moment
-- au hasard vers un coin de la carte (chute libre puis planeur, mêmes vitesses que les joueurs), puis
-- pensent au sol (Brain). Chacun est seul dans son équipe, avec un niveau entre Recrue et Vétéran.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local Config = require(ReplicatedStorage.Shared.Data.Config)
local Scale = require(ReplicatedStorage.Shared.World.Scale)
local Actors = require(script.Parent.Combat.Actors)
local Drop = require(script.Parent.Drop)
local Echo = require(script.Parent.Combat.Echo)
local Cosmetic = require(script.Parent.Combat.Cosmetic)
local Rig = require(script.Rig)
local Brain = require(script.Brain)
local Ranked = require(ReplicatedStorage.Shared.Logic.Ranked)

local S = Scale.S
local Bots = {}
local bots = {}
local ctx = nil -- { world, start, center, newTeam }
local rnd = Random.new()

local function groundBelow(a): number?
	local rp = RaycastParams.new()
	rp.FilterType = Enum.RaycastFilterType.Exclude
	rp.FilterDescendantsInstances = { a.model }
	local res = workspace:Raycast(a.root.Position, Vector3.new(0, -60 * S, 0), rp)
	return if res then res.Distance else nil
end

-- vol d'un bot éjecté : vers son point d'atterrissage, chute libre puis planeur
local function fly(a, dt: number)
	local f = a.flight
	if not f then
		local att = Instance.new("Attachment")
		att.Parent = a.root
		local lv = Instance.new("LinearVelocity")
		lv.Attachment0 = att
		lv.RelativeTo = Enum.ActuatorRelativeTo.World
		lv.VelocityConstraintMode = Enum.VelocityConstraintMode.Vector
		lv.MaxForce = 1e7
		lv.Parent = a.root
		a.root:SetNetworkOwner(nil)
		f = { lv = lv, att = att, vy = -8 }
		a.flight = f
	end
	local glide = a.drop == "glide"
	local toward = Vector3.new(a.landAt.X - a.root.Position.X, 0, a.landAt.Z - a.root.Position.Z)
	local h = if toward.Magnitude > 2 then toward.Unit * math.min(toward.Magnitude / S, if glide then 13 else 20) else Vector3.zero
	local target = if glide then -4.5 else -42
	f.vy = if f.vy > target then math.max(target, f.vy - 30 * dt) else math.min(target, f.vy + 20 * dt)
	f.lv.VectorVelocity = Vector3.new(h.X, f.vy, h.Z) * S
	local ground = groundBelow(a)
	if ground and not glide then
		Drop.state(a, "glide")
	end
	if ground and ground < a.hum.HipHeight + a.root.Size.Y / 2 + 1.5 then
		f.lv:Destroy()
		f.att:Destroy()
		a.flight = nil
		Drop.state(a, "land")
	end
end

-- bot en Écho : il vole droit vers son éclat le plus proche (le ramassage est fait par Echo)
local function echoFly(a)
	if a.st ~= "echo" then
		if a.echoFlight then
			a.echoFlight.lv:Destroy()
			a.echoFlight.att:Destroy()
			a.echoFlight = nil
		end
		return
	end
	local f = a.echoFlight
	if not f then
		local att = Instance.new("Attachment")
		att.Parent = a.root
		local lv = Instance.new("LinearVelocity")
		lv.Attachment0 = att
		lv.RelativeTo = Enum.ActuatorRelativeTo.World
		lv.VelocityConstraintMode = Enum.VelocityConstraintMode.Vector
		lv.MaxForce = 1e7
		lv.Parent = a.root
		f = { lv = lv, att = att }
		a.echoFlight = f
	end
	local best, bestD = nil, math.huge
	for _, part in Echo.shardsOf(a) do
		local d = (part.Position - a.root.Position).Magnitude
		if d < bestD then
			best, bestD = part, d
		end
	end
	f.lv.VectorVelocity = if best then (best.Position - a.root.Position).Unit * math.min(12 * S, bestD * 2) else Vector3.zero
end

-- pensée des bots (une seule boucle par serveur, lancée au premier bot)
local running = false
local function run()
	if running then
		return
	end
	running = true
	local acc = 0
	RunService.Heartbeat:Connect(function(dt)
		local now = workspace:GetServerTimeNow()
		for _, a in bots do
			if a.st == "echo" or a.echoFlight then
				echoFly(a)
			end
			if a.st ~= "alive" then
				continue
			end
			if a.drop == "ship" and now >= a.jumpAt then
				Drop.jump(a)
			elseif a.drop == "fall" or a.drop == "glide" then
				fly(a, dt)
			end
		end
		acc += dt
		if acc < 0.1 then
			return
		end
		local step = acc
		acc = 0
		ctx.t = now - ctx.start
		for _, a in bots do
			if a.st == "alive" and a.drop == nil then
				local ok, err = pcall(Brain.think, a, ctx, step)
				if not ok then
					warn("[ECHOFALL] bot", a.name, err)
				end
			end
		end
	end)
end

-- crée n bots, embarqués dans le vaisseau
-- botElo : partie classée, cote de référence des bots (nil : partie rapide, niveaux au hasard)
-- lvl : niveau des bots choisi au salon (0 Recrue, 1 Vétéran, 2 Élite) ; botElo : classé, bots à la cote des joueurs
function Bots.fill(world, n: number, newTeam: () -> number, start: number, botElo: number?, lvl: number?)
	local names = table.clone(Config.BOT_NAMES)
	for i = #names, 2, -1 do
		local j = rnd:NextInteger(1, i)
		names[i], names[j] = names[j], names[i]
	end
	local fin = nil
	for _, h in world.hexes do
		if not fin or (h.fallAt or math.huge) > (fin.fallAt or math.huge) then
			fin = h
		end
	end
	ctx = {
		world = world,
		start = start,
		center = if fin then Vector3.new(fin.cx, world:groundAt(fin.cx, fin.cz) + 1, fin.cz) * S else Vector3.zero,
	}
	local duration = Drop.duration()
	for i = 1, n do
		local name = names[(i - 1) % #names + 1] .. (if i > #names then tostring(i) else "")
		local a = Actors.new(name, newTeam(), true, nil)
		a.cos = Cosmetic.random(rnd)
		local m = Rig.make(name, rnd)
		Cosmetic.dress(m, a.cos.skin)
		Cosmetic.aura(m, a.cos)
		Actors.attach(a, m)
		m.Parent = workspace
		Drop.board(a)
		if botElo then
			a.elo = math.floor(botElo + rnd:NextNumber(-140, 140) * rnd:NextNumber(0.4, 1) + 0.5)
			a.brain = Brain.new(Ranked.botLvl(a.elo))
		elseif lvl then
			a.brain = Brain.new(lvl)
		else
			a.brain = Brain.new(rnd:NextNumber(0.6, 2.2))
		end
		a.jumpAt = start + duration * rnd:NextNumber(0.1, 0.9)
		-- point d'atterrissage : à côté de la trajectoire du vaisseau, au moment du saut
		local p = Drop.shipAt(a.jumpAt - start)
		local ang = rnd:NextNumber(0, math.pi * 2)
		local r = rnd:NextNumber(20, 140)
		local x, z = p.X + math.cos(ang) * r, p.Z + math.sin(ang) * r
		a.landAt = Vector3.new(x, 0, z) * S
		table.insert(bots, a)
		if i % 5 == 0 then
			task.wait()
		end
	end
	run()
end

-- Arène : un bot de l'équipe team qui pense tout de suite ; son corps est posé par Bots.place.
-- center : point d'errance (mètres) ; lvl : niveau du cerveau.
function Bots.add(world, name: string, team: number, start: number, center: Vector3, lvl: number)
	ctx = ctx or { world = world, start = start, center = center * S }
	local a = Actors.new(name, team, true, nil)
	a.cos = Cosmetic.random(rnd)
	a.brain = Brain.new(lvl)
	table.insert(bots, a)
	run()
	return a
end

-- (ré)apparition d'un bot en cf : corps neuf, cerveau remis à zéro (manche suivante de l'arène)
function Bots.place(a, cf: CFrame)
	local old = a.model
	a.model = nil -- l'ancien corps ne doit plus rien signaler (mort à sa destruction)
	if old then
		old:Destroy()
	end
	local m = Rig.make(a.name, rnd)
	Cosmetic.dress(m, a.cos.skin)
	Cosmetic.aura(m, a.cos)
	m:PivotTo(cf)
	Actors.attach(a, m)
	m.Parent = workspace
	a.drop = nil
	a.brain = Brain.new(a.brain.lvl)
end

function Bots.count(): number
	return #bots
end

return Bots

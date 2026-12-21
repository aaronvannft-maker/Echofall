--!nonstrict
-- Projectiles et explosions (src/game.js : explode, throwGrenade ; src/effects.js : proj) :
-- le serveur suit la trajectoire (Ballistics), les clients rejouent la même pour l'affichage.
-- Lance-grenades : explose au contact. Grenade à onde : 35 dégâts et projection. Grenade brume : nuage de 12 s.
local RunService = game:GetService("RunService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Ballistics = require(ReplicatedStorage.Shared.Logic.Ballistics)
local Combat = require(ReplicatedStorage.Shared.Logic.Combat)
local Scale = require(ReplicatedStorage.Shared.World.Scale)
local Actors = require(script.Parent.Actors)
local Damage = require(script.Parent.Damage)
local Remotes = require(script.Parent.Parent.Remotes)

local S = Scale.S
local Explosives = {}
local projRemote = Remotes.event("Proj")
local boomRemote = Remotes.event("Boom")
local kbRemote = Remotes.event("Kb")

type Flight = { shot: Ballistics.Shot, owner: any, dmg: number, r: number, acc: number }
local flights: { Flight } = {}
local world = nil

-- obstacles du décor uniquement (ni personnages ni butin)
local function params(): RaycastParams
	local rp = RaycastParams.new()
	rp.FilterType = Enum.RaycastFilterType.Exclude
	local skip = {}
	for _, a in Actors.all() do
		if a.model then
			table.insert(skip, a.model)
		end
	end
	rp.FilterDescendantsInstances = skip
	rp.IgnoreWater = true
	return rp
end

local function cast(o, d): number?
	local res = workspace:Raycast(Vector3.new(o.x, o.y, o.z) * S, Vector3.new(d.x, d.y, d.z) * S, params())
	return if res then res.Distance / S else nil
end

local function ground(x: number, z: number): number
	return if world then world:groundAt(x, z) else -1e9
end

-- Explosion en p (mètres) : dégâts dégressifs aux adversaires visibles, projection pour l'onde
function Explosives.explode(kind: string, p: Vector3, dmg: number, r: number, owner)
	boomRemote:FireAllClients({ k = kind, p = p * S })
	if kind == "brume" then
		return
	end
	local rp = params()
	for _, a in Actors.all() do
		if (a.st ~= "alive" and a.st ~= "echo") or not a.root then
			continue
		end
		local c = a.root.Position / S + Vector3.new(0, 0.3, 0)
		local dv = c - p
		local d = dv.Magnitude
		if d > r then
			continue
		end
		local own = owner ~= nil and a == owner
		if not own then
			local block = workspace:Raycast((p + Vector3.new(0, 0.3, 0)) * S, (c - p) * S, rp)
			if block and block.Distance / S < d - 0.5 then
				continue
			end
			Damage.apply(a, Combat.splash(dmg, d, r), owner, kind, false, c * S)
		end
		if kind == "onde" then
			local dir = if d > 0.01 then dv.Unit else Vector3.yAxis
			local push = (Vector3.new(dir.X * (if own then 11 else 13), if own then 8 else 7, dir.Z * (if own then 11 else 13))) * S
			if a.player then
				kbRemote:FireClient(a.player, push)
			else
				a.root.AssemblyLinearVelocity += push
			end
		end
	end
end

-- Lance un projectile : o et v en mètres (m/s) ; rayon et dégâts de l'explosion
function Explosives.launch(kind: string, o: Vector3, v: Vector3, owner, dmg: number, r: number)
	local shot = Ballistics.new(kind, { x = o.X, y = o.Y, z = o.Z }, { x = v.X, y = v.Y, z = v.Z })
	table.insert(flights, { shot = shot, owner = owner, dmg = dmg, r = r, acc = 0 })
	projRemote:FireAllClients({ k = kind, o = o * S, v = v * S, a = if owner then owner.id else 0 })
end

local function nearEnemy(owner)
	return function(p): boolean
		for _, a in Actors.all() do
			if a ~= owner and a.st == "alive" and a.root and (not owner or a.team ~= owner.team) then
				local c = a.root.Position / S
				if (Vector3.new(c.X - p.x, c.Y + 0.3 - p.y, c.Z - p.z)).Magnitude < 1.3 then
					return true
				end
			end
		end
		return false
	end
end

function Explosives.init(w)
	world = w
	RunService.Heartbeat:Connect(function(dt)
		for i = #flights, 1, -1 do
			local f = flights[i]
			f.acc += dt
			local done = false
			while f.acc >= Ballistics.DT and not done do
				f.acc -= Ballistics.DT
				done = Ballistics.step(f.shot, cast, ground, if f.shot.kind == "orage" then nearEnemy(f.owner) else nil)
			end
			if done then
				table.remove(flights, i)
				if f.shot.y > -120 then
					Explosives.explode(f.shot.kind, Vector3.new(f.shot.x, f.shot.y, f.shot.z), f.dmg, f.r, f.owner)
				end
			end
		end
	end)
end

return Explosives

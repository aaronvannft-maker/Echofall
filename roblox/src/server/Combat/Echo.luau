--!nonstrict
-- L'Écho, comme le web (src/server.js : kill, spawnShards, collectShard) : à sa première élimination
-- (pas dans le Vide, pas tard dans la partie), on devient un Écho, un fantôme qui vole. On a 40 s pour
-- ramasser ses 3 éclats posés autour ; avec les 3, on revient à 50 PV, sans arme ni bouclier.
-- Un Écho a 40 PV d'Écho : s'il les perd il est dispersé, et le temps écoulé, il s'éteint.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local CollectionService = game:GetService("CollectionService")
local Config = require(ReplicatedStorage.Shared.Data.Config)
local Inventory = require(ReplicatedStorage.Shared.Logic.Inventory)
local Scale = require(ReplicatedStorage.Shared.World.Scale)
local Actors = require(script.Parent.Actors)
local LootService = require(script.Parent.LootService)
local Remotes = require(script.Parent.Parent.Remotes)

local S = Scale.S
local E = Config.ECHO
local PICK = 7 -- distance de ramassage d'un éclat (m)
local Echo = {}
local hitRemote = Remotes.event("Hit")
local ctx = nil -- { world, start (heure serveur), cutoff (s de partie), rnd }
local shards: { [Part]: any } = {} -- éclat → combattant propriétaire
local onFinal: ((any) -> ())? = nil

function Echo.init(world, start: number, cutoff: number)
	ctx = { world = world, start = start, cutoff = cutoff, rnd = Random.new() }
	RunService.Heartbeat:Connect(Echo.update)
end

-- appelé quand un Écho s'éteint ou est dispersé (le module des dégâts termine l'élimination)
function Echo.onFinal(fn: (any) -> ())
	onFinal = fn
end

-- l'élimination peut-elle devenir un Écho ?
function Echo.can(v, w: string): boolean
	if not ctx or v.echoUsed or w == "void" or w == "storm" then
		return false
	end
	return workspace:GetServerTimeNow() - ctx.start < ctx.cutoff
end

-- apparence de fantôme (violet translucide) ou retour à la normale
local function ghost(model: Model, on: boolean)
	for _, d in model:GetDescendants() do
		if d:IsA("BasePart") and d.Name ~= "HumanoidRootPart" then
			if on then
				d:SetAttribute("EchoT", d.Transparency)
				d:SetAttribute("EchoC", d.Color)
				d:SetAttribute("EchoM", d.Material.Name)
				d.Transparency = 0.45
				d.Color = Color3.fromHex("#b48cff")
				d.Material = Enum.Material.ForceField
			elseif d:GetAttribute("EchoT") ~= nil then
				d.Transparency = d:GetAttribute("EchoT")
				d.Color = d:GetAttribute("EchoC")
				d.Material = Enum.Material[d:GetAttribute("EchoM")]
				d:SetAttribute("EchoT", nil)
				d:SetAttribute("EchoC", nil)
				d:SetAttribute("EchoM", nil)
			end
		end
	end
end

local function shardAt(owner, x: number, y: number, z: number)
	local p = Instance.new("Part")
	p.Name = "EchoShard"
	p.Size = Vector3.new(1.1, 2.2, 1.1)
	p.CFrame = CFrame.new(x * S, (y + 1.3) * S, z * S) * CFrame.Angles(0.4, ctx.rnd:NextNumber(0, 6.28), 0.3)
	p.Anchored = true
	p.CanCollide = false
	p.CanQuery = false
	p.Material = Enum.Material.Neon
	p.Color = Color3.fromHex("#c06cff")
	local light = Instance.new("PointLight")
	light.Color = p.Color
	light.Range = 14
	light.Brightness = 2
	light.Parent = p
	p:SetAttribute("Owner", owner.id)
	p.Parent = workspace
	CollectionService:AddTag(p, "Shard")
	shards[p] = owner
end

-- 3 éclats entre 16 et 42 m, sur des secteurs qui tiendront encore au moins 40 s
local function spawnShards(a)
	local w = ctx.world
	local p = a.root.Position / S
	local t = workspace:GetServerTimeNow() - ctx.start
	for _ = 1, E.shards do
		local placed = false
		for _ = 1, 30 do
			local ang, d = ctx.rnd:NextNumber(0, math.pi * 2), ctx.rnd:NextNumber(16, 42)
			local x, z = p.X + math.cos(ang) * d, p.Z + math.sin(ang) * d
			local h = w:hexAt(x, z)
			if h and h.state ~= "warn" and h.state ~= "fall" and h.state ~= "gone" and (h.warnAt or math.huge) > t + E.time then
				local g = w:groundAt(x, z)
				if g > -1e8 then
					shardAt(a, x, g, z)
					placed = true
					break
				end
			end
		end
		if not placed then
			shardAt(a, p.X, p.Y - 1, p.Z)
		end
	end
end

local function clearShards(a)
	for part, owner in shards do
		if owner == a then
			shards[part] = nil
			part:Destroy()
		end
	end
end

function Echo.shardsOf(a): { Part }
	local out = {}
	for part, owner in shards do
		if owner == a then
			table.insert(out, part)
		end
	end
	return out
end

-- devient un Écho : tout ce qu'il portait tombe, il vole sans arme
function Echo.start(a)
	local p = a.root.Position / S
	LootService.around(Inventory.all(a.inv), p.X, p.Y - 1, p.Z)
	a.inv = Inventory.new()
	Actors.setShield(a, 0)
	a.st = "echo"
	a.echoUsed = true
	a.echoHp = E.hp
	a.echoUntil = os.clock() + E.time
	a.shards = 0
	a.hum.Health = a.hum.MaxHealth
	ghost(a.model, true)
	a.model:SetAttribute("Echo", workspace:GetServerTimeNow() + E.time)
	a.model:SetAttribute("Shards", 0)
	Actors.equip(a)
	Actors.sync(a)
	spawnShards(a)
end

local function final(a, why: string)
	clearShards(a)
	a.st = "alive" -- l'élimination finale passe par le chemin normal
	a.lastWeapon = why
	a.model:SetAttribute("Echo", nil)
	if onFinal then
		onFinal(a)
	end
end

-- dégâts sur un Écho : il perd ses PV d'Écho
function Echo.hit(v, amt: number, att, head: boolean?, at: Vector3?): number
	v.echoHp -= amt
	local kill = v.echoHp <= 0
	if att and att.player and att ~= v then
		hitRemote:FireClient(att.player, { amt = math.floor(amt + 0.5), head = head == true, shield = false, kill = kill, at = at })
	end
	if att and att ~= v then
		v.lastAtk = att.id
		v.lastAtkT = os.clock()
	end
	if kill then
		final(v, "disperse")
	end
	return amt
end

local function revive(a)
	clearShards(a)
	a.echoBack = (a.echoBack or 0) + 1
	a.st = "alive"
	a.hum.Health = E.reviveHp
	ghost(a.model, false)
	a.model:SetAttribute("Echo", nil)
	a.model:SetAttribute("Shards", nil)
	Actors.sync(a)
end

function Echo.update()
	local now = os.clock()
	for _, a in Actors.all() do
		if a.st ~= "echo" or not a.root then
			continue
		end
		if now > a.echoUntil then
			final(a, "fade")
			continue
		end
		for part, owner in shards do
			if owner == a and (part.Position - a.root.Position).Magnitude < PICK * S then
				shards[part] = nil
				part:Destroy()
				a.shards += 1
				a.model:SetAttribute("Shards", a.shards)
				if a.shards >= E.shards then
					revive(a)
					break
				end
			end
		end
	end
end

return Echo

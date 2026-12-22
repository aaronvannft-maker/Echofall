--!nonstrict
-- Véhicules (voiture, bateau, hélicoptère), comme le serveur du web : posés aux emplacements du monde
-- (vehicleSpots), un seul conducteur, la conduite se calcule chez lui (physique traduite du web) et le
-- serveur relaie sa position aux autres ; il vérifie la montée, la sortie, la vitesse et les renversements.
-- Canaux : Veh (serveur → joueurs : « all », « drv », « del »), VehSync (positions des véhicules conduits,
-- 15 fois par seconde, buffer), VehState (conducteur → serveur), VehReq (enter / exit / ram), VehWorld
-- (collisions, plans d'eau et plaques turbo du monde, une fois par joueur).
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local Shared = ReplicatedStorage:WaitForChild("Shared")
local V = require(Shared.Gen.vehicles)
local ColPack = require(Shared.Logic.ColPack)
local VehicleKit = require(Shared.Visual.VehicleKit)
local Models = require(script.Parent.World.Models)
local Actors = require(script.Parent.Combat.Actors)
local Damage = require(script.Parent.Combat.Damage)
local Remotes = require(script.Parent.Remotes)

local Vehicles = {}
local S = 3
local CARS = { "suv", "sedan", "suv_luxury" }
local list: { [number]: any } = {}
local nextId = 1
local world = nil
local packed: buffer? = nil
local extra = nil
local started = false

local vehEvent = Remotes.event("Veh")
local reqEvent = Remotes.event("VehReq")
local worldFunc = Remotes.func("VehWorld")

local function unreliable(name: string): UnreliableRemoteEvent
	local folder = ReplicatedStorage:WaitForChild("Remotes")
	local r = folder:FindFirstChild(name)
	if r and r:IsA("UnreliableRemoteEvent") then
		return r
	end
	local e = Instance.new("UnreliableRemoteEvent")
	e.Name = name
	e.Parent = folder
	return e
end
local syncEvent = unreliable("VehSync")
local stateEvent = unreliable("VehState")
local moved = {}

local function r2(n: number): number
	return math.floor(n * 100 + 0.5) / 100
end

local function info(v)
	return { v.id, v.k, r2(v.x), r2(v.y), r2(v.z), r2(v.yaw), v.driver }
end

-- modèles prêts à cloner chez les joueurs : ReplicatedStorage.VehicleKit (car1..3, boat, heli)
local function buildTemplates()
	if ReplicatedStorage:FindFirstChild("VehicleKit") then
		return
	end
	local folder = Instance.new("Folder")
	folder.Name = "VehicleKit"
	for i, name in CARS do
		local m = Instance.new("Model")
		m.Name = "car" .. i
		local r = Instance.new("Part")
		r.Name = "Root"
		r.Size = Vector3.new(0.2, 0.2, 0.2)
		r.Transparency = 1
		r.Anchored = true
		r.CanCollide = false
		r.CanQuery = false
		r.CanTouch = false
		r.Parent = m
		m.PrimaryPart = r
		local def = require(Shared.Gen.models).models[name]
		if def then
			-- comme fromGLB du web : 4,3 m de long, posée au sol, l'avant vers -Z
			local k = 4.3 / math.max(def.size[1], def.size[3])
			Models.place(m, { m = name, sx = k, sy = k, sz = k, col = {} }, CFrame.Angles(0, math.pi, 0))
		end
		m.Parent = folder
	end
	VehicleKit.boat().Parent = folder
	VehicleKit.heli().Parent = folder
	folder.Parent = ReplicatedStorage
end

local function add(k: string, x: number, z: number, yaw: number, y: number?)
	if not V.VEH[k] then
		return nil
	end
	if y == nil then
		local w = if k == "boat" then V.waterSurface(world, x, z) else nil
		y = if w ~= nil then w + 0.02 else world:groundAt(x, z)
	end
	if not y or y ~= y or y == math.huge or y == -math.huge then
		return nil
	end
	local v = { id = nextId, k = k, x = x, y = y, z = z, yaw = yaw, pitch = 0, roll = 0, driver = 0, t = os.clock() }
	nextId += 1
	list[v.id] = v
	return v
end

local function release(a)
	local v = a.veh and list[a.veh]
	a.veh = nil
	if a.model then
		a.model:SetAttribute("Veh", nil)
	end
	if not v or v.driver ~= a.id then
		return
	end
	v.driver = 0
	vehEvent:FireAllClients("drv", v.id, 0, { r2(v.x), r2(v.y), r2(v.z), r2(v.yaw) })
end

local function finite(...): boolean
	for _, n in { ... } do
		if type(n) ~= "number" or n ~= n or n == math.huge or n == -math.huge then
			return false
		end
	end
	return true
end

local function actorPos(a): Vector3?
	return a.root and a.root.Position / S
end

local handlers = {
	enter = function(a, id)
		local v = list[id]
		local p = actorPos(a)
		if not v or not p or a.veh or v.driver ~= 0 then
			return
		end
		if math.sqrt((v.x - p.X) ^ 2 + (v.z - p.Z) ^ 2) > V.VEH[v.k].r + 4 or math.abs(v.y - p.Y) > 4 + 3 then
			return
		end
		v.driver = a.id
		v.t = os.clock()
		a.veh = v.id
		if a.model then
			a.model:SetAttribute("Veh", v.id)
		end
		vehEvent:FireAllClients("drv", v.id, a.id)
	end,
	exit = function(a, id, x, y, z, yaw)
		local v = list[id]
		if not v or a.veh ~= id then
			return
		end
		if finite(x, y, z, yaw) and math.abs(x - v.x) < 12 and math.abs(z - v.z) < 12 and math.abs(y - v.y) < 12 then
			v.x, v.y, v.z, v.yaw = x, y, z, yaw
		end
		v.pitch, v.roll = 0, 0
		release(a)
	end,
	-- renversé par un véhicule (mêmes règles que le web : proche, adversaire, 0,8 s entre deux coups)
	ram = function(a, vid, spd)
		local v = a.veh and list[a.veh]
		local o = type(vid) == "number" and Actors.get(vid)
		if not v or not o or o.st ~= "alive" or o.team == a.team or o.veh or type(spd) ~= "number" then
			return
		end
		local p = actorPos(o)
		if not p or math.sqrt((p.X - v.x) ^ 2 + (p.Z - v.z) ^ 2) > V.VEH[v.k].r + 3.5 then
			return
		end
		o.ramT = o.ramT or {}
		local now = os.clock()
		if now - (o.ramT[a.id] or -9) < 0.8 then
			return
		end
		o.ramT[a.id] = now
		Damage.apply(o, math.clamp(spd * 3.2, 15, 110), a, "veh", false, o.root and o.root.Position)
	end,
}

-- vitesse au-delà de laquelle une position du conducteur est refusée (m/s, marge comprise)
local function maxSpeed(v): number
	return V.VEH[v.k].max * 1.6 + 25
end

local function packSync(): buffer?
	local driven = {}
	for _, v in list do
		if v.driver ~= 0 then
			table.insert(driven, v)
		end
	end
	if #driven == 0 then
		return nil
	end
	local b = buffer.create(#driven * 20)
	for i, v in driven do
		local o = (i - 1) * 20
		buffer.writeu16(b, o, v.id)
		buffer.writef32(b, o + 2, v.x)
		buffer.writef32(b, o + 6, v.y)
		buffer.writef32(b, o + 10, v.z)
		buffer.writei16(b, o + 14, math.floor((v.yaw % (2 * math.pi)) * 5000 + 0.5) - 16384)
		buffer.writei16(b, o + 16, math.clamp(math.floor(v.pitch * 10000 + 0.5), -32768, 32767))
		buffer.writei16(b, o + 18, math.clamp(math.floor(v.roll * 10000 + 0.5), -32768, 32767))
	end
	return b
end

function Vehicles.start(w, arena: boolean?)
	world = w
	-- le personnage du conducteur ne heurte rien : sa place est imposée chaque image
	local PhysicsService = game:GetService("PhysicsService")
	pcall(function()
		if not PhysicsService:IsCollisionGroupRegistered("Driving") then
			PhysicsService:RegisterCollisionGroup("Driving")
		end
		PhysicsService:CollisionGroupSetCollidable("Driving", "Default", false)
		PhysicsService:CollisionGroupSetCollidable("Driving", "Driving", false)
	end)
	table.clear(list)
	nextId = 1
	buildTemplates()
	if not arena then
		for _, sp in w.vehicleSpots do
			add(sp.k, sp.x, sp.z, sp.ry, sp.y)
		end
	end
	-- monde pour la physique des conducteurs
	packed = ColPack.pack(w.colliders)
	local ponds, pads = {}, {}
	for _, p in w.ponds do
		table.insert(ponds, { kind = p.kind, x = p.x, z = p.z, r = p.r, y = p.y, big = p.big, hex = p.hex })
	end
	for _, p in w.boostPads or {} do
		table.insert(pads, { x = p.x, z = p.z, ry = p.ry, hex = p.hex })
	end
	extra = { ponds = ponds, pads = pads }
	if started then
		vehEvent:FireAllClients("all", Vehicles.snapshot())
		return
	end
	started = true
	worldFunc.OnServerInvoke = function()
		return packed, extra, Vehicles.snapshot()
	end
	reqEvent.OnServerEvent:Connect(function(p: Player, action, ...)
		local a = Actors.ofPlayer(p)
		local fn = handlers[action]
		if a and fn and a.st == "alive" then
			fn(a, ...)
		end
	end)
	stateEvent.OnServerEvent:Connect(function(p: Player, id, x, y, z, yaw, pitch, roll)
		local a = Actors.ofPlayer(p)
		local v = list[id]
		if not a or not v or v.driver ~= a.id or not finite(x, y, z, yaw, pitch, roll) then
			return
		end
		local now = os.clock()
		local dt = math.max(now - v.t, 0.03)
		local d = math.sqrt((x - v.x) ^ 2 + (z - v.z) ^ 2)
		if d > maxSpeed(v) * dt + 3 or math.abs(y - v.y) > 60 * dt + 4 then
			return -- trop rapide : refusé
		end
		if d < 12 then
			for _, fn in moved do
				fn(a, d)
			end
		end
		v.x, v.y, v.z, v.yaw = x, y, z, yaw
		v.pitch, v.roll = math.clamp(pitch, -1.5, 1.5), math.clamp(roll, -1.5, 1.5)
		v.t = now
	end)
	Actors.onDied(function(a)
		if a.veh then
			release(a)
		end
	end)
	Players.PlayerRemoving:Connect(function(p)
		local a = Actors.ofPlayer(p)
		if a and a.veh then
			release(a)
		end
	end)
	local acc = 0
	RunService.Heartbeat:Connect(function(dt)
		acc += dt
		if acc < 1 / 15 then
			return
		end
		acc = 0
		-- conducteur à terre (Écho) : il descend
		for _, a in Actors.all() do
			if a.veh and a.st ~= "alive" then
				release(a)
			end
		end
		local b = packSync()
		if b then
			syncEvent:FireAllClients(b)
		end
	end)
end

-- nouveau véhicule garé en (x, z), tourné de yaw (bac à sable créatif) ; annoncé à tous
function Vehicles.spawn(k: string, x: number, z: number, yaw: number): boolean
	local v = world and add(k, x, z, yaw)
	if v then
		vehEvent:FireAllClients("new", info(v))
	end
	return v ~= nil
end

-- un secteur tombe : les véhicules garés dessus disparaissent
function Vehicles.dropHex(i: number)
	if not world then
		return
	end
	for id, v in list do
		local h = v.driver == 0 and world:hexAt(v.x, v.z)
		if h and h.i == i then
			list[id] = nil
			vehEvent:FireAllClients("del", id)
		end
	end
end

function Vehicles.snapshot(): { any }
	local out = {}
	for _, v in list do
		table.insert(out, info(v))
	end
	return out
end

function Vehicles.count(): number
	local n = 0
	for _ in list do
		n += 1
	end
	return n
end

-- abonnés : un conducteur a parcouru d mètres
function Vehicles.onMoved(fn: (any, number) -> ())
	table.insert(moved, fn)
end

return Vehicles

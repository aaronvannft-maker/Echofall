--!nonstrict
-- Bac à sable créatif côté serveur, comme le web (src/server.js : build, buildN, unbuild, clearb, race,
-- cspawn) : les pièces sont posées pour tout le monde (dans le monde des collisions et en vraies pièces
-- Roblox dans workspace.Pieces), les portes de course sont numérotées dans l'ordre de pose, la première
-- est le départ. Un tour bouclé est annoncé à tous avec le record de la partie. Le menu créatif fait
-- apparaître armes, munitions, objets, plaques et véhicules à ses pieds. Codes de partage : Pieces.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Data.Config)
local Pieces = require(ReplicatedStorage.Shared.Logic.Pieces)
local Piece = require(ReplicatedStorage.Shared.Visual.Piece)
local V = require(ReplicatedStorage.Shared.Gen.vehicles)
local Scale = require(ReplicatedStorage.Shared.World.Scale)
local Actors = require(script.Parent.Combat.Actors)
local LootService = require(script.Parent.Combat.LootService)
local Vehicles = require(script.Parent.Vehicles)
local Remotes = require(script.Parent.Remotes)

local S = Scale.S
local ROOT_UP = 1 -- mètres entre les pieds et le centre du HumanoidRootPart (hanches 2 studs + demi-tronc 1 stud)
local BUILD_GAP = 0.06 -- secondes entre deux poses du même joueur
local Build = {}
local st = nil -- { world, folder, pieces, models, nextId, best }

local function r2(v: number): number
	return math.floor(v * 100 + 0.5) / 100
end

-- bandeaux des portes : « DÉPART » sur la première, « CP n » sur les suivantes
local function refreshGates()
	local gates = {}
	for id, p in st.pieces do
		if p.k == "gate" then
			table.insert(gates, p)
		end
	end
	table.sort(gates, function(a, b)
		return a.n < b.n
	end)
	for i, p in gates do
		local m = st.models[p.id]
		if m then
			Piece.label(m, if i == 1 then "DÉPART" else "CP " .. tostring(p.n), i == 1)
		end
	end
end

local function count(): number
	local n = 0
	for _ in st.pieces do
		n += 1
	end
	return n
end

-- pose une liste de pièces { k, x, y, z, r, n? } pour le combattant a ; rend le nombre posé
function Build.add(list: { any }, a): number
	local gn = -1
	for _, p in st.pieces do
		if p.k == "gate" then
			gn = math.max(gn, p.n)
		end
	end
	local gates = {}
	for _, q in list do
		if type(q) == "table" and q.k == "gate" then
			table.insert(gates, q)
		end
	end
	table.sort(gates, function(p, q)
		return (tonumber(p.n) or 0) < (tonumber(q.n) or 0)
	end)
	local placed, hasGate = 0, false
	for _, q in list do
		if type(q) ~= "table" or not Pieces.DEF[q.k] or count() >= Pieces.MAX then
			continue
		end
		local x, y, z = tonumber(q.x), tonumber(q.y), tonumber(q.z)
		if not x or not y or not z or x ~= x or y ~= y or z ~= z or y < -60 or y > 400 then
			continue
		end
		local p = { id = st.nextId, k = q.k, x = r2(x), y = r2(y), z = r2(z), r = math.floor(tonumber(q.r) or 0) % 4, o = a.id }
		if p.k == "gate" then
			p.n = gn + table.find(gates, q)
		end
		if not st.world:addPiece(p) then
			continue -- hors des secteurs
		end
		st.nextId += 1
		st.pieces[p.id] = p
		local m = Piece.make(p, false)
		m:SetAttribute("Hex", st.world:hexAt(p.x, p.z).i)
		m.Parent = st.folder
		st.models[p.id] = m
		placed += 1
		hasGate = hasGate or p.k == "gate"
	end
	if hasGate then
		refreshGates()
	end
	return placed
end

-- retire des pièces (par identifiant)
function Build.remove(ids: { number })
	local gate = false
	for _, id in ids do
		local p = st.pieces[id]
		if not p then
			continue
		end
		gate = gate or p.k == "gate"
		st.world:removePiece(id)
		st.pieces[id] = nil
		if st.models[id] then
			st.models[id]:Destroy()
			st.models[id] = nil
		end
	end
	if gate then
		refreshGates()
	end
end

-- pieds du combattant (mètres)
local function feet(a): Vector3?
	return if a.root then a.root.Position / S - Vector3.new(0, ROOT_UP, 0) else nil
end

-- objets à ses pieds : arme (avec 3 paquets de munitions), munitions, objet, plaque, ou véhicule devant soi
function Build.spawn(a, k: string, key: string, rar: number)
	if a.st ~= "alive" or not a.root then
		return
	end
	rar = math.clamp(math.floor(tonumber(rar) or 0), 0, 3)
	local look = a.root.CFrame.LookVector
	local p = feet(a) :: Vector3
	local items = {}
	local W = Config.WEAPONS[key]
	if k == "w" and W and key ~= "fists" then
		table.insert(items, { k = "w", key = key, rar = rar, n = 1 })
		if W.ammo then
			table.insert(items, { k = "a", key = W.ammo, rar = 0, n = Config.AMMO[W.ammo].pack * 3 })
		end
	elseif k == "a" and Config.AMMO[key] then
		table.insert(items, { k = "a", key = key, rar = 0, n = Config.AMMO[key].pack * 3 })
	elseif k == "i" and Config.ITEMS[key] then
		table.insert(items, { k = "i", key = key, rar = 1, n = Config.ITEMS[key].max })
	elseif k == "r" then
		table.insert(items, { k = "r", key = "plaque", rar = rar, n = 1 })
	elseif k == "v" and V.VEH[key] then
		local d = V.VEH[key].r + (if key == "heli" then 6 else 3.5)
		Vehicles.spawn(key, p.X + look.X * d, p.Z + look.Z * d, math.atan2(-look.X, -look.Z))
		return
	end
	if #items > 0 then
		LootService.around(items, p.X + look.X * 1.6, p.Y, p.Z + look.Z * 1.6, true)
	end
end

local handlers = {
	build = function(a, k, x, y, z, r)
		if os.clock() - (a.buildT or 0) < BUILD_GAP then
			return
		end
		a.buildT = os.clock()
		Build.add({ { k = k, x = x, y = y, z = z, r = r } }, a)
	end,
	unbuild = function(a, id)
		if type(id) == "number" then
			Build.remove({ id })
		end
	end,
	clear = function(a)
		local ids = {}
		for id, p in st.pieces do
			if p.o == a.id then
				table.insert(ids, id)
			end
		end
		Build.remove(ids)
	end,
	spawn = function(a, k, key, rar)
		if type(k) == "string" and type(key) == "string" then
			Build.spawn(a, k, key, rar)
		end
	end,
}

-- tour de circuit bouclé : record de la partie, annoncé à tous (ouvert à tous en bac à sable)
local function race(a, ms: number)
	ms = math.floor(tonumber(ms) or 0)
	if ms < 1500 or ms >= 3600000 then
		return
	end
	local rec = st.best == nil or ms < st.best.ms
	if rec then
		st.best = { ms = ms, name = a.name }
	end
	Remotes.event("RaceFin"):FireAllClients({ id = a.id, name = a.name, ms = ms, rec = rec, best = st.best.ms, bestN = st.best.name })
end

-- pièces posées, dans l'ordre de pose
local function list(): { any }
	local out = {}
	for _, p in st.pieces do
		table.insert(out, p)
	end
	table.sort(out, function(p, q)
		return p.id < q.id
	end)
	return out
end

-- creative : constructions et apparitions permises (sinon, seulement le chrono des circuits)
function Build.start(world, creative: boolean)
	local folder = Instance.new("Folder")
	folder.Name = "Pieces"
	folder.Parent = workspace
	st = { world = world, folder = folder, pieces = {}, models = {}, nextId = 1, best = nil }
	local ground = function(x: number, z: number): number
		return world:groundAt(x, z)
	end
	Remotes.event("RaceFin")
	Remotes.event("Build").OnServerEvent:Connect(function(p, action, ...)
		local a = Actors.ofPlayer(p)
		if not a then
			return
		end
		if action == "race" then
			race(a, ...)
			return
		end
		local fn = creative and handlers[action]
		if fn then
			fn(a, ...)
		end
	end)
	Remotes.func("BuildCode").OnServerInvoke = function(p, action, arg, q)
		local a = Actors.ofPlayer(p)
		local at = a and feet(a)
		q = math.floor(tonumber(q) or 0) % 4
		if not creative or not at then
			return nil
		end
		if action == "export" then
			return Pieces.encode(list(), at, q, ground)
		elseif action == "import" and type(arg) == "string" and #arg < 4000 then
			return Build.add(Pieces.decode(arg, at, q, ground), a)
		end
		return nil
	end
end

-- pour les tests
function Build.state()
	return st
end

return Build

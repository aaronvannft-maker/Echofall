--!nonstrict
-- Événements de secteur, comme tickEvents / startEvent du serveur web : un événement à la fois sur un secteur
-- du bon biome (types de la carte dans un ordre tiré au hasard), annoncé 7 s avant ; la pluie de lave
-- lance des bombes (une sur deux vise un joueur du secteur) qui brûlent et repoussent ; la marée fait
-- monter le grand lagon (eau ajoutée sur la plage). Les joueurs reçoivent la liste (attribut Events, temps
-- depuis le départ) et chaque bombe (canal Sector, instant d'impact en temps serveur).
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local HttpService = game:GetService("HttpService")
local Config = require(ReplicatedStorage.Shared.Gen.config) :: any
local W = require(ReplicatedStorage.Shared.Gen.world) :: any
local Actors = require(script.Parent.Combat.Actors)
local Damage = require(script.Parent.Combat.Damage)
local Remotes = require(script.Parent.Remotes)

local SectorEvents = {}
local S = 3
local E = Config.SECTOR_EVENTS
local BOMB = Config.LAVA_BOMB
local sector = Remotes.event("Sector")
local kb = Remotes.event("Kb")

local st = nil

local function shuffle(rng: Random, t: { any }): { any }
	local out = table.clone(t)
	for i = #out, 2, -1 do
		local j = rng:NextInteger(1, i)
		out[i], out[j] = out[j], out[i]
	end
	return out
end

local function publish()
	local list = {}
	for _, e in st.events do
		table.insert(list, { id = e.id, k = e.k, hex = e.hex, t0 = e.t0, t1 = e.t1 })
	end
	ReplicatedStorage:SetAttribute("Events", HttpService:JSONEncode(list))
end

-- opts : { chaos = bool, sandbox = bool, arena = bool, start = temps serveur du départ }
function SectorEvents.start(world, seed: number, mapKey: string, opts)
	opts = opts or {}
	local rng = Random.new(seed + 77)
	local map = Config.MAPS[mapKey]
	st = {
		world = world,
		rng = rng,
		start = opts.start or workspace:GetServerTimeNow(),
		kinds = shuffle(rng, map and map.events or {}),
		n = 0,
		id = 1,
		events = {},
		bombs = {},
		chaos = opts.chaos == true,
		next = if opts.arena then math.huge elseif opts.chaos then (if opts.sandbox then 15 else 50) else (if opts.sandbox then 45 else 100),
		sandbox = opts.sandbox == true,
		tide = {},
	}
	ReplicatedStorage:SetAttribute("Events", "[]")
end

local function begin(t: number)
	local world = st.world
	for tries = 0, #st.kinds - 1 do
		local k = st.kinds[(st.n + tries) % #st.kinds + 1]
		local D = E[k]
		local t0, t1 = t + 7, t + 7 + D.dur
		local biomes = D.biomes or { D.biome }
		local ok = {}
		for _, h in world.hexes do
			if not table.find(biomes, h.biome) or h.state ~= "stable" or not (h.warnAt > t1 + 10) then
				continue
			end
			local busy = false
			for _, o in st.events do
				if o.hex == h.i and t < o.t1 + 5 then
					busy = true
				end
			end
			if busy then
				continue
			end
			if k == "tide" then
				local lagoon = false
				for _, p in world.ponds do
					if p.big and p.hex == h.i then
						lagoon = true
					end
				end
				if not lagoon then
					continue
				end
			end
			table.insert(ok, h)
		end
		if #ok > 0 then
			local h = ok[st.rng:NextInteger(1, #ok)]
			local e = { id = st.id, k = k, hex = h.i, t0 = t0, t1 = t1 }
			st.id += 1
			st.n += tries + 1
			table.insert(st.events, e)
			world:addEvent(e)
			publish()
			sector:FireAllClients("evt", { id = e.id, k = k, hex = h.i, t0 = t0, t1 = t1 })
			st.next = if st.chaos then t0 + st.rng:NextNumber(16, 28) else t1 + st.rng:NextNumber(30, 65)
			return
		end
	end
	st.next = t + 40 -- aucun secteur disponible pour l'instant
end

local function inHex(world, h)
	local out = {}
	for _, a in Actors.alive() do
		if a.root and a.drop == nil then
			local p = a.root.Position / S
			local hx = world:hexAt(p.X, p.Z)
			if hx == h then
				table.insert(out, a)
			end
		end
	end
	return out
end

local function launchBomb(e, t: number)
	local world = st.world
	local h = world.hexes[e.hex + 1]
	if h.state ~= "stable" and h.state ~= "warn" then
		return
	end
	local rng = st.rng
	local x, z
	local targets = inHex(world, h)
	if #targets > 0 and rng:NextNumber() < 0.5 then
		local p = targets[rng:NextInteger(1, #targets)].root.Position / S
		x, z = p.X + rng:NextNumber(-7, 7), p.Z + rng:NextNumber(-7, 7)
	else
		-- au hasard dans le secteur (disque intérieur de l'hexagone)
		local a, r = rng:NextNumber(0, 2 * math.pi), math.sqrt(rng:NextNumber()) * Config.HEX_R * 0.78
		x, z = h.cx + math.cos(a) * r, h.cz + math.sin(a) * r
	end
	local y = world:groundAt(x, z)
	if y ~= y or y == -math.huge then
		return
	end
	local b = { id = st.id, x = x, y = y, z = z, at = t + BOMB.fall, hex = h.i }
	st.id += 1
	table.insert(st.bombs, b)
	sector:FireAllClients("bomb", { id = b.id, x = x, y = y, z = z, at = st.start + b.at, hex = h.i, fall = BOMB.fall })
end

local function explode(b)
	for _, a in Actors.alive() do
		if not a.root then
			continue
		end
		local p = a.root.Position / S
		local dv = Vector3.new(p.X - b.x, p.Y - 1 + 0.9 - b.y, p.Z - b.z)
		local d = dv.Magnitude
		if d > BOMB.r then
			continue
		end
		local k = 1 - d / BOMB.r
		local dd = if d > 0.01 then d else 1
		local push = Vector3.new((p.X - b.x) / dd * 9 * k, 5 + 5 * k, (p.Z - b.z) / dd * 9 * k) * S
		Damage.apply(a, BOMB.min + BOMB.dmg * k, nil, "lava", false, a.root.Position)
		if a.st == "alive" then
			if a.player then
				kb:FireClient(a.player, push)
			else
				a.root.AssemblyLinearVelocity += push
			end
		end
	end
end

-- marée : l'eau gagne une couche de voxels sur la plage du lagon tant que la marée est haute
local function tides(t: number)
	local world = st.world
	for _, p in world.ponds do
		if not p.big then
			continue
		end
		local high = world:tideK(p) > 0.5
		if (st.tide[p] == true) == high then
			continue
		end
		st.tide[p] = high
		local h = world.hexes[p.hex + 1]
		if h.state ~= "stable" and h.state ~= "warn" then
			continue
		end
		local R = p.r * (1 + W.TIDE_R) * S
		local top = math.ceil((p.y * S) / 4) * 4
		local region = Region3.new(Vector3.new(p.x * S - R, top, p.z * S - R), Vector3.new(p.x * S + R, top + 4, p.z * S + R)):ExpandToGrid(4)
		pcall(function()
			if high then
				workspace.Terrain:ReplaceMaterial(region, 4, Enum.Material.Air, Enum.Material.Water)
			else
				workspace.Terrain:ReplaceMaterial(region, 4, Enum.Material.Water, Enum.Material.Air)
			end
		end)
	end
end

-- t : secondes depuis le départ de la partie
function SectorEvents.tick(t: number)
	if not st then
		return
	end
	if t >= st.next then
		begin(t)
	end
	for _, e in st.events do
		if e.k ~= "lava" or t < e.t0 or t >= e.t1 or t < (e.nb or 0) then
			continue
		end
		e.nb = t + st.rng:NextNumber(0.3, 0.65)
		launchBomb(e, t)
	end
	if #st.bombs > 0 then
		local keep = {}
		for _, b in st.bombs do
			if t < b.at then
				table.insert(keep, b)
			else
				explode(b)
			end
		end
		st.bombs = keep
	end
	tides(t)
	local n = #st.events
	local keep = {}
	for _, e in st.events do
		if t < e.t1 + 5 then
			table.insert(keep, e)
		end
	end
	if #keep ~= n then
		st.events = keep
		publish()
	end
end

function SectorEvents.state()
	return st
end

return SectorEvents

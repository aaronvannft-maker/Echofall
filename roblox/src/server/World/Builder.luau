--!nonstrict
-- Construit la carte d'une partie dans Roblox à partir du World généré (code traduit du web) :
--   • terrain voxel (îles flottantes, lacs, lave, glace), couleurs des matériaux selon les biomes ;
--   • collisions = exactement les colliders du web (boîtes et cylindres), pour la même jouabilité ;
--   • décor par secteur (bâtiments, arbres, accessoires, lumières) dans un Model par secteur.
-- La chute d'un secteur efface ses voxels et ses collisions ; le client anime sa chute (Hex_i).
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Shared = ReplicatedStorage.Shared
local Scale = require(Shared.World.Scale)
local TerrainGrid = require(Shared.World.TerrainGrid)
local Config = require(Shared.Gen.config)
local Decor = require(script.Parent.Decor)
local Models = require(script.Parent.Models)
local DecorPlan = require(Shared.World.DecorPlan)

local S, V = Scale.S, Scale.VOXEL
local CHUNK = 32 -- colonnes par bloc écrit d'un coup
local Builder = {}
Builder.__index = Builder

local ENUM = setmetatable({ Under = Enum.Material.Slate, Air = Enum.Material.Air }, {
	__index = function(t, k)
		local m = (Enum.Material :: any)[k]
		t[k] = m
		return m
	end,
})

local function hex(c: string): Color3
	return Color3.fromHex(c)
end

-- Couleur de chaque matériau de terrain pour cette carte : le biome qui l'utilise donne sa couleur.
local function paintTerrain(terrain: Terrain, mapKey: string)
	local M = Config.MAPS[mapKey]
	local colors = {
		Rock = hex(Config.BIOMES[M.center].rock),
		Snow = hex("#f2f4ff"),
		Sand = hex("#e9d6a8"),
		Under = hex(M.under[1]),
		Asphalt = hex("#6f6a84"),
		Pavement = hex("#bdb6cc"),
		Ice = hex("#a8d8f2"),
		Basalt = hex("#5a4650"),
		CrackedLava = hex("#ff6a2a"),
	}
	-- la ville n'impose pas sa couleur : son matériau sert aux trottoirs
	for biome in M.counts do
		if biome ~= "ville" then
			colors[TerrainGrid.materialOf(mapKey, biome)] = hex(Config.BIOMES[biome].ground[1])
		end
	end
	for _, b in { M.center, M.arena } do
		if b and b ~= "ville" then
			colors[TerrainGrid.materialOf(mapKey, b)] = hex(Config.BIOMES[b].ground[1])
		end
	end
	for key, c in colors do
		terrain:SetMaterialColor(ENUM[key], c)
	end
	terrain.WaterColor = hex("#3f8fa0")
	terrain.WaterTransparency = 0.35
	terrain.WaterReflectance = 0.25
	terrain.WaterWaveSize = 0.08
	terrain.WaterWaveSpeed = 6
end

local function writeChunk(terrain: Terrain, ix: number, iz: number, ch)
	local mats = ch.mats
	for i = 1, #mats do
		for j = 1, ch.ny do
			local row = mats[i][j]
			for k = 1, #row do
				row[k] = ENUM[row[k]]
			end
		end
	end
	local lo = Vector3.new(ix * V, ch.y0 * V, iz * V)
	local hi = lo + Vector3.new(#mats * V, ch.ny * V, #mats[1][1] * V)
	terrain:WriteVoxels(Region3.new(lo, hi), V, mats, ch.occ)
end

-- collider du web → pièce de collision invisible (les balles la touchent : CanQuery)
local function colliderPart(c): BasePart?
	local p
	if c.type == "box" or c.type == "ramp" then
		local size = Vector3.new(c.maxX - c.minX, c.maxY - c.minY, c.maxZ - c.minZ) * S
		local center = Vector3.new(c.minX + c.maxX, c.minY + c.maxY, c.minZ + c.maxZ) * (S / 2)
		if c.type == "ramp" then
			p = Instance.new("WedgePart")
			-- la pente monte vers (fx, fz) : le haut du coin Roblox est vers -Z local
			p.Size = Vector3.new(c.hw * 2 * S, size.Y, c.hl * 2 * S)
			p.CFrame = CFrame.lookAt(center, center + Vector3.new(c.fx, 0, c.fz)) * CFrame.Angles(0, math.pi, 0)
		else
			p = Instance.new("Part")
			p.Size = size
			p.CFrame = CFrame.new(center)
		end
	elseif c.type == "cyl" then
		p = Instance.new("Part")
		p.Shape = Enum.PartType.Cylinder
		local h = (c.maxY - c.minY) * S
		p.Size = Vector3.new(h, c.r * 2 * S, c.r * 2 * S)
		p.CFrame = CFrame.new(c.x * S, (c.minY + c.maxY) * S / 2, c.z * S) * CFrame.Angles(0, 0, math.rad(90))
	else
		return nil
	end
	p.Name = "Col"
	p.Anchored = true
	p.Transparency = 1
	p.CanCollide = true
	p.CanQuery = true
	p.CanTouch = false
	p.CastShadow = false
	return p
end

local function boxKey(a: { number }): string
	return string.format("%.2f,%.2f,%.2f,%.2f,%.2f,%.2f", a[1], a[2], a[3], a[4], a[5], a[6])
end

-- Construit tout. opts = { parent = Workspace, onProgress = function(étape, fraction) }
function Builder.build(world, mapKey: string, opts)
	opts = opts or {}
	local self = setmetatable({}, Builder)
	self.world = world
	self.map = mapKey
	self.grid = TerrainGrid.new(world, mapKey)
	self.terrain = workspace.Terrain
	local progress = opts.onProgress or function() end

	local old = (opts.parent or workspace):FindFirstChild("Map")
	if old then
		old:Destroy()
	end
	local root = Instance.new("Folder")
	root.Name = "Map"
	self.root = root

	-- 1. terrain
	local terrain = self.terrain
	terrain:Clear()
	paintTerrain(terrain, mapKey)
	local g = self.grid
	local total = math.ceil((g.ix1 - g.ix0) / CHUNK) * math.ceil((g.iz1 - g.iz0) / CHUNK)
	local n = 0
	for ix = g.ix0, g.ix1 - 1, CHUNK do
		for iz = g.iz0, g.iz1 - 1, CHUNK do
			local ch = g:chunk(ix, iz, CHUNK, CHUNK)
			if ch then
				writeChunk(terrain, ix, iz, ch)
			end
			n += 1
			if n % 4 == 0 then
				progress("terrain", n / total)
				task.wait()
			end
		end
	end

	-- 2. secteurs : décor et collisions
	self.hexModels = {}
	local decorOf, colsOf = {}, {}
	local B = Config.BIOMES
	local unknown = {}
	for _, h in world.hexes do
		local m = Instance.new("Model")
		m.Name = "Hex_" .. h.i
		m:SetAttribute("biome", h.biome)
		m:SetAttribute("name", h.name)
		local decor = Instance.new("Folder")
		decor.Name = "Decor"
		decor.Parent = m
		local cols = Instance.new("Folder")
		cols.Name = "Collision"
		cols.Parent = m
		self.hexModels[h.i] = m
		decorOf[h.i], colsOf[h.i] = decor, cols
	end
	-- boîtes visibles qui sont aussi des colliders : une seule pièce
	local visible = {}
	for _, h in world.hexes do
		for _, p in world.parts[h.i + 1].solid do
			if p.t == "box" then
				visible[h.i .. ":" .. boxKey(p.a)] = p
			end
		end
	end
	local merged = {}
	for k, c in world.colliders do
		local h = world.hexes[(c.hex or 0) + 1]
		if c.type == "box" and visible[c.hex .. ":" .. boxKey({ c.minX, c.minY, c.minZ, c.maxX, c.maxY, c.maxZ })] then
			merged[c.hex .. ":" .. boxKey({ c.minX, c.minY, c.minZ, c.maxX, c.maxY, c.maxZ })] = true
		elseif h then
			local p = colliderPart(c)
			if p then
				p.Parent = colsOf[h.i]
			end
		end
		if k % 400 == 0 then
			progress("collisions", k / #world.colliders)
			task.wait()
		end
	end
	-- modèles 3D du web (chargés une fois par serveur)
	Models.load()
	for idx, h in world.hexes do
		local ctx = { snowy = B[h.biome] and B[h.biome].snowy, unknown = unknown }
		local parts = world.parts[h.i + 1]
		for _, p in parts.solid do
			if p.t == "box" then
				Decor.box(decorOf[h.i], p, merged[h.i .. ":" .. boxKey(p.a)] == true)
			end
		end
		-- le décor comme sur le web : même plan, mêmes modèles, mêmes couleurs
		for _, e in DecorPlan.hex(world, h) do
			Decor.entry(decorOf[h.i], e, ctx)
		end
		self.hexModels[h.i].Parent = root
		progress("décor", idx / #world.hexes)
		task.wait()
	end
	for k in unknown do
		warn("[ECHOFALL] décor sans modèle Roblox :", k)
	end
	root.Parent = opts.parent or workspace
	return self
end

-- Efface les voxels d'un secteur (toutes les colonnes qui lui appartiennent)
function Builder:clearHexTerrain(i: number)
	local g, terrain = self.grid, self.terrain
	local ix0, iz0, ix1, iz1 = g:hexColumns(i)
	local y0 = math.floor(-95 * S / V)
	local y1 = math.ceil(((self.world.maxTerrain or 60) + 8) * S / V)
	local region = Region3.new(Vector3.new(ix0 * V, y0 * V, iz0 * V), Vector3.new(ix1 * V, y1 * V, iz1 * V))
	local mats, occ = terrain:ReadVoxels(region, V)
	local size = mats.Size
	for a = 1, size.X do
		for c = 1, size.Z do
			if g:hexOfColumn(ix0 + a - 1, iz0 + c - 1) == i then
				for b = 1, size.Y do
					mats[a][b][c] = Enum.Material.Air
					occ[a][b][c] = 0
				end
			end
		end
	end
	terrain:WriteVoxels(region, V, mats, occ)
end

-- Bloc de sol qui tombe à la place du terrain effacé (forme d'hexagone + cône rocheux)
function Builder:fallProxy(i: number): Model
	local h = self.world.hexes[i + 1]
	local M = Config.MAPS[self.map]
	local B = Config.BIOMES[h.biome]
	local R, INR = Config.HEX_R, Config.HEX_R * math.sqrt(3) / 2
	local top = self.world:terrainH(h.cx, h.cz)
	local m = Instance.new("Model")
	m.Name = "Ground"
	local function piece(shape, size, cf, color, mat)
		local p = Decor.part(m, shape, size, cf, color, mat)
		p.CastShadow = true
		return p
	end
	local c0 = CFrame.new(h.cx * S, (top - 3) * S, h.cz * S)
	for k = 0, 2 do
		local yaw = -math.rad(60 * k)
		piece(Enum.PartType.Block, Vector3.new(2 * INR * S, 6 * S, R * S), c0 * CFrame.Angles(0, yaw, 0), hex(B.ground[1]), Enum.Material.Grass)
	end
	local cone = { { 0.95, -3, -18 }, { 0.7, -18, -36 }, { 0.42, -36, -56 }, { 0.18, -56, -72 } }
	for idx, t in cone do
		local r, a, b = t[1] * INR, top + t[2], t[3]
		local hgt = math.max(2, a - b)
		piece(
			Enum.PartType.Cylinder,
			Vector3.new(hgt * S, r * 2 * S, r * 2 * S),
			CFrame.new(h.cx * S, (a + b) / 2 * S, h.cz * S) * CFrame.Angles(0, 0, math.rad(90)),
			hex(if idx < 3 then M.under[1] else M.under[2]),
			Enum.Material.Slate
		)
	end
	return m
end

-- Début de la chute d'un secteur : plus de collisions ni de terrain ; le bloc de sol rejoint le modèle
-- du secteur, que les clients font tomber (et que l'on détruit une fois hors de vue).
function Builder:dropHex(i: number)
	local m = self.hexModels[i]
	if not m or m:GetAttribute("falling") then
		return
	end
	m:SetAttribute("falling", workspace:GetServerTimeNow())
	local cols = m:FindFirstChild("Collision")
	if cols then
		cols:Destroy()
	end
	-- l'alerte s'arrête quand le secteur tombe (rideau, fissures et poussière retirés)
	local fx = m:FindFirstChild("WarnFx")
	if fx then
		fx:Destroy()
	end
	for _, d in m.Decor:GetDescendants() do
		if d:IsA("BasePart") then
			d.CanCollide = false
			d.CanQuery = false
		end
	end
	self:fallProxy(i).Parent = m
	self:clearHexTerrain(i)
	task.delay(14, function()
		if m.Parent then
			m:Destroy()
		end
	end)
end

-- Pièce de construction du bac à sable (mur, sol, rampe…) : ses colliders deviennent des pièces
function Builder:addColliders(hexIndex: number, list)
	local m = self.hexModels[hexIndex]
	if not m then
		return {}
	end
	local out = {}
	for _, c in list do
		local p = colliderPart(c)
		if p then
			p.Parent = m:FindFirstChild("Collision") or m
			table.insert(out, p)
		end
	end
	return out
end

function Builder:destroy()
	if self.root then
		self.root:Destroy()
	end
	self.terrain:Clear()
end

return Builder

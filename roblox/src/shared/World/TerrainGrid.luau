--!nonstrict
--!native
-- Carte générée (World traduit du jeu web) → colonnes de voxels pour le terrain Roblox.
-- Module pur (aucune API Roblox) : testé avec Lune. Les matériaux sont des clés texte,
-- converties en Enum.Material par le constructeur (src/server/World/Builder.luau).
--
-- Chaque secteur est une île flottante : dessus = relief du web, dessous = cône rocheux
-- (comme le « dessous rocheux » du rendu web). Une colonne appartient au secteur qui contient son centre.
local W = require("../Gen/world")
local C = require("../Gen/config")
local Scale = require("./Scale")

local S, V, LIFT = Scale.S, Scale.VOXEL, Scale.LIFT

local TerrainGrid = {}
TerrainGrid.__index = TerrainGrid

-- matériau de surface de chaque biome (clé = matériau Roblox, la couleur vient du biome)
TerrainGrid.BIOME_MAT = {
	-- archipel
	verdance = "Grass",
	jungle = "LeafyGrass",
	montagne = "Ground",
	lagon = "Sand",
	cristaux = "Limestone",
	ruines = "Sandstone",
	braise = "Mud",
	ville = "Pavement",
	cite = "Concrete",
	volcan = "Basalt",
	-- givre
	toundra = "Snow",
	sapins = "Salt",
	pics = "Limestone",
	glacier = "Glacier",
	village = "Pavement",
	sources = "Concrete",
	-- dunes
	dunes = "Sand",
	canyon = "Sandstone",
	oasis = "Limestone",
	kasbah = "Pavement",
	salines = "Salt",
}
-- les ruines des dunes ne peuvent pas partager le grès du canyon (couleur différente)
TerrainGrid.MAP_OVERRIDE = { dunes = { ruines = "Ground" } }

local function clamp(v: number, a: number, b: number): number
	return if v < a then a elseif v > b then b else v
end
local function lerp(a: number, b: number, t: number): number
	return a + (b - a) * t
end

-- matériau de terrain d'un biome sur une carte
function TerrainGrid.materialOf(mapKey: string, biome: string): string
	local over = TerrainGrid.MAP_OVERRIDE[mapKey]
	return (over and over[biome]) or TerrainGrid.BIOME_MAT[biome] or "Grass"
end

function TerrainGrid.new(world, mapKey: string)
	local self = setmetatable({}, TerrainGrid)
	self.world = world
	self.map = mapKey
	self.mat = setmetatable({}, {
		__index = function(_, biome)
			return TerrainGrid.materialOf(mapKey, biome)
		end,
	})
	-- plans d'eau utiles à chaque secteur (les grands lacs débordent sur les voisins)
	self.pondsOf = {}
	for _, h in world.hexes do
		local list = {}
		for _, p in world.ponds do
			if p.hex == h.i or p.big then
				table.insert(list, p)
			end
		end
		self.pondsOf[h.i] = list
	end
	local b = world.bounds
	-- emprise en voxels (colonnes) de toute la carte
	self.ix0 = math.floor(b.minX * S / V) - 1
	self.ix1 = math.ceil(b.maxX * S / V) + 1
	self.iz0 = math.floor(b.minZ * S / V) - 1
	self.iz1 = math.ceil(b.maxZ * S / V) + 1
	return self
end

-- Colonne au point (x, z) en mètres. Renvoie nil hors carte, sinon :
-- { hex, top, bottom, mat, liquid, liquidTop } (hauteurs en mètres)
function TerrainGrid:column(x: number, z: number)
	local world = self.world
	local h = world:hexAt(x, z)
	if not h then
		return nil
	end
	local dx, dz = x - h.cx, z - h.cz
	local r = W.hexNorm(dx, dz)
	if r > 1.001 then
		return nil
	end
	local top = world:terrainH(x, z)
	-- dessous : falaise de 6 m au bord, puis cône jusqu'à -70 m au centre, un peu irrégulier
	local jag = world.noise.n2(x * 0.07, z * 0.07) * 3
	local bottom
	if r > 0.62 then
		bottom = lerp(-29 + jag, top - 6, (r - 0.62) / 0.38)
	else
		bottom = lerp(-70 + jag * 2, -29 + jag, r / 0.62)
	end
	bottom = math.min(bottom, top - 2)

	local biome = h.biome
	local mat = self.mat[biome]
	local n = world:normalAt(x, z)
	if n.y < 0.72 then
		mat = "Rock"
	end
	if (biome == "montagne" or biome == "pics") and top > h.snowY - 1.5 and n.y > 0.55 then
		mat = "Snow"
	end
	-- ville : rues, trottoirs autour des immeubles, parcs
	if biome == "ville" and r < 0.84 then
		local walk = false
		for _, st in world.sites[h.i + 1] do
			if math.abs(x - st.x) - st.w / 2 < 2.6 and math.abs(z - st.z) - st.d / 2 < 2.6 then
				walk = true
				break
			end
		end
		local park = false
		for _, q in h.parks or {} do
			if math.sqrt((x - q.x) ^ 2 + (z - q.z) ^ 2) < 9.5 then
				park = true
			end
		end
		mat = if park then "Grass" elseif walk then "Pavement" else "Asphalt"
	end

	local liquid, liquidTop = nil, nil
	for _, p in self.pondsOf[h.i] do
		local dd = math.sqrt((x - p.x) ^ 2 + (z - p.z) ^ 2) / p.r
		if dd <= 1.5 then
			if p.kind == 2 then
				-- lave : cratère rempli de lave figée incandescente, bord brûlé
				if dd < 1 then
					if top < p.y then
						liquid, liquidTop = "CrackedLava", p.y
					end
					mat = "CrackedLava"
				elseif dd < 1.2 then
					mat = "Basalt"
				end
			elseif p.kind == 3 then
				-- glace : surface solide et glissante au niveau de l'eau
				if dd < 1 then
					if top < p.y then
						liquid, liquidTop = "Ice", p.y
					end
					mat = "Ice"
				elseif dd < 1.2 then
					mat = "Snow"
				end
			else
				-- eau (0), eau de cristal (1), source chaude (4)
				if top < p.y then
					liquid, liquidTop = "Water", p.y
					mat = "Sand"
				elseif dd < 1.25 and mat ~= "Rock" then
					mat = "Sand"
				end
			end
		end
	end
	return { hex = h.i, top = top, bottom = bottom, mat = mat, liquid = liquid, liquidTop = liquidTop, rim = r }
end

-- Bloc de nx × nz colonnes à partir de la colonne (ix0, iz0) (indices de voxels).
-- Renvoie nil si le bloc est vide, sinon { y0, ny, mats[x][y][z], occ[x][y][z], hexes = { [i] = true } }.
-- Les deux couches du dessus prennent le matériau de surface, le reste celui du dessous ("Under").
function TerrainGrid:chunk(ix0: number, iz0: number, nx: number, nz: number)
	local cols = table.create(nx)
	local lo, hi = math.huge, -math.huge
	local hexes = {}
	for i = 1, nx do
		local row = table.create(nz)
		cols[i] = row
		local x = (ix0 + i - 0.5) * V / S
		for k = 1, nz do
			local z = (iz0 + k - 0.5) * V / S
			local c = self:column(x, z)
			row[k] = c or false
			if c then
				hexes[c.hex] = true
				local b = c.bottom * S
				local t = math.max(c.top, c.liquidTop or -math.huge) * S
				if b < lo then
					lo = b
				end
				if t > hi then
					hi = t
				end
			end
		end
	end
	if lo == math.huge then
		return nil
	end
	local y0 = math.floor(lo / V)
	local ny = math.ceil(hi / V) - y0 + 1
	local mats, occ = table.create(nx), table.create(nx)
	for i = 1, nx do
		local mi, oi = table.create(ny), table.create(ny)
		mats[i], occ[i] = mi, oi
		for j = 1, ny do
			mi[j], oi[j] = table.create(nz, "Air"), table.create(nz, 0)
		end
		for k = 1, nz do
			local c = cols[i][k]
			if c then
				-- hauteurs écrites un demi-voxel plus bas : la surface lissée retombe sur le relief web
				local B, T = c.bottom * S - LIFT, c.top * S - LIFT
				local L = if c.liquid then c.liquidTop * S - LIFT else nil
				for j = 1, ny do
					local v0 = (y0 + j - 1) * V
					local v1 = v0 + V
					local f = (math.min(T, v1) - math.max(B, v0)) / V
					if f > 0 then
						mi[j][k] = if T - v1 < V * 2 then c.mat else "Under"
						oi[j][k] = clamp(f, 0, 1)
					elseif L and v1 > T and v0 < L then
						mi[j][k] = c.liquid
						oi[j][k] = clamp((math.min(L, v1) - math.max(T, v0)) / V, 0, 1)
					end
				end
			end
		end
	end
	return { y0 = y0, ny = ny, mats = mats, occ = occ, hexes = hexes }
end

-- Le secteur i couvre-t-il la colonne (ix, iz) ? (pour effacer un secteur qui tombe)
function TerrainGrid:hexOfColumn(ix: number, iz: number): number?
	local x = (ix + 0.5) * V / S
	local z = (iz + 0.5) * V / S
	local h = self.world:hexAt(x, z)
	if not h or W.hexNorm(x - h.cx, z - h.cz) > 1.001 then
		return nil
	end
	return h.i
end

-- Emprise en colonnes d'un secteur (pour ne relire / réécrire que lui)
function TerrainGrid:hexColumns(i: number): (number, number, number, number)
	local h = self.world.hexes[i + 1]
	local R = C.HEX_R
	return math.floor((h.cx - R) * S / V) - 1, math.floor((h.cz - R) * S / V) - 1, math.ceil((h.cx + R) * S / V) + 1, math.ceil((h.cz + R) * S / V) + 1
end

return TerrainGrid

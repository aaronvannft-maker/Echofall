--!nonstrict
-- Plan du décor d'un secteur, identique au rendu web (src/render.js) :
--   • boucle des éléments du monde (arbres, accessoires, palmiers, rochers, cactus, igloos, arches, lampadaires,
--     héliports, fontaines, orbes, cristaux, feux) ;
--   • décor secondaire (addDecor : buissons, fleurs, champignons, cailloux, souches, éclats), même tirage.
-- Module pur (testé avec Lune) : chaque entrée dit quel modèle poser, où, tourné et mis à l'échelle comment,
-- et la couleur de chacune de ses parties (texte « #rrggbb », calculée comme three.js). Les bâtiments
-- (boîtes) sont traités à part.
local lualib = require("../Gen/lualib_bundle")
local U = require("../Gen/util")
local W = require("../Gen/world")
local C = require("../Gen/config")
local Lib = require("../Gen/models")
local Tint = require("./Tint")

local M, WEB = Lib.models, Lib.web
local DecorPlan = {}

export type Entry = {
	m: string, -- modèle (clé de Gen/models)
	x: number,
	y: number,
	z: number,
	ry: number,
	n: { x: number, y: number, z: number }?, -- normale du terrain (l'objet s'incline)
	sx: number,
	sy: number,
	sz: number,
	col: { [string]: string }, -- couleur de chaque partie
	neon: boolean?, -- tout le modèle est lumineux (groupe « glow » du web)
	notex: boolean?, -- couleur au lieu de la texture d'origine (cristaux recolorés)
	fire: boolean?, -- feu de camp (flammes et lumière, pas de modèle)
}

local function low(s: string): string
	return string.lower(s)
end
local function has(s: string, word: string): boolean
	return string.find(low(s), word, 1, true) ~= nil
end

-- couleurs des parties d'un modèle ; recolor(matériau, couleur) → nouvelle couleur ou nil.
-- Les parties « snow:<matériau> » prennent la teinte du matériau puis blanchissent (snowify du web).
local function colorsOf(name: string, recolor): { [string]: string }
	local def = M[name]
	local out = {}
	if not def then
		return out
	end
	for _, part in def.parts do
		local mat, snow = part.name, false
		if string.sub(mat, 1, 5) == "snow:" then
			mat, snow = string.sub(mat, 6), true
		end
		local c = (recolor and recolor(mat, part.color)) or part.color
		if snow then
			c = Tint.lerp(c, Tint.SNOW, 0.88)
		end
		out[part.name] = c
	end
	return out
end
DecorPlan.colorsOf = colorsOf

local function tintAll(name: string, color: string): { [string]: string }
	return colorsOf(name, function()
		return color
	end)
end

-- recolorations du web (treeGeo, rockGeo, accessoires teintés…)
local function treeColors(leaf: string, trunk: string)
	return function(mat: string, c: string)
		if has(mat, "leaf") then
			return leaf
		elseif has(mat, "wood") or has(mat, "bark") then
			return Tint.lerp(c, trunk, 0.55)
		end
		return nil
	end
end
local function rockColors(rock: string, ground: string, crystal: string)
	return function(mat: string)
		if has(mat, "grass") then
			return Tint.mul(ground, 0.92)
		elseif has(mat, "crystal") then
			return crystal
		end
		return Tint.mul(rock, if has(mat, "track") then 0.8 else 1)
	end
end

local SNOWY_PROPS = { rock_large = true, log = true, tent = true, fence = true, barrels = true }

local function truthy(v): boolean
	return v ~= nil and v ~= false and v ~= 0 and v ~= ""
end

-- Décor d'un secteur h (table du World traduit). quality : 'ultra' par défaut, comme le web.
function DecorPlan.hex(world, h, quality: string?): { Entry }
	local out: { Entry } = {}
	local B = C.BIOMES[h.biome] or {}
	local snowy = truthy(B.snowy)
	local function add(e)
		table.insert(out, e)
	end
	local function uni(name: string, x, y, z, ry, k, col, n)
		add({ m = name, x = x, y = y, z = z, ry = ry or 0, n = n, sx = k, sy = k, sz = k, col = col })
	end

	for _, p in world.parts[h.i + 1].solid do
		local t = p.t
		if t == "tree" then
			local list = WEB.TREE_MODELS[h.biome] or WEB.TREE_MODELS.verdance
			local m = list[(p.v % 3) + 1]
			local name = if snowy then m .. "_snow" else m
			local k = (WEB.TREE_H[m] or 4.6) * p.s / M[m].size[2]
			uni(name, p.x, p.y - 0.15, p.z, p.ry, k, colorsOf(name, treeColors(p.c1, B.trunk)))
		elseif t == "prop" then
			if M[p.m] then
				local name = if snowy and SNOWY_PROPS[p.m] then p.m .. "_snow" else p.m
				local tint = p.tint
				local col = colorsOf(name, if tint then function(_, c)
					return Tint.lerp(c, tint, 0.6)
				end else nil)
				uni(name, p.x, p.y, p.z, p.ry, p.s, col, p.n)
			end
		elseif t == "palm" then
			local k = WEB.TREE_H.tree_palm * p.s / M.tree_palm.size[2]
			uni("tree_palm", p.x, p.y - 0.1, p.z, p.ry, k, colorsOf("tree_palm"))
		elseif t == "rock" then
			local alt = math.abs(math.sin(p.x * 3.1 + p.z * 1.7)) > 0.5
			local m = if alt then "rock_tall" else "crystal_rock"
			local col = colorsOf(m, rockColors(p.c, B.ground[2], B.crystal[1]))
			if m == "crystal_rock" then
				uni(m, p.x, p.y - 0.12 * p.s, p.z, p.ry, 2.05 * p.s, col)
			else
				local bb = M.rock_tall.size
				add({ m = m, x = p.x, y = p.y - 0.1 * p.s, z = p.z, ry = p.ry, sx = 1.75 * p.s / bb[1], sy = 1.15 * p.s / bb[2], sz = 1.75 * p.s / bb[3], col = col })
			end
		elseif t == "cactus" then
			local name = "cactus_" .. tostring(if p.v == 0 or p.v == 1 then p.v else 2) .. (if truthy(p.fl) then "f" else "")
			uni(name, p.x, p.y, p.z, p.ry, p.s, colorsOf(name))
		elseif t == "snowman" then
			uni("snowman", p.x, p.y, p.z, p.ry, p.s, colorsOf("snowman"))
		elseif t == "igloo" then
			uni("igloo", p.x, p.y, p.z, p.ry, 1, colorsOf("igloo"))
		elseif t == "arch" then
			-- variantes exportées tous les 0,5 m de rayon : la plus proche, étirée au rayon exact
			local rv = math.clamp(math.floor(p.R * 2 + 0.5) / 2, 5.5, 7.5)
			local name = "arch_" .. string.gsub(tostring(rv), "%.", "_")
			add({ m = name, x = p.x, y = p.y, z = p.z, ry = p.ry, sx = p.R / rv, sy = 1, sz = 1, col = tintAll(name, p.c) })
		elseif t == "lamp" then
			uni("lamp", p.x, p.y, p.z, 0, 1, colorsOf("lamp"))
		end
	end

	for _, p in world.parts[h.i + 1].glow do
		local t = p.t
		if t == "fire" then
			add({ m = "", x = p.x, y = p.y, z = p.z, ry = 0, sx = 1, sy = 1, sz = 1, col = {}, fire = true })
		elseif t == "helipad" or t == "fountain" then
			add({ m = t, x = p.x, y = p.y, z = p.z, ry = 0, sx = 1, sy = 1, sz = 1, col = colorsOf(t), neon = true })
		elseif t == "orb" then
			add({ m = "orb", x = p.x, y = p.y, z = p.z, ry = 0, sx = 1, sy = 1, sz = 1, col = tintAll("orb", p.c), neon = true })
		elseif t == "crystal" then
			local r = lualib.__TS__New(U.RNG, p.seed)
			local sz = M.crystal.size
			local ky = (if p.big then 26 else 3.4 * p.s) / sz[2]
			local kx = (if p.big then 7 else 1.5 * p.s) / sz[1]
			add({ m = "crystal", x = p.x, y = p.y - 0.25, z = p.z, ry = r:range(0, 6.28), sx = kx, sy = ky, sz = kx, col = tintAll("crystal", p.c), neon = true, notex = true })
		end
	end

	DecorPlan.extra(world, h, B, quality or "ultra", out)
	return out
end

-- addDecor du web : buissons, fleurs, champignons, cailloux, souches, éclats (même graine, mêmes tirages)
function DecorPlan.extra(world, h, B, quality: string, out: { Entry })
	local R = C.HEX_R
	local rng = lualib.__TS__New(U.RNG, (world.seed * 7 + h.i * 104729 + 3) % 4294967296)
	local occ = (world.hexOcc and world.hexOcc[h.i + 1]) or {}
	local mine = {}
	local parks = if h.biome == "ville" then (h.parks or {}) else nil
	local function spot(r: number)
		for _ = 0, 13 do
			local x, z = h.cx + rng:range(-R, R), h.cz + rng:range(-R, R)
			if parks then
				if #parks == 0 then
					return nil
				end
				local q = parks[rng:int(0, #parks - 1) + 1]
				x, z = q.x + rng:range(-8, 8), q.z + rng:range(-8, 8)
			end
			if W.hexNorm(x - h.cx, z - h.cz) > 0.9 then
				continue
			end
			if (h.biome == "montagne" or h.biome == "pics") and world:terrainH(x, z) > h.snowY then
				continue
			end
			if world:slick(x, z) then
				continue
			end
			if world:waterDepth(x, z, world:terrainH(x, z) + 0.05) > 0 then
				continue
			end
			local ok = true
			for _, o in occ do
				if (o.x - x) ^ 2 + (o.z - z) ^ 2 < (o.r + r + 0.4) ^ 2 then
					ok = false
					break
				end
			end
			if ok then
				for _, o in mine do
					if (o.x - x) ^ 2 + (o.z - z) ^ 2 < (o.r + r) ^ 2 then
						ok = false
						break
					end
				end
			end
			if not ok then
				continue
			end
			table.insert(mine, { x = x, z = z, r = r })
			return { x = x, z = z, y = world:lowH(x, z, r * 0.8), n = world:normalAt(x, z) }
		end
		return nil
	end
	local D = WEB.DECOR[h.biome] or {}
	local q = if quality == "low" then 0.5 elseif quality == "med" then 0.75 elseif quality == "ultra" then 1.35 else 1
	local function count(k: string): number
		return math.floor((D[k] or 0) * q + 0.5)
	end
	local function leafOf(): string
		return B.leaf[rng:int(0, #B.leaf - 1) + 1]
	end
	local FC = WEB.FLOWER_COLS
	local snowy = truthy(B.snowy)
	for _ = 1, count("bush") do
		local p = spot(0.6)
		if not p then
			continue
		end
		local big = rng:chance(0.4)
		local leaf = leafOf()
		local m = if big then "bush_large" else "bush"
		local name = if snowy then m .. "_snow" else m
		local col = colorsOf(name, function()
			return Tint.mul(leaf, 0.85)
		end)
		local sc = if h.biome == "jungle" then rng:range(2.4, 3.6) else rng:range(1.9, 2.8)
		local ry = rng:range(0, 6.28)
		table.insert(out, { m = name, x = p.x, y = p.y - 0.05, z = p.z, ry = ry, n = p.n, sx = sc, sy = sc, sz = sc, col = col })
	end
	for _ = 1, count("flower") do
		local p = spot(0.3)
		if not p then
			continue
		end
		local fc = FC[rng:int(0, #FC - 1) + 1]
		local leaf = leafOf()
		local col = colorsOf("flower_red", function(mat)
			return if has(mat, "grass") then leaf else fc
		end)
		local ry = rng:range(0, 6.28)
		local k = rng:range(1.8, 2.6)
		table.insert(out, { m = "flower_red", x = p.x, y = p.y - 0.03, z = p.z, ry = ry, sx = k, sy = k, sz = k, col = col })
	end
	for _ = 1, count("mushroom") do
		local p = spot(0.3)
		if not p then
			continue
		end
		local fc = FC[rng:int(0, #FC - 1) + 1]
		local col = colorsOf("mushroom_red", function(mat)
			return if has(mat, "red") then fc else nil
		end)
		local ry = rng:range(0, 6.28)
		local k = rng:range(1.8, 2.8)
		table.insert(out, { m = "mushroom_red", x = p.x, y = p.y - 0.03, z = p.z, ry = ry, sx = k, sy = k, sz = k, col = col })
	end
	for _ = 1, count("pebble") do
		local p = spot(0.4)
		if not p then
			continue
		end
		local col = colorsOf("rock_small", function(mat)
			return if has(mat, "grass") then Tint.mul(B.ground[2], 0.9) else B.rock
		end)
		local ry = rng:range(0, 6.28)
		local k = rng:range(1.1, 1.8)
		table.insert(out, { m = "rock_small", x = p.x, y = p.y - 0.06, z = p.z, ry = ry, sx = k, sy = k, sz = k, col = col })
	end
	for _ = 1, count("stump") do
		local p = spot(0.5)
		if not p then
			continue
		end
		local col = colorsOf("stump", function(mat, c)
			return if has(mat, "bark") then Tint.lerp(c, B.trunk, 0.55) else nil
		end)
		local ry = rng:range(0, 6.28)
		local k = rng:range(1.6, 2.1)
		table.insert(out, { m = "stump", x = p.x, y = p.y - 0.08, z = p.z, ry = ry, sx = k, sy = k, sz = k, col = col })
	end
	for _ = 1, count("shard") do
		local p = spot(0.4)
		if not p then
			continue
		end
		local c = B.crystal[rng:int(0, #B.crystal - 1) + 1]
		local ry = rng:range(0, 6.28)
		local sx, sy, sz = rng:range(0.25, 0.4), rng:range(0.3, 0.55), rng:range(0.25, 0.4)
		table.insert(out, { m = "crystal", x = p.x, y = p.y - 0.1, z = p.z, ry = ry, sx = sx, sy = sy, sz = sz, col = tintAll("crystal", c), neon = true, notex = true })
	end
end

return DecorPlan

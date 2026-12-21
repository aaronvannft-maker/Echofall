-- La génération du monde traduite en Luau doit produire exactement les mêmes cartes que le jeu web.
local fs = require("@lune/fs")
local serde = require("@lune/serde")
local lualib = require("../src/shared/Gen/lualib_bundle")
local W = require("../src/shared/Gen/world")

local function r3(v: number): number
	return math.floor(v * 1000 + 0.5) / 1000
end
local function sum(list, fn)
	local s = 0
	for _, x in list do
		s += fn(x)
	end
	return r3(s)
end

return function(T)
	local fx = serde.decode("json", fs.readFile("tests/fixtures.json"))
	for _, ref in fx.worlds do
		local label = "carte " .. (ref.opts.map or "?") .. (if ref.opts.arena then " (arène)" else "") .. " graine " .. ref.seed
		local t0 = os.clock()
		local w = lualib.__TS__New(W.World, ref.seed, ref.opts)
		local dt = os.clock() - t0
		local biomes, names = {}, {}
		for _, h in w.hexes do
			table.insert(biomes, h.biome)
			table.insert(names, h.name)
		end
		T.eq(table.concat(biomes, ","), ref.biomes, label .. " : biomes")
		T.eq(table.concat(names, ","), ref.names, label .. " : noms des secteurs")
		T.eq(#w.ponds, ref.ponds, label .. " : plans d'eau")
		T.eq(sum(w.ponds, function(p) return p.x + p.z + p.r + p.kind end), ref.pondSum, label .. " : position des plans d'eau", 0.01)
		local sites = 0
		for _, l in w.sites do
			sites += #l
		end
		T.eq(sites, ref.sites, label .. " : bâtiments")
		T.eq(#w.colliders, ref.cols, label .. " : collisions")
		T.eq(sum(w.colliders, function(c) return (c.minX or c.x or 0) + (c.maxY or 0) + (c.minZ or c.z or 0) end), ref.colSum, label .. " : géométrie des collisions", 0.05)
		T.eq(#w.lootSpots, ref.loot, label .. " : emplacements de butin")
		T.eq(sum(w.lootSpots, function(l) return (l.x or 0) + (l.y or 0) + (l.z or 0) end), ref.lootSum, label .. " : position du butin", 0.05)
		T.eq({ #w.crates, #w.updrafts, #w.vehicleSpots }, { ref.crates, ref.updrafts, ref.vehicles }, label .. " : coffres, courants, véhicules")
		local solid, glow = 0, 0
		for _, p in w.parts do
			solid += #p.solid
			glow += #p.glow
		end
		T.eq({ solid, glow }, { ref.solid, ref.glow }, label .. " : pièces de décor")
		local hs = {}
		for _, s in ref.samples do
			table.insert(hs, r3(w:terrainH(s[1], s[2])))
		end
		local want = {}
		for _, s in ref.samples do
			table.insert(want, s[3])
		end
		T.eq(hs, want, label .. " : relief", 0.002)
		print(string.format("  %s générée en %.2f s", label, dt))
	end
end

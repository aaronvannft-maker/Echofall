--!nonstrict
-- Données de la minicarte et de la grande carte, publiées aux joueurs en début de partie : chaque secteur
-- (centre, couleur du biome, nom, instants d'alerte et de chute en secondes depuis le départ, -1 s'il ne
-- tombe pas), rayon des secteurs, secteur final et limites de la carte.
local Config = require(game:GetService("ReplicatedStorage").Shared.Gen.config) :: any

local MapInfo = {}

function MapInfo.of(world, schedule)
	local hexes = {}
	for _, h in world.hexes do
		local b = Config.BIOMES[h.biome]
		table.insert(hexes, {
			i = h.i,
			x = math.floor(h.cx * 10 + 0.5) / 10,
			z = math.floor(h.cz * 10 + 0.5) / 10,
			c = if b then b.ground[1] else "#62c9a0",
			n = h.name,
			w = if h.warnAt and h.warnAt < math.huge then h.warnAt else -1,
			f = if h.fallAt and h.fallAt < math.huge then h.fallAt else -1,
		})
	end
	local bd = world.bounds
	return {
		hexes = hexes,
		R = Config.HEX_R,
		final = schedule.final,
		b = { minX = bd.minX, maxX = bd.maxX, minZ = bd.minZ, maxZ = bd.maxZ },
	}
end

return MapInfo

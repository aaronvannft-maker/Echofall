-- Découpage de la carte en voxels de terrain Roblox (module pur TerrainGrid).
local lualib = require("../src/shared/Gen/lualib_bundle")
local W = require("../src/shared/Gen/world")
local TerrainGrid = require("../src/shared/World/TerrainGrid")
local Scale = require("../src/shared/World/Scale")

local S, V = Scale.S, Scale.VOXEL
local KNOWN = {
	Air = true, Under = true, Rock = true, Snow = true, Sand = true, Water = true, CrackedLava = true, Ice = true,
	Basalt = true, Grass = true, Pavement = true, Asphalt = true,
}
for _, m in TerrainGrid.BIOME_MAT do
	KNOWN[m] = true
end

return function(T)
	for _, case in { { 12345, "archipel" }, { 987654321, "givre" }, { 424242, "dunes" } } do
		local seed, map = case[1], case[2]
		local w = lualib.__TS__New(W.World, seed, { map = map })
		local g = TerrainGrid.new(w, map)
		local label = "terrain " .. map

		-- chaque centre de secteur est une colonne de son secteur, au bon relief
		local okHex, okTop, okUnder = true, true, true
		for _, h in w.hexes do
			local c = g:column(h.cx, h.cz)
			if not c or c.hex ~= h.i then
				okHex = false
			elseif math.abs(c.top - w:terrainH(h.cx, h.cz)) > 1e-6 then
				okTop = false
			elseif c.bottom > c.top - 2 or c.bottom > -40 then
				okUnder = false
			end
		end
		T.ok(okHex, label .. " : chaque centre appartient à son secteur")
		T.ok(okTop, label .. " : relief identique au web")
		T.ok(okUnder, label .. " : dessous rocheux en cône sous chaque île")
		T.ok(g:column(w.bounds.maxX + 50, 0) == nil, label .. " : rien hors de la carte")

		-- un lac d'eau : la colonne au centre est inondée jusqu'au niveau du lac
		local wet = nil
		for _, p in w.ponds do
			if p.kind == 0 then
				wet = p
				break
			end
		end
		if wet then
			local c = g:column(wet.x, wet.z)
			T.ok(c and c.liquid == "Water" and math.abs(c.liquidTop - wet.y) < 1e-6, label .. " : eau au niveau du lac")
		end

		-- un bloc autour du premier secteur : dimensions, matériaux connus, occupation dans [0, 1]
		local h = w.hexes[1]
		local ix, iz = math.floor(h.cx * S / V) - 8, math.floor(h.cz * S / V) - 8
		local ch = g:chunk(ix, iz, 16, 16)
		T.ok(ch ~= nil and ch.hexes[h.i], label .. " : bloc non vide autour du centre")
		if ch then
			local dimsOk, matsOk, occOk, solid, top = #ch.mats == 16 and #ch.occ == 16, true, true, 0, false
			for i = 1, 16 do
				dimsOk = dimsOk and #ch.mats[i] == ch.ny
				for j = 1, ch.ny do
					dimsOk = dimsOk and #ch.mats[i][j] == 16
					for k = 1, 16 do
						local m, o = ch.mats[i][j][k], ch.occ[i][j][k]
						if not KNOWN[m] then
							matsOk = false
						end
						if o < 0 or o > 1 or (m == "Air") ~= (o == 0) then
							occOk = false
						end
						if m ~= "Air" then
							solid += 1
						end
					end
				end
			end
			-- la colonne du milieu : sa couche la plus haute remplie est à la hauteur du relief
			local mid = ch.occ[9]
			local x, z = (ix + 8.5) * V / S, (iz + 8.5) * V / S
			local c = g:column(x, z)
			local filled = 0
			for j = 1, ch.ny do
				if ch.mats[9][j][9] ~= "Air" and ch.mats[9][j][9] ~= "Water" then
					filled = (ch.y0 + j - 1) * V + mid[j][9] * V
				end
			end
			top = c ~= nil and math.abs(filled - (c.top * S - Scale.LIFT)) < 0.01
			T.ok(dimsOk, label .. " : dimensions du bloc")
			T.ok(matsOk, label .. " : matériaux connus")
			T.ok(occOk, label .. " : occupation cohérente")
			T.ok(solid > 16 * 16 * 4, label .. " : île pleine sous la surface")
			T.ok(top, label .. " : surface du bloc au niveau du relief")
		end
	end
end

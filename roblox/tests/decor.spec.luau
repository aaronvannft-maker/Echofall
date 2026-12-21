-- Décor des secteurs : même plan que le rendu web (addDecor exécuté tel quel, voir tools/export-fixtures.mjs),
-- et chaque modèle utilisé existe bien dans la bibliothèque exportée.
local fs = require("@lune/fs")
local serde = require("@lune/serde")
local lualib = require("../src/shared/Gen/lualib_bundle")
local W = require("../src/shared/Gen/world")
local C = require("../src/shared/Gen/config")
local Lib = require("../src/shared/Gen/models")
local DecorPlan = require("../src/shared/World/DecorPlan")
local Tint = require("../src/shared/World/Tint")

return function(T)
	local fx = serde.decode("json", fs.readFile("tests/fixtures.json"))
	local worlds = {}
	local bad, total, firstBad = 0, 0, nil
	for _, d in fx.decor do
		local key = d.seed .. d.map
		worlds[key] = worlds[key] or lualib.__TS__New(W.World, d.seed, { map = d.map })
		local w = worlds[key]
		local h = w.hexes[d.hex + 1]
		local out = {}
		DecorPlan.extra(w, h, C.BIOMES[h.biome] or {}, "ultra", out)
		total += #d.list
		if #out ~= #d.list then
			bad += 1
			firstBad = firstBad or string.format("%s secteur %d : %d objets au lieu de %d", d.map, d.hex, #out, #d.list)
			continue
		end
		for k, ref in d.list do
			local e = out[k]
			local same = e.m == ref.m and e.n ~= nil == ref.n
			for _, f in { "x", "y", "z", "ry", "sx", "sy", "sz" } do
				if math.abs(e[f] - ref[f]) > 0.002 then
					same = false
				end
			end
			if not same then
				bad += 1
				firstBad = firstBad or string.format("%s secteur %d objet %d : %s (%.3f, %.3f) au lieu de %s (%.3f, %.3f)", d.map, d.hex, k, e.m, e.x, e.z, ref.m, ref.x, ref.z)
				break
			end
		end
	end
	T.ok(bad == 0, "décor secondaire identique au web (" .. total .. " objets)" .. (if firstBad then " — " .. firstBad else ""))

	-- plan complet d'une carte : tous les modèles existent, couleurs valides
	local w = worlds["12345archipel"]
	local missing, n, badCol = {}, 0, 0
	for _, h in w.hexes do
		for _, e in DecorPlan.hex(w, h) do
			n += 1
			if not e.fire and not Lib.models[e.m] then
				missing[e.m] = true
			end
			for _, c in e.col do
				if not string.match(c, "^#%x%x%x%x%x%x$") then
					badCol += 1
				end
			end
		end
	end
	local miss = {}
	for k in missing do
		table.insert(miss, k)
	end
	T.ok(#miss == 0, "modèles du décor tous exportés" .. (if #miss > 0 then " (manquent : " .. table.concat(miss, ", ") .. ")" else ""))
	T.ok(badCol == 0, "couleurs du décor valides")
	T.ok(n > 3000, "carte archipel : " .. n .. " objets de décor")

	-- couleurs calculées comme three.js
	for _, c in fx.tint.lerp do
		T.eq(Tint.lerp(c[1], c[2], c[3]), c[4], "lerp " .. c[1] .. " → " .. c[2])
	end
	for _, c in fx.tint.mul do
		T.eq(Tint.mul(c[1], c[2]), c[3], "mul " .. c[1] .. " × " .. c[2])
	end
end

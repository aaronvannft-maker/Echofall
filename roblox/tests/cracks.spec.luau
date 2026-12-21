-- Fissures d'un secteur condamné : mêmes tracés que le web (fixtures calculées avec src/game.js)
local fs = require("@lune/fs")
local serde = require("@lune/serde")
local Cracks = require("../src/shared/World/Cracks")

return function(T)
	local fx = serde.decode("json", fs.readFile("tests/fixtures.json"))
	for _, c in fx.cracks do
		local label = "fissures du secteur " .. c.h.i
		local segs, pts, count, gsum = Cracks.of(c.h)
		T.eq(count, c.points, label .. " : nombre de points")
		T.ok(math.abs(gsum - c.gSum) < 0.01, label .. " : progression identique")
		local same = #pts == #c.pts
		for k, p in pts do
			local q = c.pts[k]
			if not q or math.abs(p[1] - q[1]) > 0.002 or math.abs(p[2] - q[2]) > 0.002 then
				same = false
			end
		end
		T.ok(same, label .. " : mêmes points que le web")
		local sorted = true
		for k = 2, #segs do
			if segs[k].g < segs[k - 1].g then
				sorted = false
			end
		end
		T.ok(sorted, label .. " : segments triés par moment d'apparition")
		local merged = Cracks.of(c.h, 3)
		T.ok(#merged < #segs / 2.5 and #merged > #segs / 4, label .. " : regroupés par 3 (" .. #merged .. " pièces)")
	end
end

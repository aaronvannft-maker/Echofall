--!nonstrict
-- Tracés des fissures d'un secteur qui va s'effondrer (module pur, testé avec Lune).
-- Traduction directe de buildCracks (src/game.js) : même suite aléatoire, mêmes appels dans le même ordre,
-- donc les mêmes fissures que sur le web. Renvoie des segments { ax, az, bx, bz, w, g } (mètres ; g = moment
-- d'apparition entre 0 et 1, segments triés par g), des points de poussière { x, z }, le nombre de points
-- et la somme de leurs g.
local C = require("../Gen/config")

export type Seg = { ax: number, az: number, bx: number, bz: number, w: number, g: number }
local Cracks = {}

function Cracks.of(h: { i: number, cx: number, cz: number }, every: number?): ({ Seg }, { { number } }, number, number)
	local R: number = C.HEX_R
	local idx: number = h.i
	local seed: number = (idx + 1) * 7919
	local function rnd(): number
		seed = (seed * 16807) % 2147483647
		return seed / 2147483647
	end
	local segs: { Seg } = {}
	local pts: { { number } } = {}
	local count, gsum = 0, 0 -- nombre de points et somme de leurs g (pour la comparaison avec le web)
	-- step : un segment tous les step points (moins de pièces dans Roblox, même tracé)
	local step: number = every or 1
	local function crack(x: number, z: number, a: number, n: number, w0: number, g0: number)
		-- ax, az, aw : dernier point émis ; lx, lz, lw, lg : dernier point du tracé
		local ax: number?, az, aw = nil, 0, 0
		local lx, lz, lw, lg = 0, 0, 0, 0
		for i = 0, n do
			local g = g0 + (1 - g0) * (i / n)
			local w = w0 * (1 - i / (n + 1)) + 0.04
			count += 1
			gsum += g
			if ax == nil then
				ax, az, aw = x, z, w
			elseif i % step == 0 then
				table.insert(segs, { ax = ax, az = az, bx = x, bz = z, w = (aw + w) / 2, g = g })
				ax, az, aw = x, z, w
			end
			lx, lz, lw, lg = x, z, w, g
			if i % 3 == 0 then
				table.insert(pts, { x, z })
			end
			if i > 2 and i < n - 2 and rnd() < 0.12 and w0 > 0.2 then
				local sign = if rnd() < 0.5 then -1 else 1
				local da = 0.6 + rnd() * 0.6
				crack(x, z, a + sign * da, math.floor((n - i) * 0.6), w0 * 0.55, g)
			end
			local st = 1.3 + rnd() * 0.7
			a += (rnd() - 0.5) * 0.7
			x += math.cos(a) * st
			z += math.sin(a) * st
			if math.sqrt((x - h.cx) ^ 2 + (z - h.cz) ^ 2) > R * 0.9 then
				break
			end
		end
		if ax ~= nil and (ax ~= lx or az ~= lz) then
			table.insert(segs, { ax = ax, az = az, bx = lx, bz = lz, w = (aw + lw) / 2, g = lg })
		end
	end
	-- grandes failles depuis le centre + fissures plus courtes un peu partout
	local n = 6 + math.floor(rnd() * 3)
	for c = 0, n - 1 do
		local r = rnd() * R * 0.2
		local a0 = (c / n) * math.pi * 2 + rnd() * 0.5
		local len = 30 + math.floor(rnd() * 12)
		local w0 = 0.5 + rnd() * 0.3
		local g0 = rnd() * 0.15
		crack(h.cx + math.cos(a0) * r, h.cz + math.sin(a0) * r, a0, len, w0, g0)
	end
	for _ = 1, 12 do
		local r = R * (0.3 + rnd() * 0.55)
		local a0 = rnd() * math.pi * 2
		local a = rnd() * math.pi * 2
		local len = 8 + math.floor(rnd() * 8)
		local w0 = 0.28 + rnd() * 0.2
		local g0 = 0.25 + rnd() * 0.45
		crack(h.cx + math.cos(a0) * r, h.cz + math.sin(a0) * r, a, len, w0, g0)
	end
	-- le client révèle les fissures dans l'ordre
	table.sort(segs, function(p: Seg, q: Seg): boolean
		return p.g < q.g
	end)
	return segs, pts, count, gsum
end

return Cracks

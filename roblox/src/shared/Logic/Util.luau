--!strict
-- Outils numériques identiques au jeu web (hash FNV-1a, générateurs pseudo-aléatoires 32 bits).
local Util = {}

local TWO32 = 4294967296

-- multiplication 32 bits non signée (équivalent de Math.imul(a, b) >>> 0)
function Util.imul(a: number, b: number): number
	a = a % TWO32
	b = b % TWO32
	local ah, al = a // 65536, a % 65536
	local bh, bl = b // 65536, b % 65536
	local mid = (ah * bl + al * bh) % 65536
	return (al * bl + mid * 65536) % TWO32
end

-- hash FNV-1a 32 bits d'une chaîne (octets ; nos clés sont en ASCII)
function Util.hash(s: string): number
	local h = 2166136261
	for i = 1, #s do
		h = Util.imul(bit32.bxor(h, string.byte(s, i)), 16777619)
	end
	return h
end

-- générateur congruentiel (défis du jour) : renvoie une fonction () -> [0, 1[
function Util.lcg(seed: number): () -> number
	local s = seed % TWO32
	return function()
		s = (s * 1664525 + 1013904223) % TWO32
		return s / TWO32
	end
end

-- mulberry32 (génération du monde)
function Util.mulberry32(seed: number): () -> number
	local a = seed % TWO32
	return function()
		a = (a + 0x6D2B79F5) % TWO32
		local t = Util.imul(bit32.bxor(a, bit32.rshift(a, 15)), bit32.bor(a, 1))
		t = bit32.bxor(t, (t + Util.imul(bit32.bxor(t, bit32.rshift(t, 7)), bit32.bor(t, 61))) % TWO32)
		return bit32.bxor(t, bit32.rshift(t, 14)) / TWO32
	end
end

-- mélange de Fisher-Yates déterministe puis n premiers éléments
function Util.pick<T>(pool: { T }, n: number, seed: number): { T }
	local r, a = Util.lcg(seed), table.clone(pool)
	for i = #a, 2, -1 do
		local j = math.floor(r() * i) + 1
		a[i], a[j] = a[j], a[i]
	end
	local out = {}
	for i = 1, math.min(n, #a) do
		out[i] = a[i]
	end
	return out
end

function Util.clamp(v: number, a: number, b: number): number
	return math.max(a, math.min(b, v))
end

-- arrondi façon Math.round (moitié vers +∞)
function Util.round(v: number): number
	return math.floor(v + 0.5)
end

-- date UTC « AAAA-MM-JJ » (dayKey du web)
function Util.dayKey(t: number): string
	return os.date("!%Y-%m-%d", t) :: string
end

-- semaine ISO « AAAA-Snn » (weekKey du web, en UTC)
function Util.weekKey(t: number): string
	local d = os.date("!*t", t) :: any
	local wday = d.wday - 1 -- 0 = dimanche
	if wday == 0 then
		wday = 7
	end
	local thursday = os.time({ year = d.year, month = d.month, day = d.day + 4 - wday, hour = 12 }) :: number
	local th = os.date("!*t", thursday) :: any
	local jan1 = os.time({ year = th.year, month = 1, day = 1, hour = 12 }) :: number
	local week = math.ceil(((thursday - jan1) / 86400 + 1) / 7)
	return string.format("%d-S%d", th.year, week)
end

return Util

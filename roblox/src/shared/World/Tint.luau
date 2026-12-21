--!strict
-- Couleurs comme three.js : les teintes du web sont calculées en espace linéaire (THREE.Color),
-- puis affichées en sRGB. Les couleurs circulent ici en texte hexadécimal sRGB (« #rrggbb »).
local Tint = {}

export type Lin = { number }

local function toLin(c: number): number
	return if c < 0.04045 then c * 0.0773993808 else ((c * 0.9478672986 + 0.0521327014) ^ 2.4)
end
local function toSrgb(c: number): number
	return if c < 0.0031308 then c * 12.92 else 1.055 * (c ^ 0.41666) - 0.055
end

function Tint.lin(h: string): Lin
	local s = string.gsub(h, "#", "")
	local r, g, b = tonumber(string.sub(s, 1, 2), 16) or 0, tonumber(string.sub(s, 3, 4), 16) or 0, tonumber(string.sub(s, 5, 6), 16) or 0
	return { toLin(r / 255), toLin(g / 255), toLin(b / 255) }
end

function Tint.hex(c: Lin): string
	local out = "#"
	for i = 1, 3 do
		local v = math.clamp(toSrgb(math.clamp(c[i], 0, 1)), 0, 1)
		out ..= string.format("%02x", math.floor(v * 255 + 0.5))
	end
	return out
end

-- c.lerp(b, t) de three.js (linéaire)
function Tint.lerp(a: string, b: string, t: number): string
	local x, y = Tint.lin(a), Tint.lin(b)
	return Tint.hex({ x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t, x[3] + (y[3] - x[3]) * t })
end

-- c.multiplyScalar(k) de three.js (linéaire)
function Tint.mul(a: string, k: number): string
	local x = Tint.lin(a)
	return Tint.hex({ x[1] * k, x[2] * k, x[3] * k })
end

Tint.SNOW = "#f4f8ff"

return Tint

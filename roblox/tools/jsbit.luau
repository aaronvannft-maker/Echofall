--!strict
-- Opérations binaires et fonctions Math de JavaScript, avec leur sémantique exacte (entiers 32 bits),
-- utilisées par le code traduit automatiquement depuis le jeu web (roblox/tools/js2luau.mjs).
local jsbit = {}
local TWO32, TWO31 = 4294967296, 2147483648

-- ToUint32 de JavaScript : troncature vers zéro puis modulo 2^32 (NaN et infinis → 0)
local function u32(x: any): number
	x = tonumber(x) or 0
	if x ~= x or x == math.huge or x == -math.huge then
		return 0
	end
	x = if x >= 0 then math.floor(x) else math.ceil(x)
	return x % TWO32
end
local function i32(x: number): number
	x = u32(x)
	return if x >= TWO31 then x - TWO32 else x
end
jsbit.u32, jsbit.i32 = u32, i32

function jsbit.bor(a: any, b: any): number
	return i32(bit32.bor(u32(a), u32(b)))
end
function jsbit.band(a: any, b: any): number
	return i32(bit32.band(u32(a), u32(b)))
end
function jsbit.bxor(a: any, b: any): number
	return i32(bit32.bxor(u32(a), u32(b)))
end
function jsbit.bnot(a: any): number
	return i32(bit32.bnot(u32(a)))
end
function jsbit.shl(a: any, b: any): number
	return i32(bit32.lshift(u32(a), u32(b) % 32))
end
function jsbit.shr(a: any, b: any): number
	return i32(bit32.arshift(u32(a), u32(b) % 32))
end
function jsbit.ushr(a: any, b: any): number
	return bit32.rshift(u32(a), u32(b) % 32)
end
function jsbit.imul(a: any, b: any): number
	local x, y = u32(a), u32(b)
	local xh, xl = x // 65536, x % 65536
	local yh, yl = y // 65536, y % 65536
	local mid = (xh * yl + xl * yh) % 65536
	return i32((xl * yl + mid * 65536) % TWO32)
end
function jsbit.hypot(...: number): number
	local s = 0
	for _, v in { ... } do
		s += v * v
	end
	return math.sqrt(s)
end
function jsbit.sign(x: number): number
	return if x > 0 then 1 elseif x < 0 then -1 else x
end
function jsbit.trunc(x: number): number
	return if x >= 0 then math.floor(x) else math.ceil(x)
end
function jsbit.clz32(x: any): number
	return bit32.countlz(u32(x))
end
-- arrondi au flottant 32 bits le plus proche (Math.fround / écriture dans un Float32Array)
function jsbit.fround(x: number): number
	return (string.unpack("<f", string.pack("<f", x)) :: number)
end
-- new Float32Array(n) / new Uint8Array(n) : tableau de n zéros (indices Luau 1..n)
function jsbit.f32(n: number): { number }
	return table.create(n, 0)
end
jsbit.zeros = jsbit.f32
function jsbit.log2(x: number): number
	return math.log(x, 2)
end
function jsbit.log10(x: number): number
	return math.log10(x)
end
function jsbit.cbrt(x: number): number
	return if x < 0 then -((-x) ^ (1 / 3)) else x ^ (1 / 3)
end

function jsbit.isFinite(x: any): boolean
	return type(x) == "number" and x == x and x ~= math.huge and x ~= -math.huge
end
function jsbit.isInteger(x: any): boolean
	return jsbit.isFinite(x) and math.floor(x) == x
end
function jsbit.isNaN(x: any): boolean
	return type(x) == "number" and x ~= x
end

-- Nombre → texte comme en JS : -0 → "0", entiers sans décimales, NaN / Infinity
function jsbit.str(x: any): string
	if type(x) ~= "number" then
		if x == nil then
			return "undefined"
		end
		return tostring(x)
	end
	if x ~= x then
		return "NaN"
	elseif x == math.huge then
		return "Infinity"
	elseif x == -math.huge then
		return "-Infinity"
	elseif x == 0 then
		return "0"
	elseif x == math.floor(x) and math.abs(x) < 1e21 then
		return string.format("%.0f", x)
	end
	return tostring(x)
end

-- Vérité JS : 0, -0, NaN et "" sont faux (en Luau seuls nil et false le sont)
function jsbit.truthy(x: any): boolean
	return x ~= nil and x ~= false and x ~= 0 and x ~= "" and x == x
end

-- Ordre des clés d'un objet JS : Lua ne garde pas l'ordre d'insertion. Les littéraux d'objet des
-- données (portée module) sont enregistrés avec leur ordre ; Object.keys et for…in passent par keys().
local ORDER = setmetatable({} :: { [any]: { any } }, { __mode = "k" })
function jsbit.obj<T>(t: T, keys: { any }): T
	ORDER[t] = keys
	return t
end
local function keyLess(a: any, b: any): boolean
	local na, nb = type(a) == "number", type(b) == "number"
	if na ~= nb then
		return na
	end
	return a < b
end
function jsbit.keys(t: { [any]: any }): { any }
	local out, seen = {}, {}
	local ord = ORDER[t]
	if ord then
		for _, k in ord do
			if t[k] ~= nil then
				table.insert(out, k)
				seen[k] = true
			end
		end
	end
	local rest = {}
	for k in t do
		if not seen[k] then
			table.insert(rest, k)
		end
	end
	table.sort(rest, keyLess)
	for _, k in rest do
		table.insert(out, k)
	end
	return out
end

return jsbit

--!nocheck
--!nolint
--!native
-- Généré par roblox/tools/js2luau.mjs depuis src/util.js : ne pas modifier à la main.
local __bit = require("./jsbit")
local ____lualib = require("./lualib_bundle")
local __TS__Class = ____lualib.__TS__Class
local __TS__Iterator = ____lualib.__TS__Iterator
local __TS__StringPadStart = ____lualib.__TS__StringPadStart
local __TS__ArraySlice = ____lualib.__TS__ArraySlice
local __TS__ParseInt = ____lualib.__TS__ParseInt
local __TS__StringReplace = ____lualib.__TS__StringReplace
local ____exports = {}
function ____exports.mulberry32(a)
    return function()
        a = __bit.bor(a, 0)
        a = __bit.bor(a + 1831565813, 0)
        local t = __bit.imul(
            __bit.bxor(
                a,
                __bit.ushr(a, 15)
            ),
            __bit.bor(1, a)
        )
        t = __bit.bxor(
            t + __bit.imul(
                __bit.bxor(
                    t,
                    __bit.ushr(t, 7)
                ),
                __bit.bor(61, t)
            ),
            t
        )
        return __bit.ushr(
            __bit.bxor(
                t,
                __bit.ushr(t, 14)
            ),
            0
        ) / 4294967296
    end
end
____exports.RNG = __TS__Class()
local RNG = ____exports.RNG
RNG.name = "RNG"
function RNG.prototype.____constructor(self, seed)
    self.f = ____exports.mulberry32(__bit.ushr(seed, 0))
end
function RNG.prototype.next(self)
    return self.f()
end
function RNG.prototype.range(self, a, b)
    return a + (b - a) * self.f()
end
function RNG.prototype.int(self, a, b)
    return a + math.floor(self.f() * (b - a + 1))
end
function RNG.prototype.pick(self, arr)
    return arr[math.floor(self.f() * #arr) + 1]
end
function RNG.prototype.chance(self, p)
    return self.f() < p
end
function RNG.prototype.weighted(self, obj)
    local tot = 0
    for ____, k in ipairs(__bit.keys(obj)) do
        tot = tot + obj[k]
    end
    local r = self.f() * tot
    for ____, k in ipairs(__bit.keys(obj)) do
        r = r - obj[k]
        if r <= 0 then
            return k
        end
    end
    return __bit.keys(obj)[1]
end
function RNG.prototype.weightedIndex(self, arr)
    local tot = 0
    for ____, v in __TS__Iterator(arr) do
        tot = tot + v
    end
    local r = self.f() * tot
    do
        local i = 0
        while i < #arr do
            r = r - arr[i + 1]
            if r <= 0 then
                return i
            end
            i = i + 1
        end
    end
    return #arr - 1
end
function RNG.prototype.shuffle(self, a)
    do
        local i = #a - 1
        while i > 0 do
            local j = math.floor(self.f() * (i + 1))
            local ____temp_0 = {a[j + 1], a[i + 1]}
            a[i + 1] = ____temp_0[1]
            a[j + 1] = ____temp_0[2]
            i = i - 1
        end
    end
    return a
end
function ____exports.makeNoise(seed)
    local rng = ____exports.mulberry32(seed)
    local perm = {}
    do
        local i = 0
        while i < 256 do
            perm[#perm + 1] = i
            i = i + 1
        end
    end
    do
        local i = 255
        while i > 0 do
            local j = math.floor(rng() * (i + 1))
            local ____temp_1 = {perm[j + 1], perm[i + 1]}
            perm[i + 1] = ____temp_1[1]
            perm[j + 1] = ____temp_1[2]
            i = i - 1
        end
    end
    local p = __bit.zeros(512)
    do
        local i = 0
        while i < 512 do
            p[i + 1] = perm[__bit.band(i, 255) + 1]
            i = i + 1
        end
    end
    local val = __bit.f32(256)
    do
        local i = 0
        while i < 256 do
            val[i + 1] = __bit.fround(rng() * 2 - 1)
            i = i + 1
        end
    end
    local function n2(x, z)
        local xi = math.floor(x)
        local zi = math.floor(z)
        local xf = x - xi
        local zf = z - zi
        local X = __bit.band(xi, 255)
        local Z = __bit.band(zi, 255)
        local a = val[p[p[X + 1] + Z + 1] + 1]
        local b = val[p[p[X + 1 + 1] + Z + 1] + 1]
        local c = val[p[p[X + 1] + Z + 1 + 1] + 1]
        local d = val[p[p[X + 1 + 1] + Z + 1 + 1] + 1]
        local u = xf * xf * (3 - 2 * xf)
        local v = zf * zf * (3 - 2 * zf)
        return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
    end
    local function fbm(x, z, oct)
        if oct == nil then
            oct = 4
        end
        local s = 0
        local a = 1
        local f = 1
        local n = 0
        do
            local i = 0
            while i < oct do
                s = s + n2(x * f + i * 17.3, z * f - i * 9.1) * a
                n = n + a
                a = a * 0.5
                f = f * 2.03
                i = i + 1
            end
        end
        return s / n
    end
    return {n2 = n2, fbm = fbm}
end
____exports.clamp = function(v, a, b) return (if v < a then a else (if v > b then b else v)) end
____exports.lerp = function(a, b, t) return a + (b - a) * t end
____exports.smooth = function(t) return t * t * (3 - 2 * t) end
function ____exports.angDiff(a, b)
    local d = b - a
    while d > math.pi do
        d = d - math.pi * 2
    end
    while d < -math.pi do
        d = d + math.pi * 2
    end
    return d
end
function ____exports.fmtTime(s)
    s = math.max(
        0,
        math.ceil(s)
    )
    local m = math.floor(s / 60)
    return (__bit.str(m) .. ":") .. __TS__StringPadStart(
        __bit.str(s % 60),
        2,
        "0"
    )
end
function ____exports.hexToRgb(hex)
    local n = __TS__ParseInt(
        __TS__ArraySlice(hex, 1),
        16
    )
    return {
        __bit.band(
            __bit.shr(n, 16),
            255
        ) / 255,
        __bit.band(
            __bit.shr(n, 8),
            255
        ) / 255,
        __bit.band(n, 255) / 255
    }
end
function ____exports.r2(v)
    return math.floor(v * 100 + 0.5) / 100
end
function ____exports.esc(s)
    return __TS__StringReplace(
        __bit.str(s),
        "",
        function(____, c) return ({
            ["&"] = "&amp;",
            ["<"] = "&lt;",
            [">"] = "&gt;",
            ["\""] = "&quot;",
            ["'"] = "&#39;"
        })[c] end
    )
end
function ____exports.rayAABB(ox, oy, oz, dx, dy, dz, minX, minY, minZ, maxX, maxY, maxZ)
    local tmin = -math.huge
    local tmax = math.huge
    if math.abs(dx) < 1e-9 then
        if ox < minX or ox > maxX then
            return math.huge
        end
    else
        local t1 = (minX - ox) / dx
        local t2 = (maxX - ox) / dx
        if t1 > t2 then
            local t = t1
            t1 = t2
            t2 = t
        end
        if t1 > tmin then
            tmin = t1
        end
        if t2 < tmax then
            tmax = t2
        end
    end
    if math.abs(dy) < 1e-9 then
        if oy < minY or oy > maxY then
            return math.huge
        end
    else
        local t1 = (minY - oy) / dy
        local t2 = (maxY - oy) / dy
        if t1 > t2 then
            local t = t1
            t1 = t2
            t2 = t
        end
        if t1 > tmin then
            tmin = t1
        end
        if t2 < tmax then
            tmax = t2
        end
    end
    if math.abs(dz) < 1e-9 then
        if oz < minZ or oz > maxZ then
            return math.huge
        end
    else
        local t1 = (minZ - oz) / dz
        local t2 = (maxZ - oz) / dz
        if t1 > t2 then
            local t = t1
            t1 = t2
            t2 = t
        end
        if t1 > tmin then
            tmin = t1
        end
        if t2 < tmax then
            tmax = t2
        end
    end
    if tmax < tmin or tmax < 0 then
        return math.huge
    end
    return (if tmin >= 0 then tmin else math.huge)
end
function ____exports.raySphere(ox, oy, oz, dx, dy, dz, cx, cy, cz, r)
    local lx = cx - ox
    local ly = cy - oy
    local lz = cz - oz
    local tc = lx * dx + ly * dy + lz * dz
    if tc < 0 then
        return math.huge
    end
    local d2 = lx * lx + ly * ly + lz * lz - tc * tc
    if d2 > r * r then
        return math.huge
    end
    return tc - math.sqrt(r * r - d2)
end
return ____exports

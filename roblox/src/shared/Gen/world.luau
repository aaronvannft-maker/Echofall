--!nocheck
--!nolint
--!native
-- Généré par roblox/tools/js2luau.mjs depuis src/world.js : ne pas modifier à la main.
local __bit = require("./jsbit")
local ____lualib = require("./lualib_bundle")
local __TS__Class = ____lualib.__TS__Class
local Map = ____lualib.Map
local __TS__New = ____lualib.__TS__New
local __TS__ArraySlice = ____lualib.__TS__ArraySlice
local __TS__ArrayMap = ____lualib.__TS__ArrayMap
local __TS__ArrayFilter = ____lualib.__TS__ArrayFilter
local __TS__Iterator = ____lualib.__TS__Iterator
local __TS__ArrayEvery = ____lualib.__TS__ArrayEvery
local __TS__ArraySetLength = ____lualib.__TS__ArraySetLength
local __TS__ArrayIndexOf = ____lualib.__TS__ArrayIndexOf
local __TS__ArraySplice = ____lualib.__TS__ArraySplice
local __TS__ObjectAssign = ____lualib.__TS__ObjectAssign
local __TS__ArrayIncludes = ____lualib.__TS__ArrayIncludes
local __TS__ArrayFind = ____lualib.__TS__ArrayFind
local __TS__Number = ____lualib.__TS__Number
local Set = ____lualib.Set
local __TS__ArraySome = ____lualib.__TS__ArraySome
local __TS__ArraySort = ____lualib.__TS__ArraySort
local ____exports = {}
local ____config_2Ejs = require("./config")
local HEX_R = ____config_2Ejs.HEX_R
local GRID_RADIUS = ____config_2Ejs.GRID_RADIUS
local BIOMES = ____config_2Ejs.BIOMES
local MAPS = ____config_2Ejs.MAPS
local MAP_NAMES = ____config_2Ejs.MAP_NAMES
local SHIP = ____config_2Ejs.SHIP
local COLLAPSE_PLAN = ____config_2Ejs.COLLAPSE_PLAN
local VOID_START = ____config_2Ejs.VOID_START
local ____util_2Ejs = require("./util")
local RNG = ____util_2Ejs.RNG
local makeNoise = ____util_2Ejs.makeNoise
local rayAABB = ____util_2Ejs.rayAABB
____exports.TIDE_H = 1
____exports.TIDE_R = 0.28
____exports.PIECES = __bit.obj(
    {
        wall = __bit.obj({
            name = "Mur",
            ico = "▮",
            w = 4,
            h = 3,
            d = 0.4
        }, {
            "name",
            "ico",
            "w",
            "h",
            "d"
        }),
        floor = __bit.obj({
            name = "Plateforme",
            ico = "▬",
            w = 4,
            h = 0.3,
            d = 4
        }, {
            "name",
            "ico",
            "w",
            "h",
            "d"
        }),
        ramp = __bit.obj({
            name = "Rampe",
            ico = "◢",
            w = 4,
            h = 3,
            d = 6
        }, {
            "name",
            "ico",
            "w",
            "h",
            "d"
        }),
        boost = __bit.obj({
            name = "Tremplin turbo",
            ico = "»",
            w = 3.4,
            h = 0.1,
            d = 6.5
        }, {
            "name",
            "ico",
            "w",
            "h",
            "d"
        }),
        gate = __bit.obj({
            name = "Porte de course",
            ico = "⛩",
            w = 7,
            h = 4.6,
            d = 0.6
        }, {
            "name",
            "ico",
            "w",
            "h",
            "d"
        })
    },
    {
        "wall",
        "floor",
        "ramp",
        "boost",
        "gate"
    }
)
____exports.PIECE_KEYS = __bit.keys(____exports.PIECES)
____exports.PIECE_MAX = 400
function ____exports.rampTop(c, x, z, m)
    if m == nil then
        m = 0
    end
    local dx = x - c.x
    local dz = z - c.z
    local u = dx * c.fx + dz * c.fz
    local v = dx * c.fz - dz * c.fx
    if math.abs(v) > c.hw + m or math.abs(u) > c.hl + m then
        return nil
    end
    local t = math.max(
        0,
        math.min(1, (u + c.hl) / (2 * c.hl))
    )
    return c.minY + (c.maxY - c.minY) * t
end
local function rayRamp(c, o, ox, oy, oz, dx, dy, dz, max)
    local t0 = rayAABB(
        ox,
        oy,
        oz,
        dx,
        dy,
        dz,
        c.minX,
        c.minY + o,
        c.minZ,
        c.maxX,
        c.maxY + o,
        c.maxZ
    )
    if not (t0 < max) then
        return math.huge
    end
    do
        local s = t0
        while s < math.min(max, t0 + 9) do
            local tp = ____exports.rampTop(c, ox + dx * s, oz + dz * s, 0.02)
            if tp ~= nil and oy + dy * s - o <= tp + 0.02 then
                return s
            end
            s = s + 0.2
        end
    end
    return math.huge
end
function ____exports.otRadius(ot, t, O)
    if not __bit.truthy(ot) or t < ot then
        return math.huge
    end
    local k = math.min(1, (t - ot) / O.dur)
    return O.r0 + (O.r1 - O.r0) * (1 - (1 - k) * (1 - k))
end
local SQ3 = math.sqrt(3)
____exports.INR = HEX_R * SQ3 / 2
local CELL = 8
function ____exports.axialToWorld(q, r)
    return {x = HEX_R * SQ3 * (q + r / 2), z = HEX_R * 1.5 * r}
end
function ____exports.worldToAxial(x, z)
    local fq = (SQ3 / 3 * x - z / 3) / HEX_R
    local fr = 2 / 3 * z / HEX_R
    local rx = math.floor(fq + 0.5)
    local rz = math.floor(fr + 0.5)
    local ry = math.floor(-fq - fr + 0.5)
    local dx = math.abs(rx - fq)
    local dz = math.abs(rz - fr)
    local dy = math.abs(ry + fq + fr)
    if dx > dy and dx > dz then
        rx = -ry - rz
    elseif dy <= dz then
        rz = -rx - ry
    end
    return {q = rx, r = rz}
end
function ____exports.hexNorm(dx, dz)
    return math.max(
        math.abs(dx),
        math.abs(0.5 * dx + 0.8660254 * dz),
        math.abs(-0.5 * dx + 0.8660254 * dz)
    ) / ____exports.INR
end
function ____exports.hexCorners(cx, cz, R)
    if R == nil then
        R = HEX_R
    end
    local out = {}
    do
        local i = 0
        while i < 6 do
            local a = math.pi / 180 * (60 * i - 30)
            out[#out + 1] = {
                cx + R * math.cos(a),
                cz + R * math.sin(a)
            }
            i = i + 1
        end
    end
    return out
end
local WALLS = {
    "#f1e9f7",
    "#f6e2cf",
    "#dfeaf3",
    "#efd9e6",
    "#e4e0f0",
    "#f3ecd9"
}
local ROOFS = {
    "#ff7d8f",
    "#5cc8c0",
    "#7c6cdb",
    "#ffb35c",
    "#4f9ee8",
    "#e56fb5"
}
local HLM_WALLS = {
    "#e8e2d6",
    "#d9d4e4",
    "#efe0cc",
    "#cfd8e0",
    "#e6d0d8",
    "#f0e8c8"
}
local function hash01(x, z, k)
    local n = __bit.bxor(
        __bit.bxor(
            __bit.imul(
                __bit.bor(
                    math.floor(x * 8 + 0.5),
                    0
                ),
                668265261
            ),
            __bit.imul(
                __bit.bor(
                    math.floor(z * 8 + 0.5),
                    0
                ),
                374761393
            )
        ),
        __bit.imul(k + 1, 2654435769)
    )
    n = __bit.imul(
        __bit.bxor(
            n,
            __bit.ushr(n, 15)
        ),
        2246822507
    )
    n = __bit.imul(
        __bit.bxor(
            n,
            __bit.ushr(n, 13)
        ),
        3266489909
    )
    n = __bit.bxor(
        n,
        __bit.ushr(n, 16)
    )
    return __bit.ushr(n, 0) / 4294967296
end
____exports.World = __TS__Class()
local World = ____exports.World
World.name = "World"
function World.prototype.____constructor(self, seed, opts)
    if opts == nil then
        opts = {}
    end
    self.seed = __bit.ushr(seed, 0)
    self.arena = not not __bit.truthy(opts.arena)
    self.map = (if __bit.truthy(MAPS[opts.map]) then opts.map else "archipel")
    local ____MAPS_self_map_0 = MAPS[self.map]
    self.M = ____MAPS_self_map_0
    local M = ____MAPS_self_map_0
    self.noise = makeNoise(self.seed)
    self.hexes = {}
    self.hexMap = __TS__New(Map)
    local rng = __TS__New(
        RNG,
        __bit.bxor(self.seed, 5369127)
    )
    local GR = (if self.arena then 1 else GRID_RADIUS)
    local n = 3 * GR * (GR + 1) + 1
    local COUNTS = M.counts
    local pool = {}
    for ____, k in ipairs(__bit.keys(COUNTS)) do
        do
            local i = 0
            while i < COUNTS[k] do
                pool[#pool + 1] = k
                i = i + 1
            end
        end
    end
    local keys = __bit.keys(COUNTS)
    while #pool < n - 1 do
        pool[#pool + 1] = rng:pick(keys)
    end
    pool = __TS__ArraySlice(
        rng:shuffle(pool),
        0,
        n - 1
    )
    local names = rng:shuffle(__TS__ArraySlice(MAP_NAMES[self.map]))
    local i = 0
    local bi = 0
    do
        local q = -GR
        while q <= GR do
            do
                local r = math.max(-GR, -q - GR)
                while r <= math.min(GR, -q + GR) do
                    local ____exports_axialToWorld_result_1 = ____exports.axialToWorld(q, r)
                    local x = ____exports_axialToWorld_result_1.x
                    local z = ____exports_axialToWorld_result_1.z
                    local ring = (math.abs(q) + math.abs(r) + math.abs(-q - r)) / 2
                    local biome = (if self.arena then M.arena else (if ring == 0 then M.center else (function()
                        local ____pool_3 = pool
                        local ____bi_2 = bi
                        bi = ____bi_2 + 1
                        return ____pool_3[____bi_2 + 1]
                    end)()))
                    local h = {
                        i = i,
                        q = q,
                        r = r,
                        cx = x,
                        cz = z,
                        ring = ring,
                        biome = biome,
                        name = (if not self.arena and ring == 0 then M.centerName else names[i % #names + 1]),
                        offsetY = 0,
                        state = "stable",
                        warnAt = math.huge,
                        fallAt = math.huge
                    }
                    local ____self_hexes_4 = self.hexes
                    ____self_hexes_4[#____self_hexes_4 + 1] = h
                    self.hexMap:set(
                        (__bit.str(q) .. ",") .. __bit.str(r),
                        h
                    )
                    i = i + 1
                    r = r + 1
                end
            end
            q = q + 1
        end
    end
    local minX = 1000000000
    local maxX = -1000000000
    local minZ = 1000000000
    local maxZ = -1000000000
    for ____, h in ipairs(self.hexes) do
        minX = math.min(minX, h.cx)
        maxX = math.max(maxX, h.cx)
        minZ = math.min(minZ, h.cz)
        maxZ = math.max(maxZ, h.cz)
    end
    self.bounds = {minX = minX - HEX_R - 4, maxX = maxX + HEX_R + 4, minZ = minZ - HEX_R - 4, maxZ = maxZ + HEX_R + 4}
    for ____, h in ipairs(self.hexes) do
        h.baseL = self:baseH(h.cx, h.cz)
        h.snowY = h.baseL + (if h.biome == "pics" then 9 else 17)
    end
    self.fgrid = __TS__New(Map)
    self.ponds = {}
    self.sites = __TS__ArrayMap(
        self.hexes,
        function() return {} end
    )
    self.vehicleSpots = {}
    self.events = {}
    self.now = 0
    self.gravK = 1
    self.pieces = __TS__New(Map)
    self.pieceCols = __TS__New(Map)
    self:_genPonds()
    self.iceN = #__TS__ArrayFilter(
        self.ponds,
        function(____, p) return p.kind == 3 end
    )
    self.springN = #__TS__ArrayFilter(
        self.ponds,
        function(____, p) return p.kind == 4 end
    )
    self:_planSites()
    self:_buildHeights()
    self.colliders = {}
    self.grid = __TS__New(Map)
    self._stamp = 1
    self._q = {}
    self.boostPads = {}
    self.parts = __TS__ArrayMap(
        self.hexes,
        function() return {solid = {}, glow = {}} end
    )
    self.lootSpots = {}
    self.crates = {}
    self.updrafts = {}
    self.foot = __TS__ArrayMap(
        self.hexes,
        function() return {} end
    )
    for ____, h in ipairs(self.hexes) do
        self:_genHex(h)
    end
    self:_genUpdrafts()
end
function World.prototype.baseH(self, x, z)
    local n = self.noise
    return n.fbm(x * 0.0075, z * 0.0075, 4) * 17 + n.fbm(x * 0.035 + 50, z * 0.035 - 20, 2) * 2.2 + 4
end
function World.prototype._addFeat(self, f, x0, z0, x1, z1)
    local C = 24
    do
        local ix = math.floor(x0 / C)
        while ix <= math.floor(x1 / C) do
            do
                local iz = math.floor(z0 / C)
                while iz <= math.floor(z1 / C) do
                    local k = (ix + 512) * 1024 + (iz + 512)
                    local l = self.fgrid:get(k)
                    if not __bit.truthy(l) then
                        l = {}
                        self.fgrid:set(k, l)
                    end
                    l[#l + 1] = f
                    iz = iz + 1
                end
            end
            ix = ix + 1
        end
    end
end
function World.prototype.rawH(self, x, z)
    local h = self:baseH(x, z)
    local hx = self:hexAt(x, z)
    if __bit.truthy(hx) then
        local dx = x - hx.cx
        local dz = z - hx.cz
        local hn = ____exports.hexNorm(dx, dz)
        local t = math.min(
            1,
            math.max(0, (hn - 0.55) / 0.42)
        )
        local w = 1 - t * t * (3 - 2 * t)
        local b = hx.biome
        if b == "montagne" or b == "pics" then
            local m = self.noise.fbm(x * 0.017 + 31, z * 0.017 - 17, 4)
            local ridge = math.max(
                0,
                1 - math.abs(m) * 2.4
            )
            local d = math.min(
                1,
                __bit.hypot(dx, dz) / ____exports.INR
            )
            h = h + (ridge * ridge * 24 + 12 * (1 - d) * (1 - d)) * w * (if b == "pics" then 1.2 else 1)
        elseif b == "dunes" then
            local n = self.noise.fbm(x * 0.008 + 11, z * 0.008 - 7, 2)
            local u = (x * 0.8 + z * 0.55) * 0.04 + n * 3.2
            local f = u - math.floor(u)
            local pr = (if f < 0.72 then f / 0.72 else (1 - f) / 0.28)
            local sd = pr * pr * (3 - 2 * pr)
            h = h + (sd * 5.2 + n * 5 + 1.5) * w
        elseif b == "canyon" then
            local m = self.noise.fbm(x * 0.013 + 71, z * 0.013 + 23, 3)
            local v = math.max(0, m + 0.12) * 26
            local k = math.floor(v / 4.5)
            local f = v / 4.5 - k
            local tt = math.min(
                1,
                math.max(0, (f - 0.55) / 0.4)
            )
            h = h + (k + tt * tt * (3 - 2 * tt)) * 4.5 * w
        elseif b == "glacier" or b == "salines" or b == "kasbah" or b == "village" then
            local tf = math.min(
                1,
                math.max(0, (hn - 0.8) / 0.17)
            )
            local wf = 1 - tf * tf * (3 - 2 * tf)
            local k = (if b == "village" then 0.75 else (if b == "glacier" then 0.9 else 1))
            h = h + (hx.baseL - h) * wf * k
        elseif b == "volcan" then
            local d = __bit.hypot(dx, dz) / ____exports.INR
            local cone = 36 * math.max(0, 1 - d / 0.8) ^ 1.5
            local ct = math.min(
                1,
                math.max(0, (0.18 - d) / 0.09)
            )
            local crater = ct * ct * (3 - 2 * ct) * 12
            h = h + (cone - crater) * w
        elseif b == "ville" then
            local tf = math.min(
                1,
                math.max(0, (hn - 0.8) / 0.17)
            )
            local wf = 1 - tf * tf * (3 - 2 * tf)
            h = h + (hx.baseL - h) * wf
        end
    end
    local l = self.fgrid:get((math.floor(x / 24) + 512) * 1024 + (math.floor(z / 24) + 512))
    if __bit.truthy(l) then
        do
            local i = 0
            while i < #l do
                local f = l[i + 1]
                if f.k == "pond" then
                    local dx = x - f.x
                    local dz = z - f.z
                    local d2 = dx * dx + dz * dz
                    local bf = (if __bit.truthy(f.big) then 1.3 else 1.9)
                    local R = f.r * bf
                    if d2 > R * R then
                        i = i + 1
                        continue
                    end
                    local d = math.sqrt(d2) / f.r
                    local bank = f.L - 0.15
                    local bottom = (if d < 1 then bank - f.depth * (1 - d * d) else bank)
                    if __bit.truthy(f.islets) then
                        for ____, it in __TS__Iterator(f.islets) do
                            local di = __bit.hypot(x - it.x, z - it.z) / it.r
                            if di < 1 then
                                local ti = 1 - di
                                bottom = bottom + (f.L + 0.75 - bottom) * math.min(1, ti * ti * (3 - 2 * ti) * 1.6)
                            end
                        end
                    end
                    local k = 1
                    if d > 1 then
                        local tt = (bf - d) / (bf - 1)
                        k = tt * tt * (3 - 2 * tt)
                    end
                    h = h * (1 - k) + bottom * k
                elseif f.k == "pad" then
                    local ddx = math.max(f.x0 - x, 0, x - f.x1)
                    local ddz = math.max(f.z0 - z, 0, z - f.z1)
                    local d = __bit.hypot(ddx, ddz)
                    if d >= f.blend then
                        i = i + 1
                        continue
                    end
                    local tt = d / f.blend
                    local k = 1 - tt * tt * (3 - 2 * tt)
                    h = h + (f.L - h) * k
                end
                i = i + 1
            end
        end
    end
    return h
end
function World.prototype._genPonds(self)
    local rng = __TS__New(
        RNG,
        __bit.ushr(
            __bit.bxor(self.seed, 632805),
            0
        )
    )
    local PR = {
        verdance = 0.9,
        cristaux = 0.75,
        ruines = 0.45,
        cite = 0.4,
        jungle = 0.85,
        montagne = 0.5,
        braise = 0,
        ville = 0,
        lagon = 1,
        volcan = 1,
        toundra = 0.55,
        sapins = 0.35,
        pics = 0.25,
        glacier = 1,
        village = 0.3,
        sources = 1,
        dunes = 0,
        canyon = 0.35,
        oasis = 1,
        kasbah = 0,
        salines = 0.45
    }
    local function add(p)
        p.k = "pond"
        p.y = p.L - 0.45
        local ____self_ponds_5 = self.ponds
        ____self_ponds_5[#____self_ponds_5 + 1] = p
        self:_addFeat(
            p,
            p.x - p.r * 1.9,
            p.z - p.r * 1.9,
            p.x + p.r * 1.9,
            p.z + p.r * 1.9
        )
        return p
    end
    for ____, h in ipairs(self.hexes) do
        local roll = rng:next()
        local a = rng:range(0, math.pi * 2)
        local dd = rng:range(0.18, 0.5)
        local r = rng:range(6.5, 10.5)
        local depth = rng:range(1.8, 2.6)
        if h.ring == 0 and not self.arena then
            continue
        end
        if roll > (PR[h.biome] or 0) then
            continue
        end
        if h.biome == "lagon" then
            local x = h.cx + math.cos(a) * ____exports.INR * 0.06
            local z = h.cz + math.sin(a) * ____exports.INR * 0.06
            local R = ____exports.INR * 0.72
            local islets = {}
            do
                local k = rng:int(2, 3)
                while k > 0 do
                    local b = rng:range(0, 6.28)
                    local dr = rng:range(0.25, 0.6) * R
                    islets[#islets + 1] = {
                        x = x + math.cos(b) * dr,
                        z = z + math.sin(b) * dr,
                        r = rng:range(4.5, 7.5)
                    }
                    k = k - 1
                end
            end
            add({
                x = x,
                z = z,
                r = R,
                L = self:rawH(x, z),
                depth = 3.4,
                hex = h.i,
                kind = 0,
                big = true,
                islets = islets
            })
        elseif h.biome == "volcan" then
            add({
                x = h.cx,
                z = h.cz,
                r = ____exports.INR * 0.12,
                L = self:rawH(h.cx, h.cz),
                depth = 1.4,
                hex = h.i,
                kind = 2
            })
        elseif h.biome == "oasis" then
            local x = h.cx + math.cos(a) * ____exports.INR * 0.05
            local z = h.cz + math.sin(a) * ____exports.INR * 0.05
            local R = ____exports.INR * 0.4
            local islets = {}
            do
                local k = rng:int(1, 2)
                while k > 0 do
                    local b = rng:range(0, 6.28)
                    local dr = rng:range(0.3, 0.55) * R
                    islets[#islets + 1] = {
                        x = x + math.cos(b) * dr,
                        z = z + math.sin(b) * dr,
                        r = rng:range(3.5, 5)
                    }
                    k = k - 1
                end
            end
            add({
                x = x,
                z = z,
                r = R,
                L = self:rawH(x, z),
                depth = 2.8,
                hex = h.i,
                kind = 0,
                big = true,
                islets = islets
            })
        elseif h.biome == "glacier" then
            local x = h.cx + math.cos(a) * ____exports.INR * 0.08
            local z = h.cz + math.sin(a) * ____exports.INR * 0.08
            add({
                x = x,
                z = z,
                r = ____exports.INR * 0.5,
                L = self:rawH(x, z),
                depth = 0.02,
                hex = h.i,
                kind = 3,
                big = true
            })
        elseif h.biome == "sources" then
            do
                local k = 0
                while k < 3 do
                    local b = a + k * 2.1 + rng:range(-0.35, 0.35)
                    local d2 = rng:range(0.25, 0.55)
                    local x = h.cx + math.cos(b) * d2 * ____exports.INR
                    local z = h.cz + math.sin(b) * d2 * ____exports.INR
                    add({
                        x = x,
                        z = z,
                        r = rng:range(4.5, 6.5),
                        L = self:rawH(x, z),
                        depth = 1.3,
                        hex = h.i,
                        kind = 4
                    })
                    k = k + 1
                end
            end
        elseif __bit.truthy(BIOMES[h.biome].snowy) then
            local x = h.cx + math.cos(a) * dd * ____exports.INR
            local z = h.cz + math.sin(a) * dd * ____exports.INR
            add({
                x = x,
                z = z,
                r = r * 1.15,
                L = self:rawH(x, z),
                depth = 0.02,
                hex = h.i,
                kind = 3
            })
        else
            local x = h.cx + math.cos(a) * dd * ____exports.INR
            local z = h.cz + math.sin(a) * dd * ____exports.INR
            add({
                x = x,
                z = z,
                r = r,
                L = self:rawH(x, z),
                depth = depth,
                hex = h.i,
                kind = (if h.biome == "cristaux" then 1 else 0)
            })
        end
    end
end
function World.prototype._planSites(self)
    for ____, h in ipairs(self.hexes) do
        local B = BIOMES[h.biome]
        local rng = __TS__New(
            RNG,
            __bit.ushr(self.seed * 17 + h.i * 104729 + 5, 0)
        )
        local list = self.sites[h.i + 1]
        local occ = {}
        if h.ring == 0 and not self.arena then
            occ[#occ + 1] = {x = h.cx, z = h.cz, r = 10}
        end
        for ____, p in ipairs(self.ponds) do
            if p.hex == h.i then
                occ[#occ + 1] = {x = p.x, z = p.z, r = p.r * 1.3}
            end
        end
        local function free(x, z, r)
            return __TS__ArrayEvery(
                occ,
                function(____, o) return (o.x - x) ^ 2 + (o.z - z) ^ 2 >= (o.r + r) ^ 2 end
            )
        end
        local function pad(st)
            local m = 2.4
            local f = {
                k = "pad",
                x0 = st.x - st.w / 2 - m,
                z0 = st.z - st.d / 2 - m,
                x1 = st.x + st.w / 2 + m,
                z1 = st.z + st.d / 2 + m,
                L = self:rawH(st.x, st.z),
                blend = 7
            }
            for ____, o in __TS__Iterator(self.pads or ({})) do
                if f.x0 - 7.5 < o.x1 and f.x1 + 7.5 > o.x0 and f.z0 - 7.5 < o.z1 and f.z1 + 7.5 > o.z0 then
                    f.L = o.L
                    break
                end
            end
            local ____temp_6 = self.pads or ({})
            self.pads = ____temp_6
            ____temp_6[#____temp_6 + 1] = f
            local L = f.L
            st.L = L
            list[#list + 1] = st
            self:_addFeat(
                f,
                f.x0 - 7,
                f.z0 - 7,
                f.x1 + 7,
                f.z1 + 7
            )
        end
        if h.biome == "ville" then
            local gx = {-28, 0, 28}
            local gz = {-25, 0, 25}
            for ____, ox in ipairs(gx) do
                for ____, oz in ipairs(gz) do
                    local x = h.cx + ox
                    local z = h.cz + oz
                    if ____exports.hexNorm(ox, oz) > 0.78 then
                        continue
                    end
                    local roll = rng:next()
                    if ox == 0 and oz == 0 then
                        h.plaza = {x = x, z = z}
                        continue
                    end
                    if roll < 0.18 then
                        local ____temp_7 = h.parks or ({})
                        h.parks = ____temp_7
                        ____temp_7[#____temp_7 + 1] = {x = x, z = z}
                        continue
                    end
                    if roll < 0.3 then
                        local ____temp_8 = h.lots or ({})
                        h.lots = ____temp_8
                        ____temp_8[#____temp_8 + 1] = {x = x, z = z}
                        continue
                    end
                    local w = rng:pick({12, 14})
                    local d = rng:pick({16, 18})
                    local rot = rng:chance(0.5)
                    pad({
                        x = x,
                        z = z,
                        w = (if rot then d else w),
                        d = (if rot then w else d),
                        floors = rng:int(3, 4),
                        ruin = false,
                        style = "hlm"
                    })
                    occ[#occ + 1] = {x = x, z = z, r = 11}
                end
            end
            continue
        end
        local nb = rng:int(B.buildings[1], B.buildings[2])
        do
            local k = 0
            while k < nb do
                local ruin = rng:chance(B.ruin)
                local floors = (if ruin then 1 else (if __bit.truthy(B.tall) and rng:chance(0.6) then rng:int(2, 3) else (if rng:chance(0.35) then 2 else 1)))
                local w = (if floors > 1 then rng:int(10, 13) else rng:int(7, 12))
                local d = (if floors > 1 then rng:int(10, 13) else rng:int(7, 12))
                local r = __bit.hypot(w, d) / 2 + 3
                do
                    local t = 0
                    while t < 40 do
                        local x = math.floor(h.cx + rng:range(-HEX_R, HEX_R) + 0.5)
                        local z = math.floor(h.cz + rng:range(-HEX_R, HEX_R) + 0.5)
                        if ____exports.hexNorm(x - h.cx, z - h.cz) > 0.78 - r / ____exports.INR or not free(x, z, r) then
                            t = t + 1
                            continue
                        end
                        occ[#occ + 1] = {x = x, z = z, r = r}
                        pad({
                            x = x,
                            z = z,
                            w = w,
                            d = d,
                            floors = floors,
                            ruin = ruin,
                            style = B.style or ""
                        })
                        break
                    end
                end
                k = k + 1
            end
        end
    end
end
function World.prototype.waterDepth(self, x, z, y)
    for ____, p in ipairs(self.ponds) do
        if p.kind == 2 or p.kind == 3 then
            continue
        end
        local dx = x - p.x
        local dz = z - p.z
        local tk = (if __bit.truthy(p.big) then self:tideK(p) else 0)
        local R = p.r * (1 + ____exports.TIDE_R * tk)
        if dx * dx + dz * dz > R * R then
            continue
        end
        local hx = self.hexes[p.hex + 1]
        if hx.state == "gone" then
            return 0
        end
        local wy = p.y + hx.offsetY + ____exports.TIDE_H * tk
        return (if y < wy then wy - y else 0)
    end
    return 0
end
function World.prototype.lavaAt(self, x, z, y)
    for ____, p in ipairs(self.ponds) do
        if p.kind ~= 2 then
            continue
        end
        local dx = x - p.x
        local dz = z - p.z
        if dx * dx + dz * dz > p.r * p.r then
            continue
        end
        local hx = self.hexes[p.hex + 1]
        return hx.state ~= "gone" and y < p.y + hx.offsetY + 0.3
    end
    return false
end
function World.prototype.slick(self, x, z)
    if not __bit.truthy(self.iceN) then
        return false
    end
    for ____, p in ipairs(self.ponds) do
        if p.kind ~= 3 then
            continue
        end
        local dx = x - p.x
        local dz = z - p.z
        if dx * dx + dz * dz < p.r * p.r then
            return self.hexes[p.hex + 1].state ~= "gone"
        end
    end
    return false
end
function World.prototype.springAt(self, x, z, y)
    if not __bit.truthy(self.springN) then
        return false
    end
    for ____, p in ipairs(self.ponds) do
        if p.kind ~= 4 then
            continue
        end
        local dx = x - p.x
        local dz = z - p.z
        if dx * dx + dz * dz > p.r * p.r then
            continue
        end
        local hx = self.hexes[p.hex + 1]
        return hx.state ~= "gone" and y < p.y + hx.offsetY + 1.5
    end
    return false
end
function World.prototype.normalAt(self, x, z)
    local e = 0.8
    local gx = (self:terrainH(x + e, z) - self:terrainH(x - e, z)) / (2 * e)
    local gz = (self:terrainH(x, z + e) - self:terrainH(x, z - e)) / (2 * e)
    local l = __bit.hypot(gx, 1, gz)
    return {x = -gx / l, y = 1 / l, z = -gz / l}
end
function World.prototype.hiH(self, x, z, r)
    local m = self:terrainH(x, z)
    do
        local k = 0
        while k < 8 do
            local a = k * math.pi / 4
            m = math.max(
                m,
                self:terrainH(
                    x + math.cos(a) * r,
                    z + math.sin(a) * r
                )
            )
            k = k + 1
        end
    end
    return m
end
function World.prototype.lowH(self, x, z, r)
    local m = self:terrainH(x, z)
    do
        local k = 0
        while k < 6 do
            local a = k * math.pi / 3
            m = math.min(
                m,
                self:terrainH(
                    x + math.cos(a) * r,
                    z + math.sin(a) * r
                )
            )
            k = k + 1
        end
    end
    return m
end
function World.prototype._buildHeights(self)
    local b = self.bounds
    self.hw = math.ceil(b.maxX - b.minX) + 2
    self.hd = math.ceil(b.maxZ - b.minZ) + 2
    self.H = __bit.f32(self.hw * self.hd)
    local mx = -1000000000
    do
        local j = 0
        while j < self.hd do
            do
                local i = 0
                while i < self.hw do
                    local v = self:rawH(b.minX + i, b.minZ + j)
                    self.H[j * self.hw + i + 1] = __bit.fround(v)
                    if v > mx then
                        mx = v
                    end
                    i = i + 1
                end
            end
            j = j + 1
        end
    end
    self.maxTerrain = mx
end
function World.prototype.terrainH(self, x, z)
    local fx = x - self.bounds.minX
    local fz = z - self.bounds.minZ
    local i = math.floor(fx)
    local j = math.floor(fz)
    if i < 0 then
        i = 0
    elseif i > self.hw - 2 then
        i = self.hw - 2
    end
    if j < 0 then
        j = 0
    elseif j > self.hd - 2 then
        j = self.hd - 2
    end
    local u = fx - i
    local v = fz - j
    u = (if u < 0 then 0 else (if u > 1 then 1 else u))
    v = (if v < 0 then 0 else (if v > 1 then 1 else v))
    local W = self.hw
    local H = self.H
    local k = j * W + i
    local a = H[k + 1]
    local b = H[k + 1 + 1]
    local c = H[k + W + 1]
    local d = H[k + W + 1 + 1]
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
end
function World.prototype.hexAt(self, x, z)
    local a = ____exports.worldToAxial(x, z)
    return self.hexMap:get((__bit.str(a.q) .. ",") .. __bit.str(a.r)) or nil
end
function World.prototype.groundAt(self, x, z)
    local h = self:hexAt(x, z)
    if not __bit.truthy(h) or h.state == "gone" then
        return -math.huge
    end
    return self:terrainH(x, z) + h.offsetY
end
function World.prototype._addCol(self, c)
    local ____self_colliders_9 = self.colliders
    ____self_colliders_9[#____self_colliders_9 + 1] = c
    self:_cells(
        c,
        function(k)
            local l = self.grid:get(k)
            if not __bit.truthy(l) then
                l = {}
                self.grid:set(k, l)
            end
            l[#l + 1] = c
        end
    )
end
function World.prototype.query(self, x, z, rad)
    local ____self_10, ____stamp_11 = self, "_stamp"
    local ____self__stamp_12 = ____self_10[____stamp_11] + 1
    ____self_10[____stamp_11] = ____self__stamp_12
    local st = ____self__stamp_12
    local out = self._q
    __TS__ArraySetLength(out, 0)
    do
        local ix = math.floor((x - rad) / CELL)
        while ix <= math.floor((x + rad) / CELL) do
            do
                local iz = math.floor((z - rad) / CELL)
                while iz <= math.floor((z + rad) / CELL) do
                    local l = self.grid:get((ix + 512) * 1024 + (iz + 512))
                    if not __bit.truthy(l) then
                        iz = iz + 1
                        continue
                    end
                    for ____, c in __TS__Iterator(l) do
                        if c._s == st then
                            continue
                        end
                        c._s = st
                        if self.hexes[c.hex + 1].state == "gone" then
                            continue
                        end
                        out[#out + 1] = c
                    end
                    iz = iz + 1
                end
            end
            ix = ix + 1
        end
    end
    return out
end
function World.prototype._cells(self, c, f)
    local minX = (if c.type == "box" or c.type == "ramp" then c.minX else c.x - c.r)
    local maxX = (if c.type == "box" or c.type == "ramp" then c.maxX else c.x + c.r)
    local minZ = (if c.type == "box" or c.type == "ramp" then c.minZ else c.z - c.r)
    local maxZ = (if c.type == "box" or c.type == "ramp" then c.maxZ else c.z + c.r)
    do
        local ix = math.floor(minX / CELL)
        while ix <= math.floor(maxX / CELL) do
            do
                local iz = math.floor(minZ / CELL)
                while iz <= math.floor(maxZ / CELL) do
                    f((ix + 512) * 1024 + (iz + 512))
                    iz = iz + 1
                end
            end
            ix = ix + 1
        end
    end
end
function World.prototype._removeCol(self, c)
    local i = __TS__ArrayIndexOf(self.colliders, c)
    if i >= 0 then
        __TS__ArraySplice(self.colliders, i, 1)
    end
    self:_cells(
        c,
        function(k)
            local l = self.grid:get(k)
            if __bit.truthy(l) then
                local j = __TS__ArrayIndexOf(l, c)
                if j >= 0 then
                    __TS__ArraySplice(l, j, 1)
                end
            end
        end
    )
end
function World.prototype.pieceBox(self, p)
    local P = ____exports.PIECES[p.k]
    local odd = __bit.band(p.r, 1) == 1
    local W = (if odd then P.d else P.w)
    local D = (if odd then P.w else P.d)
    return {
        minX = p.x - W / 2,
        maxX = p.x + W / 2,
        minZ = p.z - D / 2,
        maxZ = p.z + D / 2,
        minY = p.y,
        maxY = p.y + P.h
    }
end
function World.prototype.addPiece(self, p)
    if not __bit.truthy(____exports.PIECES[p.k]) or self.pieces:has(p.id) then
        return false
    end
    local hx = self:hexAt(p.x, p.z)
    if not __bit.truthy(hx) then
        return false
    end
    local P = ____exports.PIECES[p.k]
    local b = self:pieceBox(p)
    local cols = {}
    local yaw = __bit.band(p.r, 3) * math.pi / 2
    local fx = -math.sin(yaw)
    local fz = -math.cos(yaw)
    if p.k == "wall" or p.k == "floor" then
        cols[#cols + 1] = __TS__ObjectAssign({type = "box"}, b, {hex = hx.i})
    elseif p.k == "ramp" then
        cols[#cols + 1] = __TS__ObjectAssign({type = "ramp"}, b, {
            x = p.x,
            z = p.z,
            fx = fx,
            fz = fz,
            hl = P.d / 2,
            hw = P.w / 2,
            hex = hx.i
        })
    elseif p.k == "gate" then
        for ____, s in ipairs({-1, 1}) do
            cols[#cols + 1] = {
                type = "cyl",
                x = p.x - fz * s * (P.w / 2 - 0.3),
                z = p.z + fx * s * (P.w / 2 - 0.3),
                r = 0.35,
                minY = p.y - 0.5,
                maxY = p.y + P.h,
                hex = hx.i
            }
        end
    elseif p.k == "boost" then
        local ____self_boostPads_13 = self.boostPads
        ____self_boostPads_13[#____self_boostPads_13 + 1] = {
            x = p.x,
            z = p.z,
            y = p.y,
            ry = yaw,
            hex = hx.i,
            piece = p.id
        }
    end
    for ____, c in ipairs(cols) do
        self:_addCol(c)
    end
    self.pieces:set(
        p.id,
        __TS__ObjectAssign({}, p, {hex = hx.i})
    )
    self.pieceCols:set(p.id, cols)
    return true
end
function World.prototype.removePiece(self, id)
    local p = self.pieces:get(id)
    if not __bit.truthy(p) then
        return nil
    end
    for ____, c in __TS__Iterator(self.pieceCols:get(id) or ({})) do
        self:_removeCol(c)
    end
    if p.k == "boost" then
        self.boostPads = __TS__ArrayFilter(
            self.boostPads,
            function(____, b) return b.piece ~= id end
        )
    end
    self.pieces:delete(id)
    self.pieceCols:delete(id)
    return p
end
function World.prototype.raycast(self, ox, oy, oz, dx, dy, dz, max, colOnly)
    if colOnly == nil then
        colOnly = false
    end
    local best = max
    local ____self_14, ____stamp_15 = self, "_stamp"
    local ____self__stamp_16 = ____self_14[____stamp_15] + 1
    ____self_14[____stamp_15] = ____self__stamp_16
    local st = ____self__stamp_16
    do
        local s = 0
        while s <= best + CELL do
            local px = ox + dx * s
            local pz = oz + dz * s
            local cx = math.floor(px / CELL)
            local cz = math.floor(pz / CELL)
            do
                local ix = cx - 1
                while ix <= cx + 1 do
                    do
                        local iz = cz - 1
                        while iz <= cz + 1 do
                            local l = self.grid:get((ix + 512) * 1024 + (iz + 512))
                            if not __bit.truthy(l) then
                                iz = iz + 1
                                continue
                            end
                            for ____, c in __TS__Iterator(l) do
                                if c._s == st then
                                    continue
                                end
                                c._s = st
                                local hx = self.hexes[c.hex + 1]
                                if hx.state == "gone" then
                                    continue
                                end
                                local o = hx.offsetY
                                local t
                                if c.type == "box" then
                                    t = rayAABB(
                                        ox,
                                        oy,
                                        oz,
                                        dx,
                                        dy,
                                        dz,
                                        c.minX,
                                        c.minY + o,
                                        c.minZ,
                                        c.maxX,
                                        c.maxY + o,
                                        c.maxZ
                                    )
                                elseif c.type == "ramp" then
                                    t = rayRamp(
                                        c,
                                        o,
                                        ox,
                                        oy,
                                        oz,
                                        dx,
                                        dy,
                                        dz,
                                        best
                                    )
                                else
                                    t = rayAABB(
                                        ox,
                                        oy,
                                        oz,
                                        dx,
                                        dy,
                                        dz,
                                        c.x - c.r,
                                        c.minY + o,
                                        c.z - c.r,
                                        c.x + c.r,
                                        c.maxY + o,
                                        c.z + c.r
                                    )
                                end
                                if t < best then
                                    best = t
                                end
                            end
                            iz = iz + 1
                        end
                    end
                    ix = ix + 1
                end
            end
            if s > best then
                break
            end
            s = s + CELL * 0.5
        end
    end
    if colOnly then
        return best
    end
    local step = (if best < 80 then 0.6 else 1.2)
    local prev = 0
    local top = self.maxTerrain + 2
    do
        local s = 0
        while s < best do
            local py = oy + dy * s
            if py > top and dy >= 0 then
                break
            end
            local px = ox + dx * s
            local pz = oz + dz * s
            if py < self:groundAt(px, pz) then
                local lo = prev
                local hi = s
                do
                    local k = 0
                    while k < 7 do
                        local m = (lo + hi) / 2
                        if oy + dy * m < self:groundAt(ox + dx * m, oz + dz * m) then
                            hi = m
                        else
                            lo = m
                        end
                        k = k + 1
                    end
                end
                best = hi
                break
            end
            prev = s
            s = s + step
        end
    end
    return best
end
function World.prototype.updraftAt(self, x, z, y)
    for ____, u in ipairs(self.updrafts) do
        local h = self.hexes[u.hex + 1]
        if h.state == "gone" then
            continue
        end
        local dx = x - u.x
        local dz = z - u.z
        if dx * dx + dz * dz < u.r * u.r and y < self:terrainH(u.x, u.z) + h.offsetY + u.h and y > self:terrainH(u.x, u.z) + h.offsetY - 3 then
            return u
        end
    end
    return nil
end
function World.prototype._box(self, h, x0, y0, z0, x1, y1, z1, color, opts)
    if not __bit.truthy(opts) or not __bit.truthy(opts.noVis) then
        local ____self_parts_index_solid_17 = self.parts[h.i + 1].solid
        ____self_parts_index_solid_17[#____self_parts_index_solid_17 + 1] = {
            t = "box",
            a = {
                x0,
                y0,
                z0,
                x1,
                y1,
                z1
            },
            c = color,
            m = opts and opts.m,
            o = opts and opts.o,
            bc = opts and opts.bc
        }
    end
    if not __bit.truthy(opts) or not __bit.truthy(opts.noCol) then
        self:_addCol({
            type = "box",
            minX = x0,
            minY = y0,
            minZ = z0,
            maxX = x1,
            maxY = y1,
            maxZ = z1,
            hex = h.i
        })
    end
end
function World.prototype._cyl(self, h, x, z, r, y0, y1)
    self:_addCol({
        type = "cyl",
        x = x,
        z = z,
        r = r,
        minY = y0,
        maxY = y1,
        hex = h.i
    })
end
function World.prototype._genHex(self, h)
    local B = BIOMES[h.biome]
    local rng = __TS__New(
        RNG,
        __bit.ushr(self.seed * 31 + h.i * 7919 + 13, 0)
    )
    local occ = {}
    local function free(x, z, r)
        for ____, o in ipairs(occ) do
            if (o.x - x) ^ 2 + (o.z - z) ^ 2 < (o.r + r) ^ 2 then
                return false
            end
        end
        return true
    end
    local function spot(r, maxN)
        if maxN == nil then
            maxN = 0.86
        end
        do
            local k = 0
            while k < 40 do
                local x = h.cx + rng:range(-HEX_R, HEX_R)
                local z = h.cz + rng:range(-HEX_R, HEX_R)
                if ____exports.hexNorm(x - h.cx, z - h.cz) > maxN - r / ____exports.INR then
                    k = k + 1
                    continue
                end
                if not free(x, z, r) then
                    k = k + 1
                    continue
                end
                return {x = x, z = z}
            end
        end
        return nil
    end
    if h.ring == 0 and not self.arena then
        self:_landmark(h, occ)
    end
    for ____, p in ipairs(self.ponds) do
        if p.hex == h.i then
            occ[#occ + 1] = {x = p.x, z = p.z, r = p.r * (if __bit.truthy(p.big) then 1.05 else 1.25)}
        end
    end
    for ____, st in ipairs(self.sites[h.i + 1]) do
        occ[#occ + 1] = {
            x = st.x,
            z = st.z,
            r = __bit.hypot(st.w, st.d) / 2 + 2.6
        }
        self:_building(
            h,
            rng,
            st.x,
            st.z,
            st.w,
            st.d,
            st.floors,
            st.ruin,
            st.style
        )
    end
    if h.biome == "ville" then
        self:_city(h, rng, occ)
    end
    if h.biome == "lagon" or h.biome == "oasis" then
        self:_lagoon(h, rng, occ)
    end
    local nc = rng:int(1, 2)
    do
        local k = 0
        while k < nc do
            local p = spot(1.5)
            if not p then
                k = k + 1
                continue
            end
            occ[#occ + 1] = {x = p.x, z = p.z, r = 1.5}
            self:_crate(
                h,
                p.x,
                self:lowH(p.x, p.z, 0.7) + 0.02,
                p.z,
                rng:range(0, 6.28)
            )
            self.crates[#self.crates].n = self:normalAt(p.x, p.z)
            if h.biome ~= "ville" and rng:chance(0.75) then
                self:_camp(
                    h,
                    rng,
                    p.x,
                    p.z,
                    free,
                    occ
                )
            end
            k = k + 1
        end
    end
    self:_props(
        h,
        rng,
        B,
        spot,
        occ
    )
    local nt = rng:int(B.trees[1], B.trees[2])
    do
        local k = 0
        while k < nt do
            local p = spot(1.2)
            if not p then
                k = k + 1
                continue
            end
            local y = self:lowH(p.x, p.z, 0.6)
            local s = (if h.biome == "jungle" then rng:range(1.1, 2) else rng:range(0.8, 1.5))
            if (h.biome == "montagne" or h.biome == "pics") and y > h.snowY + 4 then
                k = k + 1
                continue
            end
            occ[#occ + 1] = {x = p.x, z = p.z, r = 1.2}
            if __bit.truthy(B.cactus) and (h.biome ~= "canyon" or rng:chance(0.55)) then
                local cs = rng:range(0.8, 1.35)
                local ____self_parts_index_solid_18 = self.parts[h.i + 1].solid
                ____self_parts_index_solid_18[#____self_parts_index_solid_18 + 1] = {
                    t = "cactus",
                    x = p.x,
                    y = y,
                    z = p.z,
                    s = cs,
                    ry = rng:range(0, 6.28),
                    v = rng:int(0, 2),
                    fl = rng:chance(0.3)
                }
                self:_cyl(
                    h,
                    p.x,
                    p.z,
                    0.4 * cs,
                    y - 1,
                    y + 3.4 * cs
                )
                do
                    k = k + 1
                    continue
                end
            end
            if h.biome == "lagon" or h.biome == "oasis" or h.biome == "kasbah" or h.biome == "jungle" and rng:chance(0.2) then
                local ____self_parts_index_solid_19 = self.parts[h.i + 1].solid
                ____self_parts_index_solid_19[#____self_parts_index_solid_19 + 1] = {
                    t = "palm",
                    x = p.x,
                    y = y,
                    z = p.z,
                    s = rng:range(0.85, 1.3),
                    ry = rng:range(0, 6.28)
                }
                self:_cyl(
                    h,
                    p.x,
                    p.z,
                    0.35,
                    y - 1,
                    y + 4.5
                )
                do
                    k = k + 1
                    continue
                end
            end
            local ____self_parts_index_solid_20 = self.parts[h.i + 1].solid
            ____self_parts_index_solid_20[#____self_parts_index_solid_20 + 1] = {
                t = "tree",
                x = p.x,
                y = y,
                z = p.z,
                s = s,
                c1 = rng:pick(B.leaf),
                c2 = rng:pick(B.leaf),
                trunk = B.trunk,
                v = rng:int(0, 2),
                ry = rng:range(0, 6.28)
            }
            self:_cyl(
                h,
                p.x,
                p.z,
                0.35 * s,
                y - 1,
                y + 3.2 * s
            )
            k = k + 1
        end
    end
    local nr = rng:int(B.rocks[1], B.rocks[2])
    do
        local k = 0
        while k < nr do
            local s = rng:range(0.8, 2.2)
            local p = spot(s)
            if not p then
                k = k + 1
                continue
            end
            occ[#occ + 1] = {x = p.x, z = p.z, r = s}
            local y = self:lowH(p.x, p.z, s * 0.6)
            local ____self_parts_index_solid_21 = self.parts[h.i + 1].solid
            ____self_parts_index_solid_21[#____self_parts_index_solid_21 + 1] = {
                t = "rock",
                x = p.x,
                y = y,
                z = p.z,
                s = s,
                c = B.rock,
                ry = rng:range(0, 6.28)
            }
            self:_cyl(
                h,
                p.x,
                p.z,
                0.85 * s,
                y - 1,
                y + 1.05 * s
            )
            k = k + 1
        end
    end
    local ncr = rng:int(B.crystals[1], B.crystals[2])
    do
        local k = 0
        while k < ncr do
            local s = rng:range(0.7, 1.8)
            local p = spot(s)
            if not p then
                k = k + 1
                continue
            end
            occ[#occ + 1] = {x = p.x, z = p.z, r = s}
            local y = self:lowH(p.x, p.z, s * 0.4)
            local ____self_parts_index_glow_22 = self.parts[h.i + 1].glow
            ____self_parts_index_glow_22[#____self_parts_index_glow_22 + 1] = {
                t = "crystal",
                x = p.x,
                y = y,
                z = p.z,
                s = s,
                c = rng:pick(B.crystal),
                n = rng:int(3, 5),
                seed = rng:int(0, 99999)
            }
            self:_cyl(
                h,
                p.x,
                p.z,
                0.6 * s,
                y - 1,
                y + 3 * s
            )
            k = k + 1
        end
    end
    if not self.arena and __TS__ArrayIncludes({
        "verdance",
        "ruines",
        "cite",
        "braise",
        "jungle",
        "cristaux",
        "toundra",
        "village",
        "glacier",
        "dunes",
        "salines",
        "kasbah",
        "oasis",
        "canyon",
        "sapins",
        "sources"
    }, h.biome) and rng:chance((if self.map == "givre" then 0.6 else 0.45)) then
        local p = spot(3.2, 0.8)
        if p then
            occ[#occ + 1] = {x = p.x, z = p.z, r = 3.2}
            local ____self_vehicleSpots_23 = self.vehicleSpots
            ____self_vehicleSpots_23[#____self_vehicleSpots_23 + 1] = {
                k = "car",
                x = p.x,
                z = p.z,
                ry = rng:range(0, 6.28),
                hex = h.i
            }
        end
    end
    if not self.arena and __TS__ArrayIncludes({
        "montagne",
        "cite",
        "verdance",
        "braise",
        "pics",
        "toundra",
        "canyon",
        "dunes",
        "salines",
        "village",
        "glacier"
    }, h.biome) and rng:chance(0.3) then
        local p = nil
        do
            local t = 0
            while t < 6 and not p do
                local c = spot(5, 0.7)
                if c and self:hiH(c.x, c.z, 3.6) - self:lowH(c.x, c.z, 3.6) < 1.1 then
                    p = c
                end
                t = t + 1
            end
        end
        if p then
            occ[#occ + 1] = {x = p.x, z = p.z, r = 5}
            local y = self:hiH(p.x, p.z, 3.6) + 0.05
            self:_box(
                h,
                p.x - 3.6,
                self:lowH(p.x, p.z, 3.6) - 1,
                p.z - 3.6,
                p.x + 3.6,
                y + 0.25,
                p.z + 3.6,
                "#5a5470",
                {m = "heli", o = {p.x - 3.6, y + 0.25, p.z - 3.6}}
            )
            local ____self_parts_index_glow_24 = self.parts[h.i + 1].glow
            ____self_parts_index_glow_24[#____self_parts_index_glow_24 + 1] = {t = "helipad", x = p.x, y = y + 0.27, z = p.z}
            local ____self_foot_index_25 = self.foot[h.i + 1]
            ____self_foot_index_25[#____self_foot_index_25 + 1] = {p.x - 4, p.z - 4, p.x + 4, p.z + 4}
            local ____self_vehicleSpots_26 = self.vehicleSpots
            ____self_vehicleSpots_26[#____self_vehicleSpots_26 + 1] = {
                k = "heli",
                x = p.x,
                z = p.z,
                y = y + 0.25,
                ry = rng:range(0, 6.28),
                hex = h.i
            }
        end
    end
    local nl = rng:int(4, 7)
    do
        local k = 0
        while k < nl do
            local p = spot(0.6)
            if not p then
                k = k + 1
                continue
            end
            local ____self_lootSpots_27 = self.lootSpots
            ____self_lootSpots_27[#____self_lootSpots_27 + 1] = {
                x = p.x,
                y = self:terrainH(p.x, p.z) + 0.05,
                z = p.z,
                hex = h.i,
                inside = false
            }
            k = k + 1
        end
    end
    self._occ = self._occ or ({})
    self._occ[h.i + 1] = {occ = occ, spot = spot}
    self.hexOcc = self.hexOcc or ({})
    self.hexOcc[h.i + 1] = occ
end
function World.prototype._city(self, h, rng, occ)
    local L = h.baseL
    for ____, ____value in ipairs({
        {14, 8, 0},
        {-14, -8, 0},
        {14, -28, 0},
        {-14, 28, 0},
        {0, 12.5, math.pi / 2},
        {0, -12.5, math.pi / 2},
        {-28, 12.5, math.pi / 2},
        {28, -12.5, math.pi / 2}
    }) do
        local ox = ____value[1]
        local oz = ____value[2]
        local ry = ____value[3]
        if ____exports.hexNorm(ox, oz) > 0.74 then
            continue
        end
        local x = h.cx + ox
        local z = h.cz + oz
        local ____self_boostPads_28 = self.boostPads
        ____self_boostPads_28[#____self_boostPads_28 + 1] = {
            x = x,
            z = z,
            y = self:terrainH(x, z),
            ry = ry,
            hex = h.i
        }
    end
    local function lamp(x, z)
        local ____self_parts_index_solid_29 = self.parts[h.i + 1].solid
        ____self_parts_index_solid_29[#____self_parts_index_solid_29 + 1] = {
            t = "lamp",
            x = x,
            y = self:terrainH(x, z),
            z = z
        }
        self:_cyl(
            h,
            x,
            z,
            0.15,
            self:terrainH(x, z) - 1,
            self:terrainH(x, z) + 4.2
        )
    end
    for ____, ox in ipairs({-14, 14}) do
        do
            local oz = -36
            while oz <= 36 do
                local x = h.cx + ox
                local z = h.cz + oz
                if ____exports.hexNorm(ox, oz) < 0.85 then
                    lamp(x, z)
                end
                oz = oz + 18
            end
        end
    end
    for ____, oz in ipairs({-12.5, 12.5}) do
        do
            local ox = -36
            while ox <= 36 do
                local x = h.cx + ox
                local z = h.cz + oz
                if ____exports.hexNorm(ox, oz) < 0.85 and math.abs(math.abs(ox) - 14) > 3 then
                    lamp(x, z)
                end
                ox = ox + 24
            end
        end
    end
    if __bit.truthy(h.plaza) then
        local ____h_plaza_30 = h.plaza
        local x = ____h_plaza_30.x
        local z = ____h_plaza_30.z
        self:_box(
            h,
            x - 2.4,
            L - 1,
            z - 2.4,
            x + 2.4,
            L + 0.6,
            z + 2.4,
            "#d8d0ec",
            {m = "pave", o = {x, L + 0.6, z}}
        )
        local ____self_parts_index_glow_31 = self.parts[h.i + 1].glow
        ____self_parts_index_glow_31[#____self_parts_index_glow_31 + 1] = {t = "fountain", x = x, y = L + 0.6, z = z}
        occ[#occ + 1] = {x = x, z = z, r = 4}
        local ____self_foot_index_32 = self.foot[h.i + 1]
        ____self_foot_index_32[#____self_foot_index_32 + 1] = {x - 3, z - 3, x + 3, z + 3}
    end
    for ____, pk in __TS__Iterator(h.parks or ({})) do
        do
            local k = 0
            while k < 5 do
                local x = pk.x + rng:range(-7, 7)
                local z = pk.z + rng:range(-7, 7)
                local y = self:lowH(x, z, 0.6)
                local ____self_parts_index_solid_33 = self.parts[h.i + 1].solid
                ____self_parts_index_solid_33[#____self_parts_index_solid_33 + 1] = {
                    t = "tree",
                    x = x,
                    y = y,
                    z = z,
                    s = rng:range(0.9, 1.3),
                    c1 = rng:pick(BIOMES.ville.leaf),
                    c2 = rng:pick(BIOMES.ville.leaf),
                    trunk = BIOMES.ville.trunk,
                    v = rng:int(0, 2),
                    ry = rng:range(0, 6.28)
                }
                self:_cyl(
                    h,
                    x,
                    z,
                    0.4,
                    y - 1,
                    y + 4
                )
                k = k + 1
            end
        end
        occ[#occ + 1] = {x = pk.x, z = pk.z, r = 9}
    end
    for ____, lt in __TS__Iterator(h.lots or ({})) do
        local ____self_foot_index_34 = self.foot[h.i + 1]
        ____self_foot_index_34[#____self_foot_index_34 + 1] = {lt.x - 8, lt.z - 7, lt.x + 8, lt.z + 7}
        do
            local k = 0
            while k < 2 do
                local ____self_vehicleSpots_35 = self.vehicleSpots
                ____self_vehicleSpots_35[#____self_vehicleSpots_35 + 1] = {
                    k = "car",
                    x = lt.x + (if __bit.truthy(k) then 3.2 else -3.2),
                    z = lt.z + rng:range(-2, 2),
                    ry = (if __bit.truthy(rng:chance(0.5)) then 0 else math.pi),
                    hex = h.i
                }
                k = k + 1
            end
        end
        occ[#occ + 1] = {x = lt.x, z = lt.z, r = 8}
    end
end
function World.prototype._lagoon(self, h, rng, occ)
    local p = __TS__ArrayFind(
        self.ponds,
        function(____, o) return o.hex == h.i and o.big end
    )
    if not __bit.truthy(p) then
        return
    end
    for ____, it in __TS__Iterator(p.islets) do
        do
            local k = rng:int(1, 3)
            while k > 0 do
                local x = it.x + rng:range(-1.5, 1.5)
                local z = it.z + rng:range(-1.5, 1.5)
                local y = self:lowH(x, z, 0.5)
                local ____self_parts_index_solid_36 = self.parts[h.i + 1].solid
                ____self_parts_index_solid_36[#____self_parts_index_solid_36 + 1] = {
                    t = "palm",
                    x = x,
                    y = y,
                    z = z,
                    s = rng:range(0.8, 1.2),
                    ry = rng:range(0, 6.28)
                }
                self:_cyl(
                    h,
                    x,
                    z,
                    0.35,
                    y - 1,
                    y + 4.5
                )
                k = k - 1
            end
        end
        local ____self_lootSpots_37 = self.lootSpots
        ____self_lootSpots_37[#____self_lootSpots_37 + 1] = {
            x = it.x,
            y = self:terrainH(it.x, it.z) + 0.05,
            z = it.z,
            hex = h.i,
            inside = false
        }
    end
    local nd = rng:int(2, 3)
    do
        local k = 0
        while k < nd do
            local a = rng:range(0, math.pi * 2)
            local sx = p.x + math.cos(a) * p.r * 1.02
            local sz = p.z + math.sin(a) * p.r * 1.02
            local ex = p.x + math.cos(a) * p.r * 0.8
            local ez = p.z + math.sin(a) * p.r * 0.8
            local y = p.y + 0.35
            local n = 6
            do
                local j = 0
                while j < n do
                    local t0 = j / n
                    local x = sx + (ex - sx) * (t0 + 0.5 / n)
                    local z = sz + (ez - sz) * (t0 + 0.5 / n)
                    self:_box(
                        h,
                        x - 0.9,
                        y - 0.25,
                        z - 0.9,
                        x + 0.9,
                        y,
                        z + 0.9,
                        "#a77b57",
                        {m = "deck", o = {sx, y, sz}}
                    )
                    j = j + 1
                end
            end
            local ____self_vehicleSpots_38 = self.vehicleSpots
            ____self_vehicleSpots_38[#____self_vehicleSpots_38 + 1] = {
                k = "boat",
                x = p.x + math.cos(a + 0.12) * p.r * 0.66,
                z = p.z + math.sin(a + 0.12) * p.r * 0.66,
                ry = __TS__Number(-a),
                hex = h.i
            }
            k = k + 1
        end
    end
end
function World.prototype._landmark(self, h, occ)
    local x = h.cx
    local z = h.cz
    local y = self:terrainH(x, z)
    occ[#occ + 1] = {x = x, z = z, r = 9}
    local ____self_foot_index_39 = self.foot[h.i + 1]
    ____self_foot_index_39[#____self_foot_index_39 + 1] = {x - 6.5, z - 6.5, x + 6.5, z + 6.5}
    local sand = self.map == "dunes"
    local ice = self.map == "givre"
    self:_box(
        h,
        x - 6,
        y - 2,
        z - 6,
        x + 6,
        y + 0.6,
        z + 6,
        (if sand then "#d8b07c" else (if ice then "#b8c4dc" else "#b9afd3")),
        {m = "pave", o = {x, y + 0.6, z}}
    )
    self:_box(
        h,
        x - 3.5,
        y + 0.6,
        z - 3.5,
        x + 3.5,
        y + 1.2,
        z + 3.5,
        (if sand then "#ecd0a0" else (if ice then "#dce6f4" else "#d8d0ec")),
        {m = "pave", o = {x, y + 1.2, z}}
    )
    local ____self_parts_index_glow_40 = self.parts[h.i + 1].glow
    ____self_parts_index_glow_40[#____self_parts_index_glow_40 + 1] = {
        t = "crystal",
        x = x,
        y = y + 1.2,
        z = z,
        s = 5.5,
        c = self.M.prism,
        n = 5,
        seed = 4242,
        big = true
    }
    self:_cyl(
        h,
        x,
        z,
        2.6,
        y,
        y + 32
    )
end
function World.prototype._crate(self, h, x, y, z, ry, sx, sz)
    if ry == nil then
        ry = 0
    end
    local id = #self.crates
    local c = {
        id = id,
        x = x,
        y = y,
        z = z,
        hex = h.i,
        ry = ry
    }
    if sx ~= nil then
        c.sx = sx
        c.sz = sz
        c.tight = 1
    end
    local ____self_crates_41 = self.crates
    ____self_crates_41[#____self_crates_41 + 1] = c
    local side = math.abs(math.sin(ry)) > 0.5
    local hx = (if side then 0.45 else 0.7)
    local hz = (if side then 0.7 else 0.45)
    self:_addCol({
        type = "box",
        minX = x - hx,
        minY = y - 0.5,
        minZ = z - hz,
        maxX = x + hx,
        maxY = y + 0.9,
        maxZ = z + hz,
        hex = h.i
    })
end
function World.prototype._prop(self, h, m, x, y, z, ry, s, col, flat, tint)
    local part = {
        t = "prop",
        m = m,
        x = x,
        y = y,
        z = z,
        ry = ry,
        s = s
    }
    if __bit.truthy(tint) then
        part.tint = tint
    end
    if not __bit.truthy(flat) then
        local n = self:normalAt(x, z)
        if n.y < 0.995 then
            part.n = n
        end
    end
    local ____self_parts_index_solid_42 = self.parts[h.i + 1].solid
    ____self_parts_index_solid_42[#____self_parts_index_solid_42 + 1] = part
    if not __bit.truthy(col) then
        return
    end
    if __bit.truthy(col.r) then
        self:_cyl(
            h,
            x,
            z,
            col.r,
            y - 0.5,
            y + col.h
        )
    else
        local c = math.abs(math.cos(ry))
        local sn = math.abs(math.sin(ry))
        local hx = col.w / 2 * c + col.d / 2 * sn
        local hz = col.w / 2 * sn + col.d / 2 * c
        self:_addCol({
            type = "box",
            minX = x - hx,
            minY = y - 0.5,
            minZ = z - hz,
            maxX = x + hx,
            maxY = y + col.h,
            maxZ = z + hz,
            hex = h.i
        })
    end
end
function World.prototype._props(self, h, rng, B, spot, occ)
    local function put(r, fn)
        local p = spot(r)
        if not __bit.truthy(p) then
            return nil
        end
        occ[#occ + 1] = {x = p.x, z = p.z, r = r}
        fn(
            p.x,
            self:lowH(
                p.x,
                p.z,
                math.min(r, 1.5) * 0.6
            ) + 0.02,
            p.z
        )
        return p
    end
    local function barrels(n)
        do
            local k = 0
            while k < n do
                put(
                    1.4,
                    function(x, y, z)
                        if __bit.truthy(rng:chance(0.5)) then
                            self:_prop(
                                h,
                                "barrels",
                                x,
                                y,
                                z,
                                rng:range(0, 6.28),
                                3.2,
                                {r = 1, h = 1.2}
                            )
                        else
                            self:_prop(
                                h,
                                "barrel",
                                x,
                                y,
                                z,
                                rng:range(0, 6.28),
                                4.4,
                                {r = 0.5, h = 1.15}
                            )
                        end
                    end
                )
                k = k + 1
            end
        end
    end
    local function fences(n)
        do
            local k = 0
            while k < n do
                local ry = rng:range(0, math.pi)
                local len = rng:int(2, 4)
                local sl = 3
                put(
                    len * sl / 2 + 0.6,
                    function(x, y, z)
                        local dx = math.cos(ry)
                        local dz = -math.sin(ry)
                        do
                            local i = 0
                            while i < len do
                                if __bit.truthy(rng:chance(0.15)) then
                                    i = i + 1
                                    continue
                                end
                                local o = (i - (len - 1) / 2) * sl
                                local px = x + dx * o
                                local pz = z + dz * o
                                self:_prop(
                                    h,
                                    "fence",
                                    px,
                                    self:terrainH(px, pz),
                                    pz,
                                    ry,
                                    3,
                                    {w = 3, d = 0.3, h = 1.1}
                                )
                                i = i + 1
                            end
                        end
                    end
                )
                k = k + 1
            end
        end
    end
    local function boulders(n, a, b)
        do
            local k = n
            while k > 0 do
                put(
                    3.6,
                    function(x, y, z)
                        local sc = rng:range(a, b)
                        self:_prop(
                            h,
                            "rock_large",
                            x,
                            y - 0.4,
                            z,
                            rng:range(0, 6.28),
                            sc,
                            {w = 0.74 * sc, d = 0.98 * sc, h = 0.26 * sc - 0.4},
                            false,
                            B.rock
                        )
                    end
                )
                k = k - 1
            end
        end
    end
    local function snowmen(n)
        do
            local k = n
            while k > 0 do
                put(
                    0.9,
                    function(x, y, z)
                        local ____self_parts_index_solid_43 = self.parts[h.i + 1].solid
                        ____self_parts_index_solid_43[#____self_parts_index_solid_43 + 1] = {
                            t = "snowman",
                            x = x,
                            y = y,
                            z = z,
                            ry = rng:range(0, 6.28),
                            s = rng:range(0.9, 1.2)
                        }
                        self:_cyl(
                            h,
                            x,
                            z,
                            0.55,
                            y - 1,
                            y + 1.9
                        )
                    end
                )
                k = k - 1
            end
        end
    end
    repeat
        local ____switch350 = h.biome
        local ____cond350 = ____switch350 == "verdance"
        if ____cond350 then
            fences(rng:int(1, 2))
            barrels(rng:int(0, 2))
            break
        end
        ____cond350 = ____cond350 or ____switch350 == "cite"
        if ____cond350 then
            barrels(rng:int(1, 3))
            fences(rng:int(0, 1))
            do
                local k = rng:int(1, 2)
                while k > 0 do
                    put(
                        1.6,
                        function(x, y, z) return self:_prop(
                            h,
                            "generator",
                            x,
                            y,
                            z,
                            rng:range(0, 6.28),
                            2.6,
                            {w = 1.9, d = 1.4, h = 1.1}
                        ) end
                    )
                    k = k - 1
                end
            end
            break
        end
        ____cond350 = ____cond350 or ____switch350 == "ruines"
        if ____cond350 then
            do
                local n = rng:int(4, 6)
                local R = rng:range(4.5, 6)
                put(
                    R + 1.2,
                    function(x, y, z)
                        local a0 = rng:range(0, 6.28)
                        do
                            local i = 0
                            while i < n do
                                local a = a0 + i / n * math.pi * 2
                                local px = x + math.cos(a) * R
                                local pz = z + math.sin(a) * R
                                local py = self:terrainH(px, pz)
                                local broken = rng:chance(0.45)
                                self:_prop(
                                    h,
                                    (if __bit.truthy(broken) then "column_broken" else "column"),
                                    px,
                                    py - 0.1,
                                    pz,
                                    rng:range(0, 6.28),
                                    4,
                                    {r = 0.55, h = (if __bit.truthy(broken) then 2.8 else 4)}
                                )
                                i = i + 1
                            end
                        end
                    end
                )
                barrels(rng:int(0, 1))
                do
                    local k = rng:int(2, 4)
                    while k > 0 do
                        put(
                            1.2,
                            function(x, y, z)
                                local ____self_parts_index_solid_44 = self.parts[h.i + 1].solid
                                ____self_parts_index_solid_44[#____self_parts_index_solid_44 + 1] = {
                                    t = "palm",
                                    x = x,
                                    y = y,
                                    z = z,
                                    s = rng:range(0.85, 1.25),
                                    ry = rng:range(0, 6.28)
                                }
                                self:_cyl(
                                    h,
                                    x,
                                    z,
                                    0.35,
                                    y - 1,
                                    y + 4.5
                                )
                            end
                        )
                        k = k - 1
                    end
                end
                break
            end
        end
        ____cond350 = ____cond350 or ____switch350 == "cristaux"
        if ____cond350 then
            do
                local k = rng:int(1, 2)
                while k > 0 do
                    put(
                        1.4,
                        function(x, y, z)
                            self:_prop(
                                h,
                                "obelisk",
                                x,
                                y - 0.1,
                                z,
                                rng:range(0, 6.28),
                                5,
                                {r = 0.75, h = 4.4}
                            )
                            local ____self_parts_index_glow_45 = self.parts[h.i + 1].glow
                            ____self_parts_index_glow_45[#____self_parts_index_glow_45 + 1] = {
                                t = "orb",
                                x = x,
                                y = y + 5.2,
                                z = z,
                                c = rng:pick(B.crystal)
                            }
                        end
                    )
                    k = k - 1
                end
            end
            put(
                3,
                function(x, y, z) return self:_prop(
                    h,
                    "rock_large",
                    x,
                    y - 0.3,
                    z,
                    rng:range(0, 6.28),
                    5,
                    {w = 3.6, d = 4.8, h = 1.1}
                ) end
            )
            break
        end
        ____cond350 = ____cond350 or ____switch350 == "braise"
        if ____cond350 then
            do
                local k = rng:int(2, 3)
                while k > 0 do
                    put(
                        3.6,
                        function(x, y, z)
                            local sc = rng:range(5, 6.5)
                            self:_prop(
                                h,
                                "rock_large",
                                x,
                                y - 0.3,
                                z,
                                rng:range(0, 6.28),
                                sc,
                                {w = 0.74 * sc, d = 0.98 * sc, h = 0.26 * sc - 0.3}
                            )
                        end
                    )
                    k = k - 1
                end
            end
            if __bit.truthy(rng:chance(0.6)) then
                put(
                    1.4,
                    function(x, y, z)
                        self:_prop(
                            h,
                            "obelisk",
                            x,
                            y - 0.1,
                            z,
                            rng:range(0, 6.28),
                            5,
                            {r = 0.75, h = 4.4}
                        )
                        local ____self_parts_index_glow_46 = self.parts[h.i + 1].glow
                        ____self_parts_index_glow_46[#____self_parts_index_glow_46 + 1] = {
                            t = "orb",
                            x = x,
                            y = y + 5.2,
                            z = z,
                            c = "#ffb35a"
                        }
                    end
                )
            end
            barrels(rng:int(0, 2))
            break
        end
        ____cond350 = ____cond350 or ____switch350 == "montagne"
        if ____cond350 then
            do
                local k = rng:int(2, 3)
                while k > 0 do
                    put(
                        3.6,
                        function(x, y, z)
                            local sc = rng:range(5, 7)
                            self:_prop(
                                h,
                                "rock_large",
                                x,
                                y - 0.4,
                                z,
                                rng:range(0, 6.28),
                                sc,
                                {w = 0.74 * sc, d = 0.98 * sc, h = 0.26 * sc - 0.4}
                            )
                        end
                    )
                    k = k - 1
                end
            end
            fences(rng:int(0, 1))
            barrels(rng:int(0, 1))
            do
                local k = rng:int(1, 3)
                while k > 0 do
                    put(
                        1.2,
                        function(x, y, z) return self:_prop(
                            h,
                            "log",
                            x,
                            y,
                            z,
                            rng:range(0, 6.28),
                            2.3,
                            {w = 2.3, d = 1, h = 0.9}
                        ) end
                    )
                    k = k - 1
                end
            end
            break
        end
        ____cond350 = ____cond350 or ____switch350 == "jungle"
        if ____cond350 then
            do
                local n = rng:int(5, 8)
                local R = rng:range(5, 7)
                put(
                    R + 1.2,
                    function(x, y, z)
                        local a0 = rng:range(0, 6.28)
                        do
                            local i = 0
                            while i < n do
                                local a = a0 + i / n * math.pi * 2
                                local px = x + math.cos(a) * R
                                local pz = z + math.sin(a) * R
                                local py = self:lowH(px, pz, 0.5)
                                local broken = rng:chance(0.6)
                                self:_prop(
                                    h,
                                    (if __bit.truthy(broken) then "column_broken" else "column"),
                                    px,
                                    py - 0.1,
                                    pz,
                                    rng:range(0, 6.28),
                                    4,
                                    {r = 0.55, h = (if __bit.truthy(broken) then 2.8 else 4)},
                                    true
                                )
                                i = i + 1
                            end
                        end
                    end
                )
                do
                    local k = rng:int(3, 5)
                    while k > 0 do
                        put(
                            1.2,
                            function(x, y, z) return self:_prop(
                                h,
                                "log",
                                x,
                                y,
                                z,
                                rng:range(0, 6.28),
                                2.5,
                                {w = 2.5, d = 1, h = 0.9}
                            ) end
                        )
                        k = k - 1
                    end
                end
                do
                    local k = rng:int(2, 4)
                    while k > 0 do
                        put(
                            0.8,
                            function(x, y, z) return self:_prop(
                                h,
                                "stump",
                                x,
                                y,
                                z,
                                rng:range(0, 6.28),
                                2.2,
                                {r = 0.45, h = 0.6}
                            ) end
                        )
                        k = k - 1
                    end
                end
                break
            end
        end
        ____cond350 = ____cond350 or ____switch350 == "lagon"
        if ____cond350 then
            barrels(rng:int(1, 3))
            do
                local k = rng:int(1, 2)
                while k > 0 do
                    put(
                        2.6,
                        function(x, y, z) return self:_prop(
                            h,
                            "tent",
                            x,
                            y,
                            z,
                            rng:range(0, 6.28),
                            4.5,
                            {w = 3.8, d = 2.8, h = 2.4}
                        ) end
                    )
                    k = k - 1
                end
            end
            break
        end
        ____cond350 = ____cond350 or ____switch350 == "ville"
        if ____cond350 then
            barrels(rng:int(1, 2))
            do
                local k = rng:int(1, 3)
                while k > 0 do
                    put(
                        1.6,
                        function(x, y, z) return self:_prop(
                            h,
                            "generator",
                            x,
                            y,
                            z,
                            rng:range(0, 6.28),
                            2.6,
                            {w = 1.9, d = 1.4, h = 1.1}
                        ) end
                    )
                    k = k - 1
                end
            end
            break
        end
        ____cond350 = ____cond350 or ____switch350 == "toundra"
        if ____cond350 then
            fences(rng:int(1, 2))
            barrels(rng:int(0, 2))
            boulders(
                rng:int(1, 2),
                5,
                6.5
            )
            do
                local k = rng:int(1, 2)
                while k > 0 do
                    put(
                        1.2,
                        function(x, y, z) return self:_prop(
                            h,
                            "log",
                            x,
                            y,
                            z,
                            rng:range(0, 6.28),
                            2.3,
                            {w = 2.3, d = 1, h = 0.9}
                        ) end
                    )
                    k = k - 1
                end
            end
            snowmen(rng:int(1, 2))
            break
        end
        ____cond350 = ____cond350 or ____switch350 == "sapins"
        if ____cond350 then
            boulders(
                rng:int(1, 2),
                5,
                6.5
            )
            snowmen(rng:int(0, 1))
            do
                local k = rng:int(3, 5)
                while k > 0 do
                    put(
                        1.2,
                        function(x, y, z) return self:_prop(
                            h,
                            "log",
                            x,
                            y,
                            z,
                            rng:range(0, 6.28),
                            2.4,
                            {w = 2.4, d = 1, h = 0.9}
                        ) end
                    )
                    k = k - 1
                end
            end
            do
                local k = rng:int(2, 4)
                while k > 0 do
                    put(
                        0.8,
                        function(x, y, z) return self:_prop(
                            h,
                            "stump",
                            x,
                            y,
                            z,
                            rng:range(0, 6.28),
                            2.2,
                            {r = 0.45, h = 0.6}
                        ) end
                    )
                    k = k - 1
                end
            end
            break
        end
        ____cond350 = ____cond350 or ____switch350 == "pics"
        if ____cond350 then
            boulders(
                rng:int(2, 4),
                5,
                7.5
            )
            do
                local k = rng:int(1, 2)
                while k > 0 do
                    put(
                        1.2,
                        function(x, y, z) return self:_prop(
                            h,
                            "log",
                            x,
                            y,
                            z,
                            rng:range(0, 6.28),
                            2.3,
                            {w = 2.3, d = 1, h = 0.9}
                        ) end
                    )
                    k = k - 1
                end
            end
            break
        end
        ____cond350 = ____cond350 or ____switch350 == "glacier"
        if ____cond350 then
            do
                local k = rng:int(2, 3)
                while k > 0 do
                    put(
                        3,
                        function(x, y, z)
                            local ____self_parts_index_solid_47 = self.parts[h.i + 1].solid
                            ____self_parts_index_solid_47[#____self_parts_index_solid_47 + 1] = {
                                t = "igloo",
                                x = x,
                                y = y,
                                z = z,
                                ry = rng:range(0, 6.28)
                            }
                            self:_cyl(
                                h,
                                x,
                                z,
                                2.3,
                                y - 1,
                                y + 2.2
                            )
                        end
                    )
                    k = k - 1
                end
            end
            snowmen(rng:int(0, 2))
            barrels(rng:int(0, 1))
            break
        end
        ____cond350 = ____cond350 or ____switch350 == "village"
        if ____cond350 then
            barrels(rng:int(1, 3))
            fences(rng:int(0, 2))
            snowmen(rng:int(2, 3))
            do
                local k = rng:int(3, 5)
                while k > 0 do
                    put(
                        0.6,
                        function(x, y, z)
                            local ____self_parts_index_solid_48 = self.parts[h.i + 1].solid
                            ____self_parts_index_solid_48[#____self_parts_index_solid_48 + 1] = {
                                t = "lamp",
                                x = x,
                                y = self:terrainH(x, z),
                                z = z
                            }
                            self:_cyl(
                                h,
                                x,
                                z,
                                0.15,
                                y - 1,
                                y + 4.2
                            )
                        end
                    )
                    k = k - 1
                end
            end
            do
                local k = rng:int(1, 2)
                while k > 0 do
                    put(
                        2.6,
                        function(x, y, z) return self:_prop(
                            h,
                            "tent",
                            x,
                            y,
                            z,
                            rng:range(0, 6.28),
                            4.5,
                            {w = 3.8, d = 2.8, h = 2.4}
                        ) end
                    )
                    k = k - 1
                end
            end
            break
        end
        ____cond350 = ____cond350 or ____switch350 == "sources"
        if ____cond350 then
            boulders(
                rng:int(2, 3),
                4.5,
                6.5
            )
            barrels(rng:int(0, 1))
            do
                local k = rng:int(1, 2)
                while k > 0 do
                    put(
                        1.2,
                        function(x, y, z) return self:_prop(
                            h,
                            "log",
                            x,
                            y,
                            z,
                            rng:range(0, 6.28),
                            2.3,
                            {w = 2.3, d = 1, h = 0.9}
                        ) end
                    )
                    k = k - 1
                end
            end
            break
        end
        ____cond350 = ____cond350 or ____switch350 == "dunes"
        if ____cond350 then
            boulders(
                rng:int(1, 2),
                5,
                7
            )
            if __bit.truthy(rng:chance(0.6)) then
                put(
                    1.4,
                    function(x, y, z)
                        self:_prop(
                            h,
                            "obelisk",
                            x,
                            y - 0.1,
                            z,
                            rng:range(0, 6.28),
                            5,
                            {r = 0.75, h = 4.4},
                            false,
                            B.rock
                        )
                        local ____self_parts_index_glow_49 = self.parts[h.i + 1].glow
                        ____self_parts_index_glow_49[#____self_parts_index_glow_49 + 1] = {
                            t = "orb",
                            x = x,
                            y = y + 5.2,
                            z = z,
                            c = "#ffd27a"
                        }
                    end
                )
            end
            do
                local k = rng:int(0, 1)
                while k > 0 do
                    put(
                        2.6,
                        function(x, y, z) return self:_prop(
                            h,
                            "tent",
                            x,
                            y,
                            z,
                            rng:range(0, 6.28),
                            4.5,
                            {w = 3.8, d = 2.8, h = 2.4}
                        ) end
                    )
                    k = k - 1
                end
            end
            barrels(rng:int(0, 1))
            break
        end
        ____cond350 = ____cond350 or ____switch350 == "canyon"
        if ____cond350 then
            if __bit.truthy(rng:chance(0.7)) then
                put(
                    9,
                    function(x, y, z) return self:_arch(
                        h,
                        x,
                        z,
                        rng:range(0, math.pi),
                        rng:range(5.5, 7.5),
                        B.rock
                    ) end
                )
            end
            boulders(
                rng:int(2, 3),
                5,
                7
            )
            barrels(rng:int(0, 2))
            break
        end
        ____cond350 = ____cond350 or ____switch350 == "oasis"
        if ____cond350 then
            barrels(rng:int(1, 2))
            do
                local k = rng:int(2, 3)
                while k > 0 do
                    put(
                        2.6,
                        function(x, y, z) return self:_prop(
                            h,
                            "tent",
                            x,
                            y,
                            z,
                            rng:range(0, 6.28),
                            4.5,
                            {w = 3.8, d = 2.8, h = 2.4}
                        ) end
                    )
                    k = k - 1
                end
            end
            break
        end
        ____cond350 = ____cond350 or ____switch350 == "kasbah"
        if ____cond350 then
            barrels(rng:int(1, 3))
            do
                local k = rng:int(2, 4)
                while k > 0 do
                    put(
                        2.6,
                        function(x, y, z) return self:_prop(
                            h,
                            "tent",
                            x,
                            y,
                            z,
                            rng:range(0, 6.28),
                            4.5,
                            {w = 3.8, d = 2.8, h = 2.4}
                        ) end
                    )
                    k = k - 1
                end
            end
            do
                local k = rng:int(2, 4)
                while k > 0 do
                    put(
                        0.6,
                        function(x, y, z)
                            local ____self_parts_index_solid_50 = self.parts[h.i + 1].solid
                            ____self_parts_index_solid_50[#____self_parts_index_solid_50 + 1] = {
                                t = "lamp",
                                x = x,
                                y = self:terrainH(x, z),
                                z = z
                            }
                            self:_cyl(
                                h,
                                x,
                                z,
                                0.15,
                                y - 1,
                                y + 4.2
                            )
                        end
                    )
                    k = k - 1
                end
            end
            break
        end
        ____cond350 = ____cond350 or ____switch350 == "salines"
        if ____cond350 then
            boulders(
                rng:int(1, 3),
                4,
                6
            )
            do
                local k = rng:int(1, 2)
                while k > 0 do
                    put(
                        1.4,
                        function(x, y, z)
                            self:_prop(
                                h,
                                "obelisk",
                                x,
                                y - 0.1,
                                z,
                                rng:range(0, 6.28),
                                5,
                                {r = 0.75, h = 4.4},
                                false,
                                "#e8dccc"
                            )
                            local ____self_parts_index_glow_51 = self.parts[h.i + 1].glow
                            ____self_parts_index_glow_51[#____self_parts_index_glow_51 + 1] = {
                                t = "orb",
                                x = x,
                                y = y + 5.2,
                                z = z,
                                c = "#ffc6dc"
                            }
                        end
                    )
                    k = k - 1
                end
            end
            break
        end
        ____cond350 = ____cond350 or ____switch350 == "volcan"
        if ____cond350 then
            do
                local k = rng:int(3, 5)
                while k > 0 do
                    put(
                        3.6,
                        function(x, y, z)
                            local sc = rng:range(5, 7.5)
                            self:_prop(
                                h,
                                "rock_large",
                                x,
                                y - 0.4,
                                z,
                                rng:range(0, 6.28),
                                sc,
                                {w = 0.74 * sc, d = 0.98 * sc, h = 0.26 * sc - 0.4}
                            )
                        end
                    )
                    k = k - 1
                end
            end
            do
                local k = rng:int(1, 2)
                while k > 0 do
                    put(
                        1.4,
                        function(x, y, z)
                            self:_prop(
                                h,
                                "obelisk",
                                x,
                                y - 0.1,
                                z,
                                rng:range(0, 6.28),
                                5,
                                {r = 0.75, h = 4.4}
                            )
                            local ____self_parts_index_glow_52 = self.parts[h.i + 1].glow
                            ____self_parts_index_glow_52[#____self_parts_index_glow_52 + 1] = {
                                t = "orb",
                                x = x,
                                y = y + 5.2,
                                z = z,
                                c = "#ff7a3a"
                            }
                        end
                    )
                    k = k - 1
                end
            end
            barrels(rng:int(0, 1))
            break
        end
    until true
end
function World.prototype._camp(self, h, rng, x, z, free, occ)
    local a = rng:range(0, math.pi * 2)
    local tx = x + math.cos(a) * 4.2
    local tz = z + math.sin(a) * 4.2
    if __bit.truthy(free(tx, tz, 2.4)) then
        local ty = self:terrainH(tx, tz)
        self:_prop(
            h,
            "tent",
            tx,
            ty,
            tz,
            math.atan2(x - tx, z - tz),
            4.5,
            {w = 3.8, d = 2.8, h = 2.4}
        )
        occ[#occ + 1] = {x = tx, z = tz, r = 2.4}
    end
    local b = a + rng:range(1.8, 2.6)
    local fx = x + math.cos(b) * 3.2
    local fz = z + math.sin(b) * 3.2
    if not __bit.truthy(free(fx, fz, 1.6)) then
        return
    end
    local fy = self:terrainH(fx, fz)
    self:_prop(
        h,
        "campfire",
        fx,
        fy,
        fz,
        rng:range(0, 6.28),
        2.6,
        nil
    )
    local ____self_parts_index_glow_53 = self.parts[h.i + 1].glow
    ____self_parts_index_glow_53[#____self_parts_index_glow_53 + 1] = {t = "fire", x = fx, y = fy, z = fz}
    occ[#occ + 1] = {x = fx, z = fz, r = 1.6}
    local nl = rng:int(1, 2)
    do
        local k = 0
        while k < nl do
            local c = b + math.pi + (if __bit.truthy(k) then 1.3 else -0.2) + rng:range(-0.2, 0.2)
            local lx = fx + math.cos(c) * 2.1
            local lz = fz + math.sin(c) * 2.1
            if not __bit.truthy(free(lx, lz, 1)) then
                k = k + 1
                continue
            end
            self:_prop(
                h,
                "log",
                lx,
                self:terrainH(lx, lz),
                lz,
                __TS__Number(-c) - math.pi / 2,
                2.3,
                {w = 2.3, d = 1, h = 0.9}
            )
            occ[#occ + 1] = {x = lx, z = lz, r = 1}
            k = k + 1
        end
    end
end
function World.prototype._arch(self, h, x, z, ry, R, color)
    local dx = math.cos(ry)
    local dz = -math.sin(ry)
    local y = self:lowH(x, z, R)
    local ____self_parts_index_solid_54 = self.parts[h.i + 1].solid
    ____self_parts_index_solid_54[#____self_parts_index_solid_54 + 1] = {
        t = "arch",
        x = x,
        y = y,
        z = z,
        ry = ry,
        R = R,
        c = color
    }
    for ____, sg in ipairs({-1, 1}) do
        local px = x + dx * R * sg
        local pz = z + dz * R * sg
        self:_cyl(
            h,
            px,
            pz,
            1.5,
            y - 2,
            y + R * 0.8
        )
    end
    local top = y + R + 0.2
    local hw = math.abs(dx) * 2 + math.abs(dz) * 1.1
    local hd = math.abs(dz) * 2 + math.abs(dx) * 1.1
    self:_addCol({
        type = "box",
        minX = x - hw,
        minY = top - 0.4,
        minZ = z - hd,
        maxX = x + hw,
        maxY = top + 1.2,
        maxZ = z + hd,
        hex = h.i
    })
    local ____self_foot_index_55 = self.foot[h.i + 1]
    ____self_foot_index_55[#____self_foot_index_55 + 1] = {x - 1.6, z - 1.6, x + 1.6, z + 1.6}
end
function World.prototype._building(self, h, rng, cx, cz, w, d, floors, ruin, style)
    if style == nil then
        style = ""
    end
    local H = 3.6
    local t = 0.35
    local x0 = cx - w / 2
    local x1 = cx + w / 2
    local z0 = cz - d / 2
    local z1 = cz + d / 2
    local hi = -1000000000
    local lo = 1000000000
    do
        local a = -1
        while a <= 1 do
            do
                local b = -1
                while b <= 1 do
                    local y = self:terrainH(cx + a * (w / 2 + 1.5), cz + b * (d / 2 + 1.5))
                    if y > hi then
                        hi = y
                    end
                    if y < lo then
                        lo = y
                    end
                    b = b + 0.5
                end
            end
            a = a + 0.5
        end
    end
    local base = hi + 0.2
    local wall = (if style == "hlm" then rng:pick(HLM_WALLS) else (if style == "temple" then rng:pick({"#9fb59a", "#a8b08e", "#8fa894"}) else (if style == "cabin" then rng:pick({"#c79a6e", "#b88a62", "#d4a878"}) else (if style == "chalet" then rng:pick({"#a8744e", "#9a6a48", "#b8845a", "#8e5f42"}) else (if style == "adobe" then rng:pick({"#e2b47e", "#d8a472", "#ecc492", "#d49c6a"}) else rng:pick(WALLS))))))
    local roof = (if style == "hlm" then "#8a849c" else (if style == "cabin" then rng:pick({"#5cc8c0", "#e0b86a", "#ff7d8f"}) else (if style == "chalet" then rng:pick({"#7a3a3a", "#3f5a4a", "#4a4a5e", "#5a3a2e"}) else (if style == "adobe" then rng:pick({"#c88a58", "#b87a4c", "#d49a64"}) else rng:pick(ROOFS)))))
    local function hv(k)
        return hash01(cx, cz, k)
    end
    local set = (if style == "hlm" then "hlm" else (if style == "temple" then "stone" else (if style == "cabin" or style == "chalet" then "wood" else (if style == "adobe" then "plaster" else (if __bit.truthy(ruin) then (if hv(1) < 0.5 then "stone" else "brick") else (if hv(1) < 0.42 then "brick" else "plaster"))))))
    local o = {x0, base, z0}
    local WV = {m = set, o = o, bc = {cx, cz}}
    local shutters = not __bit.truthy(ruin) and (style == "" or style == "cabin" or style == "chalet") and hv(2) < 0.75
    local trimC = (if style == "temple" then "#b4b8a6" else (if style == "cabin" then roof else (if style == "chalet" then "#f2ead8" else (if style == "adobe" then "#c08a58" else (if style == "hlm" then "#ece8f0" else (if set == "brick" then "#e6e0d6" else "#f4efe6"))))))
    self:_box(
        h,
        x0 - 0.4,
        lo - 3,
        z0 - 0.4,
        x1 + 0.4,
        base,
        z1 + 0.4,
        (if __bit.truthy(ruin) then "#a99ab8" else (if style == "hlm" then "#77718c" else "#8f84a8")),
        {m = "found", o = o}
    )
    local doorSide = rng:int(0, 3)
    local function stairSide(f)
        return (doorSide + f) % 4
    end
    local doors = __TS__New(Set)
    local ____self_foot_index_56 = self.foot[h.i + 1]
    ____self_foot_index_56[#____self_foot_index_56 + 1] = {x0 - 1.7, z0 - 1.7, x1 + 1.7, z1 + 1.7}
    do
        local f = 0
        while f < floors do
            local yb = base + f * H
            do
                local s = 0
                while s < 4 do
                    local len = (if s % 2 == 0 then w else d)
                    local ops = {}
                    if f == 0 and (s == doorSide or floors < 3 and s == (doorSide + 2) % 4 and __bit.truthy(rng:chance(0.5))) then
                        ops[#ops + 1] = {
                            c = len * rng:range(0.35, 0.65),
                            w = (if style == "hlm" then 2.4 else 1.8),
                            y0 = 0,
                            y1 = 2.6
                        }
                        doors:add(s)
                    end
                    if f > 0 and s == stairSide(f) then
                        ops[#ops + 1] = {c = len - 1.6, w = 1.8, y0 = 0, y1 = 2.6}
                    end
                    local nw = math.floor(len / 4.5)
                    do
                        local k = 0
                        while k < nw do
                            local c = (k + 0.5) * len / nw
                            if __TS__ArraySome(
                                ops,
                                function(____, o) return math.abs(o.c - c) < 2.2 end
                            ) then
                                k = k + 1
                                continue
                            end
                            if __bit.truthy(rng:chance((if __bit.truthy(ruin) then 0.5 else 0.75))) then
                                ops[#ops + 1] = {c = c, w = 1.3, y0 = 1.1, y1 = 2.3}
                            end
                            k = k + 1
                        end
                    end
                    local topH = H
                    if __bit.truthy(ruin) then
                        if __bit.truthy(rng:chance(0.18)) then
                            s = s + 1
                            continue
                        end
                        topH = (if __bit.truthy(rng:chance(0.35)) then rng:range(1, 2) else rng:range(2.4, H))
                    end
                    self:_wall(
                        h,
                        s,
                        x0,
                        x1,
                        z0,
                        z1,
                        len,
                        t,
                        yb,
                        yb + topH,
                        ops,
                        wall,
                        WV
                    )
                    if not __bit.truthy(ruin) then
                        self:_trims(
                            h,
                            s,
                            x0,
                            x1,
                            z0,
                            z1,
                            t,
                            len,
                            yb,
                            ops,
                            style,
                            trimC,
                            roof,
                            o,
                            shutters and not (f + 1 < floors and stairSide(f + 1) == s)
                        )
                    end
                    local hasStair = false
                    do
                        local k = 1
                        while k < floors do
                            if stairSide(k) == s then
                                hasStair = true
                            end
                            k = k + 1
                        end
                    end
                    if style == "hlm" and f > 0 and not hasStair then
                        for ____, o in ipairs(ops) do
                            if o.w > 1.5 or __bit.truthy(rng:chance(0.4)) then
                                continue
                            end
                            local b = self:_segBox(
                                s,
                                x0,
                                x1,
                                z0,
                                z1,
                                t,
                                o.c - 0.9,
                                o.c + 0.9,
                                yb,
                                yb + 0.12
                            )
                            local nx = (if s == 1 then 1 else (if s == 3 then -1 else 0))
                            local nz = (if s == 0 then -1 else (if s == 2 then 1 else 0))
                            local ox = nx * 0.75
                            local oz = nz * 0.75
                            local bx0 = math.min(b[1], b[1] + ox)
                            local bx1 = math.max(b[4], b[4] + ox)
                            local bz0 = math.min(b[3], b[3] + oz)
                            local bz1 = math.max(b[6], b[6] + oz)
                            self:_box(
                                h,
                                bx0,
                                yb - 0.1,
                                bz0,
                                bx1,
                                yb + 0.08,
                                bz1,
                                "#cfc8dc",
                                {noCol = true, m = "trim", o = o}
                            )
                            local rx0 = (if nx > 0 then bx1 - 0.08 else (if nx < 0 then bx0 else bx0))
                            local rx1 = (if nx > 0 then bx1 else (if nx < 0 then bx0 + 0.08 else bx1))
                            local rz0 = (if nz > 0 then bz1 - 0.08 else (if nz < 0 then bz0 else bz0))
                            local rz1 = (if nz > 0 then bz1 else (if nz < 0 then bz0 + 0.08 else bz1))
                            self:_box(
                                h,
                                rx0,
                                yb + 0.08,
                                rz0,
                                rx1,
                                yb + 0.95,
                                rz1,
                                rng:pick(ROOFS),
                                {noCol = true, m = "metal", o = o}
                            )
                        end
                    end
                    s = s + 1
                end
            end
            if f > 0 then
                self:_box(
                    h,
                    x0 + t,
                    yb - 0.3,
                    z0 + t,
                    x1 - t,
                    yb,
                    z1 - t,
                    "#cbbfd9",
                    {m = (if style == "hlm" then "floorT" else (if style == "temple" then "floorS" else "floor")), o = o}
                )
                self:_stairs(
                    h,
                    stairSide(f),
                    x0,
                    x1,
                    z0,
                    z1,
                    (if stairSide(f) % 2 == 0 then w else d),
                    base,
                    base + (f - 1) * H,
                    yb,
                    wall,
                    {m = set, o = o}
                )
                if not __bit.truthy(ruin) then
                    do
                        local s = 0
                        while s < 4 do
                            local len = (if s % 2 == 0 then w else d)
                            local b = self:_extBox(
                                s,
                                x0,
                                x1,
                                z0,
                                z1,
                                t,
                                -0.12,
                                len + 0.12,
                                yb - 0.26,
                                yb,
                                0.1,
                                0.02
                            )
                            self:_box(
                                h,
                                b[1],
                                b[2],
                                b[3],
                                b[4],
                                b[5],
                                b[6],
                                trimC,
                                {noCol = true, m = (if style == "temple" then "stone" else (if style == "cabin" then "wood" else "trim")), o = o}
                            )
                            s = s + 1
                        end
                    end
                end
            end
            local blocked = {}
            if __bit.truthy(rng:chance((if f == 0 then 0.55 else 0.35))) then
                local sides = __TS__ArrayFilter(
                    {0, 1, 2, 3},
                    function(____, s) return (if f == 0 then not doors:has(s) else s ~= stairSide(f)) end
                )
                local s = rng:pick(sides)
                local len = (if s % 2 == 0 then w else d)
                local c = math.max(
                    1.3,
                    math.min(len - 1.3, len * (if __bit.truthy(rng:chance(0.5)) then 0.24 else 0.76))
                )
                local o = t + 0.5
                local x
                local z
                local ry
                local nx = 0
                local nz = 0
                if s == 0 then
                    x = x0 + c
                    z = z0 + o
                    ry = math.pi
                    nz = 1
                elseif s == 1 then
                    x = x1 - o
                    z = z0 + c
                    ry = math.pi / 2
                    nx = -1
                elseif s == 2 then
                    x = x1 - c
                    z = z1 - o
                    ry = 0
                    nz = -1
                else
                    x = x0 + o
                    z = z1 - c
                    ry = -math.pi / 2
                    nx = 1
                end
                self:_crate(
                    h,
                    x,
                    yb,
                    z,
                    ry,
                    x + nx * 1.5,
                    z + nz * 1.5
                )
                blocked[#blocked + 1] = {x, z}
            end
            if f == 0 and __bit.truthy(rng:chance(0.35)) then
                local cx2 = (if __bit.truthy(rng:chance(0.5)) then x0 + t + 0.6 else x1 - t - 0.6)
                local cz2 = (if __bit.truthy(rng:chance(0.5)) then z0 + t + 0.6 else z1 - t - 0.6)
                if not __TS__ArraySome(
                    blocked,
                    function(____, ____bindingPattern0)
                        local bz
                        local bx
                        bx = ____bindingPattern0[1]
                        bz = ____bindingPattern0[2]
                        return __bit.hypot(bx - cx2, bz - cz2) < 1.8
                    end
                ) then
                    self:_prop(
                        h,
                        "barrel",
                        cx2,
                        yb,
                        cz2,
                        rng:range(0, 6.28),
                        4.4,
                        {r = 0.45, h = 1.15},
                        true
                    )
                    blocked[#blocked + 1] = {cx2, cz2}
                end
            end
            local nl = rng:int(1, 2)
            do
                local k = 0
                while k < nl do
                    local lx = 0
                    local lz = 0
                    do
                        local tr = 0
                        while tr < 6 do
                            lx = rng:range(x0 + 1.3, x1 - 1.3)
                            lz = rng:range(z0 + 1.3, z1 - 1.3)
                            if not __TS__ArraySome(
                                blocked,
                                function(____, ____bindingPattern0)
                                    local bz
                                    local bx
                                    bx = ____bindingPattern0[1]
                                    bz = ____bindingPattern0[2]
                                    return __bit.hypot(bx - lx, bz - lz) < 1.5
                                end
                            ) then
                                break
                            end
                            tr = tr + 1
                        end
                    end
                    local ____self_lootSpots_57 = self.lootSpots
                    ____self_lootSpots_57[#____self_lootSpots_57 + 1] = {
                        x = lx,
                        y = yb + 0.05,
                        z = lz,
                        hex = h.i,
                        inside = true
                    }
                    k = k + 1
                end
            end
            f = f + 1
        end
    end
    if not __bit.truthy(ruin) and style == "adobe" then
        local ry = base + floors * H
        self:_box(
            h,
            x0 - 0.15,
            ry,
            z0 - 0.15,
            x1 + 0.15,
            ry + 0.3,
            z1 + 0.15,
            roof,
            {m = "flat", o = o}
        )
        for ____, ____value in ipairs({{x0 - 0.15, z0 - 0.15, x1 + 0.15, z0 + 0.2}, {x0 - 0.15, z1 - 0.2, x1 + 0.15, z1 + 0.15}, {x0 - 0.15, z0 + 0.2, x0 + 0.2, z1 - 0.2}, {x1 - 0.2, z0 + 0.2, x1 + 0.15, z1 - 0.2}}) do
            local a0 = ____value[1]
            local b0 = ____value[2]
            local a1 = ____value[3]
            local b1 = ____value[4]
            self:_box(
                h,
                a0,
                ry + 0.3,
                b0,
                a1,
                ry + 1,
                b1,
                wall,
                {m = set, o = o}
            )
        end
        do
            local k = 0
            while k * 1.6 < w - 0.8 do
                for ____, zz in ipairs({z0, z1}) do
                    local vx = x0 + 0.8 + k * 1.6
                    local s0 = (if zz == z0 then -0.55 else 0.05)
                    self:_box(
                        h,
                        vx - 0.11,
                        ry - 0.42,
                        zz + s0,
                        vx + 0.11,
                        ry - 0.2,
                        zz + s0 + 0.5,
                        "#6e4a32",
                        {noCol = true, m = "wood", o = o}
                    )
                end
                k = k + 1
            end
        end
        if floors > 1 and hv(6) < 0.5 then
            local tx = (if hv(7) < 0.5 then x0 + 1.6 else x1 - 1.6)
            local tz = (if hv(8) < 0.5 then z0 + 1.6 else z1 - 1.6)
            self:_box(
                h,
                tx - 1.1,
                ry + 0.3,
                tz - 1.1,
                tx + 1.1,
                ry + 2.6,
                tz + 1.1,
                wall,
                {m = set, o = o}
            )
            self:_box(
                h,
                tx - 1.3,
                ry + 2.6,
                tz - 1.3,
                tx + 1.3,
                ry + 2.85,
                tz + 1.3,
                trimC,
                {noCol = true, m = "trim", o = o}
            )
        end
    elseif not __bit.truthy(ruin) and style == "hlm" then
        local ry = base + floors * H
        self:_box(
            h,
            x0 - 0.3,
            ry,
            z0 - 0.3,
            x1 + 0.3,
            ry + 0.5,
            z1 + 0.3,
            roof,
            {m = "flat", o = o}
        )
        self:_box(
            h,
            cx - 1.2,
            ry + 0.5,
            cz - 1.2,
            cx + 1.2,
            ry + 2.1,
            cz + 1.2,
            "#a8a2bc",
            {noCol = true, m = "hlm", o = o}
        )
        self:_box(
            h,
            x0 + 1,
            ry + 0.5,
            z0 + 1,
            x0 + 2.4,
            ry + 1.3,
            z0 + 2,
            "#c8c2d8",
            {noCol = true, m = "metal", o = o}
        )
    elseif not __bit.truthy(ruin) then
        local ry = base + floors * H
        self:_box(
            h,
            x0 - 0.5,
            ry,
            z0 - 0.5,
            x1 + 0.5,
            ry + 0.4,
            z1 + 0.5,
            roof,
            {m = "roof", o = o}
        )
        self:_box(
            h,
            x0 - 0.5,
            ry + 0.4,
            z0 - 0.5,
            x1 + 0.5,
            ry + 0.9,
            z0,
            roof,
            {m = "roof", o = o}
        )
        self:_box(
            h,
            x0 - 0.5,
            ry + 0.4,
            z1,
            x1 + 0.5,
            ry + 0.9,
            z1 + 0.5,
            roof,
            {m = "roof", o = o}
        )
        if style == "chalet" then
            self:_box(
                h,
                x0 - 0.45,
                ry + 0.4,
                z0,
                x1 + 0.45,
                ry + 0.62,
                z1,
                "#f2f6ff",
                {noCol = true, m = "snow", o = o}
            )
            self:_box(
                h,
                x0 - 0.6,
                ry + 0.9,
                z0 - 0.6,
                x1 + 0.6,
                ry + 1.12,
                z0 + 0.05,
                "#f2f6ff",
                {noCol = true, m = "snow", o = o}
            )
            self:_box(
                h,
                x0 - 0.6,
                ry + 0.9,
                z1 - 0.05,
                x1 + 0.6,
                ry + 1.12,
                z1 + 0.6,
                "#f2f6ff",
                {noCol = true, m = "snow", o = o}
            )
        end
        if style == "" and hv(3) < 0.55 then
            local chx = (if hv(4) < 0.5 then x0 + 1.4 else x1 - 2.2)
            local chz = (if hv(5) < 0.5 then z0 + 1.4 else z1 - 2.2)
            self:_box(
                h,
                chx,
                ry + 0.4,
                chz,
                chx + 0.8,
                ry + 2,
                chz + 0.8,
                "#e2c4b6",
                {m = "brick", o = o}
            )
            self:_box(
                h,
                chx - 0.08,
                ry + 2,
                chz - 0.08,
                chx + 0.88,
                ry + 2.14,
                chz + 0.88,
                "#e6e0d6",
                {noCol = true, m = "trim", o = o}
            )
        end
    end
end
function World.prototype._segBox(self, s, x0, x1, z0, z1, t, a0, a1, yb, yt)
    repeat
        local ____switch512 = s
        local ____cond512 = ____switch512 == 0
        if ____cond512 then
            return {
                x0 + a0,
                yb,
                z0,
                x0 + a1,
                yt,
                z0 + t
            }
        end
        ____cond512 = ____cond512 or ____switch512 == 1
        if ____cond512 then
            return {
                x1 - t,
                yb,
                z0 + a0,
                x1,
                yt,
                z0 + a1
            }
        end
        ____cond512 = ____cond512 or ____switch512 == 2
        if ____cond512 then
            return {
                x1 - a1,
                yb,
                z1 - t,
                x1 - a0,
                yt,
                z1
            }
        end
        do
            return {
                x0,
                yb,
                z1 - a1,
                x0 + t,
                yt,
                z1 - a0
            }
        end
    until true
end
function World.prototype._extBox(self, s, x0, x1, z0, z1, t, a0, a1, y0, y1, out, inn)
    local b = self:_segBox(
        s,
        x0,
        x1,
        z0,
        z1,
        t,
        a0,
        a1,
        y0,
        y1
    )
    if s == 0 then
        b[3] = z0 - out
        b[6] = z0 + inn
    elseif s == 1 then
        b[1] = x1 - inn
        b[4] = x1 + out
    elseif s == 2 then
        b[3] = z1 - inn
        b[6] = z1 + out
    else
        b[1] = x0 - out
        b[4] = x0 + inn
    end
    return b
end
function World.prototype._trims(self, h, s, x0, x1, z0, z1, t, len, yb, ops, style, tc, roof, o, shutters)
    local V = {noCol = true, m = (if style == "temple" then "stone" else (if style == "cabin" then "wood" else "trim")), o = o}
    local SH = {noCol = true, m = "shutter", o = o}
    local function B(a0, a1, y0, y1, out, inn, c, v)
        if c == nil then
            c = tc
        end
        if v == nil then
            v = V
        end
        local b = self:_extBox(
            s,
            x0,
            x1,
            z0,
            z1,
            t,
            a0,
            a1,
            y0,
            y1,
            out,
            inn
        )
        self:_box(
            h,
            b[1],
            b[2],
            b[3],
            b[4],
            b[5],
            b[6],
            c,
            v
        )
    end
    for ____, op in __TS__Iterator(ops) do
        local a0 = op.c - op.w / 2
        local a1 = op.c + op.w / 2
        local top = yb + op.y1
        B(
            a0 - 0.14,
            a1 + 0.14,
            top - 0.04,
            top + 0.2,
            0.07,
            0.02
        )
        if op.y0 > 0 then
            local bot = yb + op.y0
            B(
                a0 - 0.1,
                a1 + 0.1,
                bot - 0.1,
                bot + 0.03,
                0.1,
                t + 0.02
            )
            if not __bit.truthy(shutters) then
                continue
            end
            local sw = 0.62
            local function free(b0, b1)
                return b0 > 0.25 and b1 < len - 0.25 and __TS__ArrayEvery(
                    ops,
                    function(____, q) return q == op or b1 < q.c - q.w / 2 - 0.2 or b0 > q.c + q.w / 2 + 0.2 end
                )
            end
            if __bit.truthy(free(a0 - 0.06 - sw, a0 - 0.06)) then
                B(
                    a0 - 0.06 - sw,
                    a0 - 0.06,
                    bot - 0.02,
                    top - 0.02,
                    0.07,
                    0.01,
                    roof,
                    SH
                )
            end
            if __bit.truthy(free(a1 + 0.06, a1 + 0.06 + sw)) then
                B(
                    a1 + 0.06,
                    a1 + 0.06 + sw,
                    bot - 0.02,
                    top - 0.02,
                    0.07,
                    0.01,
                    roof,
                    SH
                )
            end
        else
            B(
                a0 - 0.14,
                a0,
                yb,
                top,
                0.05,
                0.02
            )
            B(
                a1,
                a1 + 0.14,
                yb,
                top,
                0.05,
                0.02
            )
        end
    end
end
function World.prototype._wall(self, h, s, x0, x1, z0, z1, len, t, yb, yt, ops, color, vis)
    __TS__ArraySort(
        ops,
        function(____, a, b) return a.c - b.c end
    )
    local cur = 0
    local function seg(a0, a1, y0, y1)
        if a1 - a0 < 0.05 or y1 - y0 < 0.05 then
            return
        end
        local b = self:_segBox(
            s,
            x0,
            x1,
            z0,
            z1,
            t,
            a0,
            a1,
            y0,
            y1
        )
        self:_box(
            h,
            b[1],
            b[2],
            b[3],
            b[4],
            b[5],
            b[6],
            color,
            vis
        )
    end
    for ____, o in __TS__Iterator(ops) do
        local o0 = math.max(cur, o.c - o.w / 2)
        local o1 = math.min(len, o.c + o.w / 2)
        if o0 > cur then
            seg(cur, o0, yb, yt)
        end
        if o.y0 > 0 then
            seg(
                o0,
                o1,
                yb,
                math.min(yt, yb + o.y0)
            )
        end
        if yb + o.y1 < yt then
            seg(o0, o1, yb + o.y1, yt)
        end
        cur = o1
    end
    if cur < len then
        seg(cur, len, yb, yt)
    end
end
function World.prototype._stairs(self, h, s, x0, x1, z0, z1, len, base, yFrom, yTo, color, vis)
    local n = 8
    local run = 0.8
    local rise = (yTo - yFrom) / n
    local D = 1.3
    local ____end = len - 2.5
    local start = ____end - n * run
    local function sb(a0, a1, yt)
        local b
        repeat
            local ____switch541 = s
            local ____cond541 = ____switch541 == 0
            if ____cond541 then
                b = {
                    x0 + a0,
                    base - 0.2,
                    z0 - D,
                    x0 + a1,
                    yt,
                    z0
                }
                break
            end
            ____cond541 = ____cond541 or ____switch541 == 1
            if ____cond541 then
                b = {
                    x1,
                    base - 0.2,
                    z0 + a0,
                    x1 + D,
                    yt,
                    z0 + a1
                }
                break
            end
            ____cond541 = ____cond541 or ____switch541 == 2
            if ____cond541 then
                b = {
                    x1 - a1,
                    base - 0.2,
                    z1,
                    x1 - a0,
                    yt,
                    z1 + D
                }
                break
            end
            do
                b = {
                    x0 - D,
                    base - 0.2,
                    z1 - a1,
                    x0,
                    yt,
                    z1 - a0
                }
            end
        until true
        self:_box(
            h,
            b[1],
            b[2],
            b[3],
            b[4],
            b[5],
            b[6],
            color,
            vis
        )
    end
    do
        local k = 1
        while k <= n do
            sb(start + (k - 1) * run, start + k * run, yFrom + k * rise)
            k = k + 1
        end
    end
    sb(____end, len - 0.4, yTo)
end
function World.prototype._genUpdrafts(self)
    local rng = __TS__New(
        RNG,
        __bit.bxor(self.seed, 659918)
    )
    local cands = __TS__ArraySlice(
        rng:shuffle(__TS__ArraySlice(__TS__ArrayFilter(
            self.hexes,
            function(____, h) return h.ring > 0 end
        ))),
        0,
        (if self.arena then 2 else 12)
    )
    for ____, h in ipairs(cands) do
        local o = self._occ[h.i + 1]
        local p = o.spot(4, 0.7)
        if not __bit.truthy(p) then
            continue
        end
        local ____o_occ_58 = o.occ
        ____o_occ_58[#____o_occ_58 + 1] = {x = p.x, z = p.z, r = 4}
        local ____self_updrafts_59 = self.updrafts
        ____self_updrafts_59[#____self_updrafts_59 + 1] = {
            x = p.x,
            z = p.z,
            r = 3.4,
            h = 75,
            hex = h.i
        }
    end
    self._occ = nil
end
function World.prototype.applySchedule(self, sc)
    self.schedule = sc
    for ____, p in __TS__Iterator(sc.phases) do
        for ____, i in __TS__Iterator(p.hexes) do
            self.hexes[i + 1].warnAt = p.warn
            self.hexes[i + 1].fallAt = p.fall
        end
    end
end
function World.prototype.addEvent(self, e)
    if not __TS__ArraySome(
        self.events,
        function(____, o) return o.id == e.id end
    ) then
        local ____self_events_60 = self.events
        ____self_events_60[#____self_events_60 + 1] = e
    end
end
function World.prototype.eventIn(self, hex, k, t)
    if t == nil then
        t = self.now
    end
    for ____, e in ipairs(self.events) do
        if e.hex == hex and e.k == k and t >= e.t0 and t < e.t1 then
            return e
        end
    end
    return nil
end
function World.prototype.eventK(self, e, t, ramp)
    if t == nil then
        t = self.now
    end
    if ramp == nil then
        ramp = 8
    end
    if t <= e.t0 or t >= e.t1 then
        return 0
    end
    local k = math.min(1, (t - e.t0) / ramp, (e.t1 - t) / ramp)
    return k * k * (3 - 2 * k)
end
function World.prototype.tideK(self, p)
    if not __bit.truthy(#self.events) then
        return 0
    end
    for ____, e in ipairs(self.events) do
        if e.k == "tide" and e.hex == p.hex then
            local k = self:eventK(e, self.now, 12)
            if k > 0 then
                return k
            end
        end
    end
    return 0
end
function World.prototype.updateHexes(self, t)
    self.now = t
    if __bit.truthy(#self.events) and t > 0 then
        self.events = __TS__ArrayFilter(
            self.events,
            function(____, e) return t < e.t1 + 5 end
        )
    end
    for ____, h in ipairs(self.hexes) do
        if t >= h.fallAt then
            local d = t - h.fallAt
            h.offsetY = -0.5 * 7 * d * d - 0.6 * d
            h.state = (if h.offsetY < -380 then "gone" else "fall")
        elseif t >= h.warnAt then
            h.state = "warn"
            h.offsetY = 0
        else
            h.state = "stable"
            h.offsetY = 0
        end
    end
end
function ____exports.makeSchedule(world, seed, speed)
    if speed == nil then
        speed = 1
    end
    local rng = __TS__New(
        RNG,
        __bit.ushr(
            __bit.bxor(seed, 11259375),
            0
        )
    )
    local inner = __TS__ArrayFilter(
        world.hexes,
        function(____, h) return h.ring <= 1 end
    )
    local fin = rng:pick(inner)
    local others = __TS__ArraySort(
        __TS__ArrayMap(
            __TS__ArrayFilter(
                world.hexes,
                function(____, h) return h ~= fin end
            ),
            function(____, h) return {
                h = h,
                d = __bit.hypot(h.cx - fin.cx, h.cz - fin.cz) + rng:range(0, HEX_R * 0.9)
            } end
        ),
        function(____, a, b) return b.d - a.d end
    )
    local k = 0
    local phases = {}
    for ____, p in ipairs(COLLAPSE_PLAN) do
        phases[#phases + 1] = {
            warn = p.warn * speed,
            fall = p.fall * speed,
            hexes = __TS__ArrayMap(
                __TS__ArraySlice(others, k, k + p.n),
                function(____, o) return o.h.i end
            )
        }
        k = k + p.n
    end
    return {final = fin.i, phases = phases, voidStart = VOID_START * speed}
end
function ____exports.shipPath(seed)
    local rng = __TS__New(
        RNG,
        __bit.ushr(
            __bit.bxor(seed, 21527),
            0
        )
    )
    local ang = rng:range(0, math.pi * 2)
    local off = rng:range(-110, 110)
    local dx = math.cos(ang)
    local dz = math.sin(ang)
    local L = 430
    return {
        x0 = -dz * off - dx * L,
        z0 = dx * off - dz * L,
        dx = dx,
        dz = dz,
        len = 2 * L,
        dur = 2 * L / SHIP.speed
    }
end
function ____exports.shipPos(path, t)
    local d = math.min(
        math.max(t, 0) * SHIP.speed,
        path.len
    )
    return {x = path.x0 + path.dx * d, y = SHIP.y, z = path.z0 + path.dz * d, done = d >= path.len}
end
return ____exports

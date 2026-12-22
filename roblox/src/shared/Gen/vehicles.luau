--!nocheck
--!nolint
--!native
-- Généré par roblox/tools/js2luau.mjs depuis src/vehicles.js : ne pas modifier à la main.
local __bit = require("./jsbit")
local THREE = setmetatable({}, { __index = function(t, k) local c = { prototype = {} } c.prototype.__index = c.prototype c.prototype.____constructor = function() end rawset(t, k, c) return c end })
local ____lualib = require("./lualib_bundle")
local __TS__Iterator = ____lualib.__TS__Iterator
local __TS__Number = ____lualib.__TS__Number
local __TS__ArrayEvery = ____lualib.__TS__ArrayEvery
local Map = ____lualib.Map
local __TS__New = ____lualib.__TS__New
local __TS__ObjectAssign = ____lualib.__TS__ObjectAssign
local ____exports = {}
local groundUnder, blocked, stepHeli, angDiff, clamp
local ____world_2Ejs = require("./world")
local TIDE_H = ____world_2Ejs.TIDE_H
local TIDE_R = ____world_2Ejs.TIDE_R
local rampTop = ____world_2Ejs.rampTop
function groundUnder(world, x, z, maxY, r)
    local g = world:groundAt(x, z)
    for ____, c in ipairs(world:query(x, z, r)) do
        if c.type == "ramp" then
            local o = world.hexes[c.hex + 1].offsetY
            local tp = rampTop(c, x, z, r * 0.3)
            if tp ~= nil and tp + o <= maxY and tp + o > g then
                g = tp + o
            end
            continue
        end
        local top = c.maxY + world.hexes[c.hex + 1].offsetY
        if top > maxY or top <= g then
            continue
        end
        local inside = (if c.type == "box" then x > c.minX - r * 0.5 and x < c.maxX + r * 0.5 and z > c.minZ - r * 0.5 and z < c.maxZ + r * 0.5 else (x - c.x) ^ 2 + (z - c.z) ^ 2 < (c.r + r * 0.5) ^ 2)
        if inside then
            g = top
        end
    end
    return g
end
function blocked(world, x, z, r, y0, y1)
    for ____, c in ipairs(world:query(x, z, r)) do
        local o = world.hexes[c.hex + 1].offsetY
        if c.type == "ramp" then
            local tp = rampTop(c, x, z, r * 0.5)
            if tp ~= nil and tp + o > y0 and c.minY + o < y1 then
                return true
            end
            continue
        end
        if c.maxY + o <= y0 or c.minY + o >= y1 then
            continue
        end
        if c.type == "box" then
            local cx = clamp(x, c.minX, c.maxX)
            local cz = clamp(z, c.minZ, c.maxZ)
            if (x - cx) ^ 2 + (z - cz) ^ 2 < r * r then
                return true
            end
        elseif (x - c.x) ^ 2 + (z - c.z) ^ 2 < (c.r + r) ^ 2 then
            return true
        end
    end
    return false
end
function stepHeli(world, v, inp, dt, ev)
    local S = ____exports.VEH.heli
    local piloted = not not __bit.truthy(inp.piloted)
    v.rotor = clamp(v.rotor + (if piloted then dt / 1.8 else __TS__Number(-dt) / 3), 0, 1)
    local lift = v.rotor > 0.75
    local gy = groundUnder(
        world,
        v.x,
        v.z,
        v.y + 1.2,
        1.6
    )
    local landed = gy > -math.huge and v.y <= gy + 0.05
    if piloted then
        v.yaw = v.yaw + angDiff(v.yaw, inp.aimYaw) * math.min(1, dt * 2.6)
    end
    local fx = -math.sin(v.yaw)
    local fz = -math.cos(v.yaw)
    local rx = math.cos(v.yaw)
    local rz = -math.sin(v.yaw)
    local tvx = 0
    local tvz = 0
    local tvy = -9
    if lift then
        tvx = fx * inp.thr * S.max + rx * inp.steer * S.max * 0.5
        tvz = fz * inp.thr * S.max + rz * inp.steer * S.max * 0.5
        tvy = (if __bit.truthy(inp.up) then 11 else 0) - (if __bit.truthy(inp.down) then 11 else 0)
        if landed and not __bit.truthy(inp.up) then
            tvx = 0
            tvz = 0
        end
    end
    local k = 1 - math.exp(-1.5 * dt)
    v.vx = v.vx + (tvx - v.vx) * k
    v.vz = v.vz + (tvz - v.vz) * k
    v.vy = v.vy + (tvy - v.vy) * (if lift then 1 - math.exp(-2.5 * dt) else 1 - math.exp(-1.2 * dt))
    local nx = v.x + v.vx * dt
    local nz = v.z + v.vz * dt
    if blocked(
        world,
        nx,
        nz,
        S.r,
        v.y + 0.3,
        v.y + 2.6
    ) then
        ev.hit = __bit.hypot(v.vx, v.vz)
        v.vx = v.vx * -0.3
        v.vz = v.vz * -0.3
    else
        v.x = nx
        v.z = nz
    end
    v.y = v.y + v.vy * dt
    local g2 = groundUnder(
        world,
        v.x,
        v.z,
        v.y + 1.2,
        1.6
    )
    if g2 > -math.huge and v.y < g2 then
        if v.vy < -8 then
            ev.land = __TS__Number(-v.vy)
        end
        v.y = g2
        v.vy = math.max(0, v.vy)
    end
    if v.y > S.ceil then
        v.y = S.ceil
        v.vy = math.min(0, v.vy)
    end
    if v.y < -400 then
        v.y = -400
    end
    local fs = v.vx * fx + v.vz * fz
    local ss = v.vx * rx + v.vz * rz
    v.pitch = v.pitch + (-fs / S.max * 0.28 - v.pitch) * math.min(1, dt * 3)
    v.roll = v.roll + (-ss / S.max * 0.35 - v.roll) * math.min(1, dt * 3)
    v.spd = __bit.hypot(v.vx, v.vz)
    return ev
end
____exports.VEH = __bit.obj(
    {
        car = __bit.obj({
            name = "Voiture",
            verb = "Conduire la voiture",
            icon = "🚙",
            r = 1.25,
            half = 1.05,
            max = 30,
            rev = 9,
            acc = 12,
            brake = 24,
            turn = 1.75,
            seat = {-0.42, 0.3, 0.15},
            cam = 8,
            camY = 2.7,
            sit = true
        }, {
            "name",
            "verb",
            "icon",
            "r",
            "half",
            "max",
            "rev",
            "acc",
            "brake",
            "turn",
            "seat",
            "cam",
            "camY",
            "sit"
        }),
        boat = __bit.obj({
            name = "Bateau",
            verb = "Piloter le bateau",
            icon = "🚤",
            r = 1.2,
            half = 1.1,
            max = 31,
            rev = 7,
            acc = 11,
            brake = 13,
            turn = 1.45,
            seat = {0, 0.6, 0.35},
            cam = 7.5,
            camY = 2.4,
            sit = false
        }, {
            "name",
            "verb",
            "icon",
            "r",
            "half",
            "max",
            "rev",
            "acc",
            "brake",
            "turn",
            "seat",
            "cam",
            "camY",
            "sit"
        }),
        heli = __bit.obj({
            name = "Hélicoptère",
            verb = "Piloter l'hélicoptère",
            icon = "🚁",
            r = 1.9,
            half = 0,
            max = 34,
            rev = 0,
            acc = 0,
            brake = 0,
            turn = 0,
            seat = {0, 0.4, -0.55},
            cam = 11,
            camY = 3.2,
            sit = true,
            ceil = 165
        }, {
            "name",
            "verb",
            "icon",
            "r",
            "half",
            "max",
            "rev",
            "acc",
            "brake",
            "turn",
            "seat",
            "cam",
            "camY",
            "sit",
            "ceil"
        })
    },
    {"car", "boat", "heli"}
)
____exports.VEH_KEYS = __bit.keys(____exports.VEH)
angDiff = function(a, b)
    local d = (b - a) % (math.pi * 2)
    if d > math.pi then
        d = d - math.pi * 2
    end
    if d < -math.pi then
        d = d + math.pi * 2
    end
    return d
end
clamp = function(v, a, b) return (if v < a then a else (if v > b then b else v)) end
function ____exports.newVehicle(id, k, x, y, z, yaw)
    return {
        id = id,
        k = k,
        x = x,
        y = y,
        z = z,
        yaw = yaw or 0,
        pitch = 0,
        roll = 0,
        spd = 0,
        vx = 0,
        vy = 0,
        vz = 0,
        air = false,
        rotor = 0,
        driver = 0
    }
end
function ____exports.waterSurface(world, x, z)
    for ____, p in __TS__Iterator(world.ponds) do
        if p.kind == 2 then
            continue
        end
        local dx = x - p.x
        local dz = z - p.z
        local tk = (if __bit.truthy(p.big) and __bit.truthy(world.tideK) then world:tideK(p) else 0)
        local R = p.r * (1 + TIDE_R * tk)
        if dx * dx + dz * dz > R * R then
            continue
        end
        local hx = world.hexes[p.hex + 1]
        if hx.state == "gone" then
            return nil
        end
        return p.y + hx.offsetY + TIDE_H * tk
    end
    return nil
end
function ____exports.stepVehicle(world, v, inp, dt)
    local S = ____exports.VEH[v.k]
    local ev = {}
    if v.k == "heli" then
        return stepHeli(
            world,
            v,
            inp,
            dt,
            ev
        )
    end
    local boat = v.k == "boat"
    local t = inp.thr
    local wet = not boat and world:waterDepth(v.x, v.z, v.y) > 0.6
    local afloat = boat and ____exports.waterSurface(world, v.x, v.z) ~= nil
    local grip = (if boat then afloat else not __bit.truthy(v.air))
    if grip then
        if t > 0.05 then
            v.spd = v.spd + (if v.spd < -0.5 then S.brake else S.acc) * t * dt
        elseif t < -0.05 then
            v.spd = v.spd - (if v.spd > 0.5 then S.brake else S.acc * 0.6) * __TS__Number(-t) * dt
        else
            v.spd = v.spd * math.exp(-(if boat then 0.5 else 0.8) * dt)
        end
        if math.abs(v.spd) < 0.15 and math.abs(t) < 0.05 then
            v.spd = 0
        end
        if not boat then
            v.spd = v.spd - math.sin(v.pitch) * 9 * dt
        end
        if v.boost > 0 then
            v.boost = v.boost - dt
            if t > -0.05 then
                v.spd = math.max(v.spd, 6) + 30 * dt
            end
        end
        v.spd = clamp(
            v.spd,
            __TS__Number(-S.rev),
            (if wet then 6 else (if v.boost > 0 or v.spd > S.max then math.max(
                S.max,
                math.min(S.max * 1.5, v.spd)
            ) else S.max))
        )
        if not (v.boost > 0) and v.spd > S.max then
            v.spd = math.max(S.max, v.spd - (9 + S.acc) * dt)
        end
        v.yaw = v.yaw - inp.steer * S.turn * clamp(v.spd / 7, -1, 1) * dt
    end
    if boat and not afloat then
        v.spd = v.spd * math.exp(-4 * dt)
    end
    local fx = -math.sin(v.yaw)
    local fz = -math.cos(v.yaw)
    local dist = v.spd * dt
    local n = math.max(
        1,
        math.ceil(math.abs(dist) / 0.45)
    )
    do
        local i = 0
        while i < n do
            local nx = v.x + fx * dist / n
            local nz = v.z + fz * dist / n
            local s = (function(__t) return (if __bit.truthy(__t) then __t else 1) end)(__bit.sign(dist))
            local px = nx + fx * S.half * s
            local pz = nz + fz * S.half * s
            local stop = blocked(
                world,
                px,
                pz,
                S.r * 0.85,
                v.y + 0.55,
                v.y + 1.9
            )
            if not stop and not boat then
                local g = world:groundAt(px, pz)
                if g - v.y > 1.1 then
                    stop = true
                end
            end
            if not stop and boat and afloat then
                local w = ____exports.waterSurface(world, px, pz)
                if w == nil or w - world:groundAt(px, pz) < 0.45 then
                    stop = true
                end
            end
            if stop then
                ev.hit = math.abs(v.spd)
                v.spd = v.spd * -0.25
                break
            end
            v.x = nx
            v.z = nz
            i = i + 1
        end
    end
    if boat then
        local w = ____exports.waterSurface(world, v.x, v.z)
        if w ~= nil then
            local g = w + 0.02
            if v.y > g + 0.05 then
                v.vy = v.vy - 20 * dt
                v.y = v.y + v.vy * dt
                if v.y <= g then
                    ev.splash = __TS__Number(-v.vy)
                    v.y = g
                    v.vy = 0
                end
            else
                v.y = v.y + (g - v.y) * math.min(1, dt * 8)
                v.vy = 0
            end
            v.air = false
            v.pitch = v.pitch + (__TS__Number(-v.spd) / S.max * 0.09 - v.pitch) * math.min(1, dt * 3)
            v.roll = v.roll + (__TS__Number(-inp.steer) * clamp(v.spd / S.max, -1, 1) * 0.12 - v.roll) * math.min(1, dt * 3)
            return ev
        end
    end
    local gy = groundUnder(
        world,
        v.x,
        v.z,
        v.y + 0.9,
        1.2
    )
    if __bit.truthy(v.air) or gy == -math.huge or v.y - gy > 0.7 then
        if not __bit.truthy(v.air) then
            v.air = true
        end
        v.vy = v.vy - 24 * dt
        v.y = v.y + v.vy * dt
        if gy > -math.huge and v.y <= gy then
            ev.land = __TS__Number(-v.vy)
            v.y = gy
            v.vy = 0
            v.air = false
        end
        if v.y < -400 then
            v.y = -400
        end
    else
        local vy = (gy - v.y) / math.max(dt, 0.001)
        v.vy = (if vy > 0 then math.min(vy, 14) else 0)
        v.y = gy
    end
    if not __bit.truthy(v.air) then
        local sx = math.cos(v.yaw)
        local sz = -math.sin(v.yaw)
        local hf = world:groundAt(v.x + fx * 1.3, v.z + fz * 1.3)
        local hb = world:groundAt(v.x - fx * 1.3, v.z - fz * 1.3)
        local hr = world:groundAt(v.x + sx * 0.9, v.z + sz * 0.9)
        local hl = world:groundAt(v.x - sx * 0.9, v.z - sz * 0.9)
        if __TS__ArrayEvery(
            {hf, hb, hr, hl},
            function(____, x) return __bit.isFinite(x) end
        ) then
            local p = math.atan2(hf - hb, 2.6)
            local r = math.atan2(hr - hl, 1.8)
            v.pitch = v.pitch + (clamp(p, -0.7, 0.7) - v.pitch) * math.min(1, dt * 10)
            v.roll = v.roll + (clamp(r, -0.6, 0.6) - v.roll) * math.min(1, dt * 10)
        end
    end
    return ev
end
function ____exports.seatPos(v, out)
    if out == nil then
        out = {}
    end
    local S = ____exports.VEH[v.k]
    local sx, sy, sz = table.unpack(S.seat, 1, 3)
    local c = math.cos(v.yaw)
    local s = math.sin(v.yaw)
    out.x = v.x + sx * c + sz * s
    out.z = v.z - sx * s + sz * c
    out.y = v.y + sy
    return out
end
function ____exports.exitPos(world, v)
    local S = ____exports.VEH[v.k]
    for ____, side in ipairs({1, -1}) do
        local d = (S.r + 1.1) * side
        local x = v.x - math.cos(v.yaw) * d
        local z = v.z + math.sin(v.yaw) * d
        local g = world:groundAt(x, z)
        if g > -math.huge and math.abs(g - v.y) < 3 and not blocked(
            world,
            x,
            z,
            0.5,
            g + 0.3,
            g + 1.8
        ) then
            return {x = x, y = g + 0.05, z = z}
        end
    end
    return {x = v.x, y = v.y + 2.2, z = v.z}
end
function ____exports.restY(world, v)
    if v.k == "boat" then
        local w = ____exports.waterSurface(world, v.x, v.z)
        if w ~= nil then
            return w + 0.02
        end
    end
    return groundUnder(
        world,
        v.x,
        v.z,
        v.y + 0.9,
        1.2
    )
end
local MAT = __TS__New(Map)
local function lam(c, o)
    if o == nil then
        o = {}
    end
    local k = __bit.str(c) .. JSON:stringify(o)
    if not MAT:has(k) then
        MAT:set(
            k,
            __TS__New(
                THREE.MeshLambertMaterial,
                __TS__ObjectAssign({color = c, flatShading = true}, o)
            )
        )
    end
    return MAT:get(k)
end
local function box(w, h, d, x, y, z, c, o)
    local m = __TS__New(
        THREE.Mesh,
        __TS__New(THREE.BoxGeometry, w, h, d),
        lam(c, o)
    )
    m.position.set(x, y, z)
    m.castShadow = true
    return m
end
local function cyl(r1, r2, h, x, y, z, c, seg)
    if seg == nil then
        seg = 10
    end
    local m = __TS__New(
        THREE.Mesh,
        __TS__New(
            THREE.CylinderGeometry,
            r1,
            r2,
            h,
            seg
        ),
        lam(c)
    )
    m.position.set(x, y, z)
    m.castShadow = true
    return m
end
local function fromGLB(name, len)
    local g = getModel(name)
    if not __bit.truthy(g) then
        return nil
    end
    local s = g.scene.clone(true)
    s.traverse(function(o)
        if __bit.truthy(o.isMesh) then
            local m = o.material
            o.material = __TS__New(THREE.MeshLambertMaterial, {color = m.color, map = m.map or nil})
            o.castShadow = true
        end
    end)
    local b = __TS__New(THREE.Box3).setFromObject(s)
    local sz = b.getSize(__TS__New(THREE.Vector3))
    local c = b.getCenter(__TS__New(THREE.Vector3))
    local k = len / math.max(sz.x, sz.z)
    s.scale.setScalar(k)
    s.position.set(
        __TS__Number(-c.x) * k,
        __TS__Number(-b.min.y) * k,
        __TS__Number(-c.z) * k
    )
    local wrap = __TS__New(THREE.Group)
    wrap.add(s)
    if sz.x > sz.z then
        wrap.rotation.y = math.pi / 2
    else
        wrap.rotation.y = math.pi
    end
    return wrap
end
local CARS = {"suv", "sedan", "suv_luxury"}
local function carModel(id)
    local g = __TS__New(THREE.Group)
    local real = fromGLB(
        CARS[__bit.bor(id, 0) % #CARS + 1],
        4.3
    ) or fromGLB("suv", 4.3)
    if __bit.truthy(real) then
        g.add(real)
        return g
    end
    g.add(
        box(
            2,
            0.7,
            4.2,
            0,
            0.75,
            0,
            "#e8573c"
        ),
        box(
            1.8,
            0.7,
            2.2,
            0,
            1.45,
            0.3,
            "#2b2440"
        ),
        box(
            1.84,
            0.12,
            2.3,
            0,
            1.85,
            0.3,
            "#e8573c"
        )
    )
    for ____, ____value in ipairs({{-0.95, -1.3}, {0.95, -1.3}, {-0.95, 1.3}, {0.95, 1.3}}) do
        local x = ____value[1]
        local z = ____value[2]
        local w = cyl(
            0.42,
            0.42,
            0.32,
            x,
            0.42,
            z,
            "#222",
            12
        )
        w.rotation.z = math.pi / 2
        g.add(w)
    end
    return g
end
local function boatModel()
    local g = __TS__New(THREE.Group)
    local sh = __TS__New(THREE.Shape)
    sh.moveTo(0, -2.6)
    sh.lineTo(0.95, -1.2)
    sh.lineTo(1.05, 1.6)
    sh.lineTo(-1.05, 1.6)
    sh.lineTo(-0.95, -1.2)
    sh.closePath()
    local geo = __TS__New(THREE.ExtrudeGeometry, sh, {depth = 0.75, bevelEnabled = false})
    geo.rotateX(math.pi / 2)
    geo.translate(0, 0.55, 0)
    local hull = __TS__New(
        THREE.Mesh,
        geo,
        lam("#f4f1ea")
    )
    hull.castShadow = true
    g.add(hull)
    local stripe = __TS__New(
        THREE.Mesh,
        geo.clone(),
        lam("#ff7a3c")
    )
    stripe.scale.set(1.03, 0.25, 1.02)
    stripe.position.y = 0.2
    g.add(stripe)
    g.add(box(
        1.7,
        0.08,
        2.6,
        0,
        0.56,
        0.15,
        "#c9a27a"
    ))
    g.add(
        box(
            0.9,
            0.5,
            0.5,
            0,
            0.8,
            -0.5,
            "#3b8fd9"
        ),
        box(
            0.86,
            0.4,
            0.06,
            0,
            1.2,
            -0.72,
            "#9fe8ff",
            {transparent = true, opacity = 0.6}
        )
    )
    g.add(box(
        1.2,
        0.35,
        0.55,
        0,
        0.75,
        0.95,
        "#3b8fd9"
    ))
    g.add(
        box(
            0.36,
            0.7,
            0.36,
            0,
            0.65,
            1.78,
            "#2b2440"
        ),
        box(
            0.14,
            0.5,
            0.14,
            0,
            0.2,
            1.8,
            "#2b2440"
        )
    )
    return g
end
local function heliModel()
    local g = __TS__New(THREE.Group)
    local body = __TS__New(
        THREE.Mesh,
        __TS__New(THREE.SphereGeometry, 1, 10, 8),
        lam("#ffcf3d")
    )
    body.scale.set(1.15, 1, 1.7)
    body.position.set(0, 1.25, 0)
    body.castShadow = true
    g.add(body)
    local glass = __TS__New(
        THREE.Mesh,
        __TS__New(
            THREE.SphereGeometry,
            1,
            10,
            8,
            0,
            math.pi * 2,
            0,
            math.pi / 2.2
        ),
        lam("#7fd8ff", {transparent = true, opacity = 0.65})
    )
    glass.scale.set(1, 0.85, 1.1)
    glass.rotation.x = -math.pi / 2.4
    glass.position.set(0, 1.35, -0.75)
    g.add(glass)
    g.add(
        box(
            0.45,
            0.45,
            3.6,
            0,
            1.45,
            2.9,
            "#ffcf3d"
        ),
        box(
            0.12,
            1.1,
            0.7,
            0,
            2,
            4.55,
            "#e85a8a"
        ),
        box(
            1.4,
            0.1,
            0.5,
            0,
            1.55,
            4.4,
            "#e85a8a"
        )
    )
    g.add(
        box(
            2.2,
            0.14,
            0.14,
            0,
            0.12,
            -0.8,
            "#2b2440"
        ),
        box(
            2.2,
            0.14,
            0.14,
            0,
            0.12,
            0.8,
            "#2b2440"
        )
    )
    for ____, x in ipairs({-1.05, 1.05}) do
        g.add(box(
            0.12,
            0.12,
            2.6,
            x,
            0.07,
            0,
            "#2b2440"
        ))
    end
    g.add(cyl(
        0.12,
        0.12,
        0.5,
        0,
        2.4,
        0,
        "#2b2440",
        8
    ))
    local rotor = __TS__New(THREE.Group)
    rotor.position.set(0, 2.68, 0)
    do
        local i = 0
        while i < 4 do
            local b = box(
                0.32,
                0.05,
                4.4,
                0,
                0,
                2.2,
                "#3a3352"
            )
            local p = __TS__New(THREE.Group)
            p.rotation.y = i * math.pi / 2
            p.add(b)
            rotor.add(p)
            i = i + 1
        end
    end
    g.add(rotor)
    local tail = __TS__New(THREE.Group)
    tail.position.set(0.28, 2.05, 4.6)
    do
        local i = 0
        while i < 2 do
            local b = box(
                0.05,
                1.1,
                0.16,
                0,
                0,
                0,
                "#3a3352"
            )
            b.rotation.x = i * math.pi / 2
            tail.add(b)
            i = i + 1
        end
    end
    g.add(tail)
    g.userData.rotor = rotor
    g.userData.tail = tail
    return g
end
function ____exports.makeVehicleMesh(k, id)
    local inner = (if k == "car" then carModel(id) else (if k == "boat" then boatModel() else heliModel()))
    local g = __TS__New(THREE.Group)
    g.add(inner)
    g.userData.inner = inner
    g.userData.rotor = inner.userData.rotor
    g.userData.tail = inner.userData.tail
    g.traverse(function(o)
        if __bit.truthy(o.isMesh) then
            o.castShadow = true
            o.receiveShadow = true
        end
    end)
    return g
end
local _e = __TS__New(
    THREE.Euler,
    0,
    0,
    0,
    "YXZ"
)
function ____exports.poseVehicleMesh(m, v, dt, t)
    m.position.set(v.x, v.y, v.z)
    _e.set(v.pitch, v.yaw, v.roll)
    m.quaternion.setFromEuler(_e)
    if v.k == "boat" and not __bit.truthy(v.air) then
        local ____m_position_0, ____y_1 = m.position, "y"
        ____m_position_0[____y_1] = ____m_position_0[____y_1] + math.sin(t * 1.7 + v.id) * 0.05
    end
    if __bit.truthy(m.userData.rotor) then
        local sp = (v.rotor or 0) * 26 * dt
        local ____m_userData_rotor_rotation_2, ____y_3 = m.userData.rotor.rotation, "y"
        ____m_userData_rotor_rotation_2[____y_3] = ____m_userData_rotor_rotation_2[____y_3] + sp
        local ____m_userData_tail_rotation_4, ____x_5 = m.userData.tail.rotation, "x"
        ____m_userData_tail_rotation_4[____x_5] = ____m_userData_tail_rotation_4[____x_5] + sp * 1.4
    end
end
return ____exports

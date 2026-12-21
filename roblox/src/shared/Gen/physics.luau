--!nocheck
--!nolint
--!native
-- Généré par roblox/tools/js2luau.mjs depuis src/physics.js : ne pas modifier à la main.
local __bit = require("./jsbit")
local ____lualib = require("./lualib_bundle")
local __TS__Number = ____lualib.__TS__Number
local ____exports = {}
local ____config_2Ejs = require("./config")
local P = ____config_2Ejs.P
local GRAPPLE = ____config_2Ejs.GRAPPLE
local ____world_2Ejs = require("./world")
local rampTop = ____world_2Ejs.rampTop
function ____exports.makeBody(x, y, z)
    if x == nil then
        x = 0
    end
    if y == nil then
        y = 0
    end
    if z == nil then
        z = 0
    end
    return {
        x = x,
        y = y,
        z = z,
        vx = 0,
        vy = 0,
        vz = 0,
        yaw = 0,
        pitch = 0,
        onGround = false,
        crouch = false,
        slide = 0,
        mode = "walk",
        h = P.height,
        r = P.radius,
        gp = nil,
        gt = 0,
        airT = 0,
        updraft = false
    }
end
local function groundHeight(world, x, z, maxY, r)
    local g = world:groundAt(x, z)
    local cols = world:query(x, z, r + 0.1)
    local rr = r * 0.85
    for ____, c in ipairs(cols) do
        local o = world.hexes[c.hex + 1].offsetY
        if c.type == "ramp" then
            local tp = rampTop(c, x, z, rr * 0.5)
            if tp ~= nil and tp + o <= maxY and tp + o > g then
                g = tp + o
            end
            continue
        end
        local top = c.maxY + o
        if top > maxY or top <= g then
            continue
        end
        if c.type == "box" then
            local cx = math.max(
                c.minX,
                math.min(x, c.maxX)
            )
            local cz = math.max(
                c.minZ,
                math.min(z, c.maxZ)
            )
            if (x - cx) ^ 2 + (z - cz) ^ 2 < rr * rr then
                g = top
            end
        elseif (x - c.x) ^ 2 + (z - c.z) ^ 2 < (c.r + rr) ^ 2 then
            g = top
        end
    end
    return g
end
local function ceilingHeight(world, x, z, fromY, r)
    local ceil = math.huge
    local cols = world:query(x, z, r + 0.1)
    local rr = r * 0.85
    for ____, c in ipairs(cols) do
        if c.type == "ramp" then
            continue
        end
        local o = world.hexes[c.hex + 1].offsetY
        local bot = c.minY + o
        if bot < fromY or bot >= ceil then
            continue
        end
        if c.type == "box" then
            local cx = math.max(
                c.minX,
                math.min(x, c.maxX)
            )
            local cz = math.max(
                c.minZ,
                math.min(z, c.maxZ)
            )
            if (x - cx) ^ 2 + (z - cz) ^ 2 < rr * rr then
                ceil = bot
            end
        elseif (x - c.x) ^ 2 + (z - c.z) ^ 2 < (c.r + rr) ^ 2 then
            ceil = bot
        end
    end
    return ceil
end
local function pushOut(world, s)
    local r = s.r
    local cols = world:query(s.x, s.z, r + 0.2)
    for ____, c in ipairs(cols) do
        local o = world.hexes[c.hex + 1].offsetY
        if c.type == "ramp" then
            local tp = rampTop(c, s.x, s.z, r * 0.6)
            if tp == nil or tp + o <= s.y + P.step or c.minY + o >= s.y + s.h or rampTop(c, s.x, s.z) ~= nil then
                continue
            end
            local dx = s.x - c.x
            local dz = s.z - c.z
            local v = dx * c.fz - dz * c.fx
            local u = dx * c.fx + dz * c.fz
            local pv = c.hw + r * 0.6 - math.abs(v)
            local pu = c.hl + r * 0.6 - math.abs(u)
            local nx
            local nz
            local pen
            if pv < pu then
                local sg = (function(__t) return (if __bit.truthy(__t) then __t else 1) end)(__bit.sign(v))
                nx = c.fz * sg
                nz = __TS__Number(-c.fx) * sg
                pen = pv
            else
                local sg = (function(__t) return (if __bit.truthy(__t) then __t else 1) end)(__bit.sign(u))
                nx = c.fx * sg
                nz = c.fz * sg
                pen = pu
            end
            s.x = s.x + nx * pen
            s.z = s.z + nz * pen
            local vn = s.vx * nx + s.vz * nz
            if vn < 0 then
                s.vx = s.vx - vn * nx
                s.vz = s.vz - vn * nz
            end
            continue
        end
        local minY = c.minY + o
        local maxY = c.maxY + o
        if maxY <= s.y + P.step or minY >= s.y + s.h then
            continue
        end
        local nx
        local nz
        local pen
        if c.type == "box" then
            local cx = math.max(
                c.minX,
                math.min(s.x, c.maxX)
            )
            local cz = math.max(
                c.minZ,
                math.min(s.z, c.maxZ)
            )
            local dx = s.x - cx
            local dz = s.z - cz
            local d2 = dx * dx + dz * dz
            if d2 >= r * r then
                continue
            end
            if d2 > 1e-8 then
                local d = math.sqrt(d2)
                nx = dx / d
                nz = dz / d
                pen = r - d
            else
                local pl = s.x - c.minX
                local pr = c.maxX - s.x
                local pb = s.z - c.minZ
                local pf = c.maxZ - s.z
                local m = math.min(pl, pr, pb, pf)
                if m == pl then
                    nx = -1
                    nz = 0
                    pen = pl + r
                elseif m == pr then
                    nx = 1
                    nz = 0
                    pen = pr + r
                elseif m == pb then
                    nx = 0
                    nz = -1
                    pen = pb + r
                else
                    nx = 0
                    nz = 1
                    pen = pf + r
                end
            end
        else
            local dx = s.x - c.x
            local dz = s.z - c.z
            local d2 = dx * dx + dz * dz
            local rr = r + c.r
            if d2 >= rr * rr then
                continue
            end
            local d = (function(__t) return (if __bit.truthy(__t) then __t else 0.0001) end)(math.sqrt(d2))
            nx = dx / d
            nz = dz / d
            pen = rr - d
        end
        s.x = s.x + nx * pen
        s.z = s.z + nz * pen
        local vn = s.vx * nx + s.vz * nz
        if vn < 0 then
            s.vx = s.vx - vn * nx
            s.vz = s.vz - vn * nz
        end
    end
end
function ____exports.canStand(world, s)
    return ceilingHeight(
        world,
        s.x,
        s.z,
        s.y + 0.3,
        s.r
    ) >= s.y + P.height
end
local function integrate(world, s, dt, ev)
    local sp = __bit.hypot(s.vx, s.vy, s.vz)
    local n = math.min(
        8,
        math.max(
            1,
            math.ceil(sp * dt / 0.3)
        )
    )
    local h = dt / n
    local wasGround = s.onGround
    local grounded = false
    do
        local i = 0
        while i < n do
            s.x = s.x + s.vx * h
            s.z = s.z + s.vz * h
            pushOut(world, s)
            s.y = s.y + s.vy * h
            local gy = groundHeight(
                world,
                s.x,
                s.z,
                s.y + P.step,
                s.r
            )
            if s.y <= gy then
                s.y = gy
                if s.vy < 0 then
                    s.vy = 0
                end
                grounded = true
            elseif __bit.truthy(wasGround) and s.vy <= 0.01 and s.y - gy < 0.5 then
                s.y = gy
                s.vy = 0
                grounded = true
            end
            local ceil = ceilingHeight(
                world,
                s.x,
                s.z,
                s.y + s.h * 0.5,
                s.r
            )
            if s.y + s.h > ceil then
                s.y = ceil - s.h
                if s.vy > 0 then
                    s.vy = 0
                end
            end
            i = i + 1
        end
    end
    if grounded and not __bit.truthy(wasGround) then
        ev.land = s.airT
    end
    s.onGround = grounded
    s.airT = (if grounded then 0 else s.airT + dt)
end
function ____exports.stepBody(world, s, inp, dt)
    local ev = {}
    local sy = math.sin(s.yaw)
    local cy = math.cos(s.yaw)
    local wx = -sy * inp.mz + cy * inp.mx
    local wz = -cy * inp.mz - sy * inp.mx
    local wl = __bit.hypot(wx, wz)
    if wl > 1 then
        wx = wx / wl
        wz = wz / wl
        wl = 1
    end
    if s.mode == "echo" then
        local k = 1 - math.exp(-6 * dt)
        s.vx = s.vx + (wx * 10 - s.vx) * k
        s.vz = s.vz + (wz * 10 - s.vz) * k
        local ty = (if __bit.truthy(inp.jumpHeld) then 7 else (if __bit.truthy(inp.crouch) then -7 else 0))
        s.vy = s.vy + (ty - s.vy) * k
        s.x = s.x + s.vx * dt
        s.z = s.z + s.vz * dt
        s.y = s.y + s.vy * dt
        local g = world:groundAt(s.x, s.z)
        if g > -1000000000 then
            if s.y < g + 0.3 then
                s.y = g + 0.3
            end
            if s.y > g + 30 then
                s.y = g + 30
            end
        elseif s.y < -40 then
            s.y = -40
        end
        s.onGround = false
        s.h = P.height
        return ev
    end
    if s.mode == "grapple" and __bit.truthy(s.gp) then
        s.gt = s.gt + dt
        local dx = s.gp.x - s.x
        local dy = s.gp.y - (s.y + 1)
        local dz = s.gp.z - s.z
        local d = __bit.hypot(dx, dy, dz)
        if d < 2.2 or s.gt > GRAPPLE.maxTime or __bit.truthy(inp.jump) and s.gt > 0.15 then
            s.mode = "walk"
            s.gp = nil
            ev.grappleEnd = true
            if __bit.truthy(inp.jump) then
                s.vy = math.max(s.vy, 0) + 5
            else
                s.vy = math.min(s.vy, 6)
            end
        else
            local k = math.min(1, 9 * dt)
            s.vx = s.vx + (dx / d * GRAPPLE.speed - s.vx) * k
            s.vy = s.vy + (dy / d * GRAPPLE.speed + 2 - s.vy) * k
            s.vz = s.vz + (dz / d * GRAPPLE.speed - s.vz) * k
        end
        s.h = P.height
        s.crouch = false
        integrate(world, s, dt, ev)
        return ev
    end
    local up = world:updraftAt(s.x, s.z, s.y)
    if __bit.truthy(up) and s.mode ~= "fall" then
        s.mode = "glide"
        s.updraft = true
    else
        s.updraft = false
    end
    if s.mode == "fall" or s.mode == "glide" then
        local fwdX = -sy
        local fwdZ = -cy
        if s.mode == "fall" then
            s.vy = math.max(s.vy - 30 * dt, -42)
            local k = 1 - math.exp(-2.5 * dt)
            s.vx = s.vx + (wx * 20 - s.vx) * k
            s.vz = s.vz + (wz * 20 - s.vz) * k
            local g = world:groundAt(s.x, s.z)
            if g > -1000000000 and s.y - g < 55 or g < -1000000000 and s.y < 60 or __bit.truthy(inp.jump) and s.airT > 0.4 then
                s.mode = "glide"
                ev.glide = true
            end
        else
            local k = 1 - math.exp(-2 * dt)
            local target = (if __bit.truthy(s.updraft) then 17 else -4.5)
            s.vy = s.vy + (target - s.vy) * (if __bit.truthy(s.updraft) then math.min(1, 3 * dt) else math.min(1, 2.5 * dt))
            s.vx = s.vx + (wx * 13 + fwdX * 3 - s.vx) * k
            s.vz = s.vz + (wz * 13 + fwdZ * 3 - s.vz) * k
            if __bit.truthy(inp.crouch) and not __bit.truthy(s.updraft) then
                s.vy = math.max(s.vy - 25 * dt, -16)
            end
        end
        s.h = P.height
        s.crouch = false
        integrate(world, s, dt, ev)
        if __bit.truthy(s.onGround) then
            s.mode = "walk"
            ev.landGlide = true
        end
        return ev
    end
    local hs = __bit.hypot(s.vx, s.vz)
    if __bit.truthy(inp.crouch) and not __bit.truthy(s.crouch) and __bit.truthy(s.onGround) and hs > 6.5 and s.slide <= 0 then
        s.slide = P.slideTime
        local f = math.max(P.slideBoost, hs) / hs
        s.vx = s.vx * f
        s.vz = s.vz * f
        ev.slide = true
    end
    if __bit.truthy(inp.crouch) then
        s.crouch = true
    elseif __bit.truthy(s.crouch) and ____exports.canStand(world, s) then
        s.crouch = false
    end
    if not __bit.truthy(s.crouch) then
        s.slide = 0
    end
    s.h = (if __bit.truthy(s.crouch) then P.crouchHeight else P.height)
    local speed = (if __bit.truthy(s.crouch) then P.crouch else (if __bit.truthy(inp.sprint) and inp.mz > 0.2 then P.sprint else P.walk))
    speed = speed * ((inp.speedMul or 1) * (world.spdK or 1))
    if __bit.truthy(s.onGround) and world:waterDepth(s.x, s.z, s.y) > 0.35 then
        speed = speed * 0.72
    end
    if s.slide > 0 then
        s.slide = s.slide - dt
        local fr = math.exp(-1.1 * dt)
        s.vx = s.vx * fr
        s.vz = s.vz * fr
        s.vx = s.vx + wx * 3 * dt
        s.vz = s.vz + wz * 3 * dt
        if __bit.hypot(s.vx, s.vz) < 4 then
            s.slide = 0
        end
    elseif __bit.truthy(s.onGround) then
        local k = 1 - math.exp(-(if __bit.truthy(world.iceN) and __bit.truthy(world:slick(s.x, s.z)) then 2.4 else 14) * dt)
        s.vx = s.vx + (wx * speed - s.vx) * k
        s.vz = s.vz + (wz * speed - s.vz) * k
    elseif wl > 0.1 then
        local k = 1 - math.exp(-2.2 * dt)
        local tx = wx * math.max(speed, hs)
        local tz = wz * math.max(speed, hs)
        s.vx = s.vx + (tx - s.vx) * k
        s.vz = s.vz + (tz - s.vz) * k
    end
    if __bit.truthy(inp.jump) and __bit.truthy(s.onGround) then
        s.vy = P.jump
        s.onGround = false
        ev.jump = true
        if __bit.truthy(s.crouch) and ____exports.canStand(world, s) then
            s.crouch = false
            s.h = P.height
        end
        s.slide = 0
    end
    s.vy = s.vy - P.gravity * (world.gravK or 1) * dt
    if s.vy < -55 then
        s.vy = -55
    end
    integrate(world, s, dt, ev)
    return ev
end
function ____exports.startGrapple(s, point)
    s.mode = "grapple"
    s.gp = point
    s.gt = 0
    s.onGround = false
    s.slide = 0
end
return ____exports

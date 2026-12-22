--!nonstrict
-- Comportement d'un bot au sol, comme le web (src/server.js, botThink et botFire), pensé 10 fois par seconde :
-- 1. fuir un secteur qui va tomber (vers le secteur sûr le plus proche),
-- 2. combattre l'ennemi vu le plus proche (temps de réaction, rotation, pas de côté, rafales, précision du web),
-- 3. se soigner à l'abri, 4. ramasser ce qui l'intéresse et ouvrir les coffres, 5. sinon marcher vers le centre.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Data.Config)
local Scale = require(ReplicatedStorage.Shared.World.Scale)
local Inventory = require(ReplicatedStorage.Shared.Logic.Inventory)
local BotLogic = require(ReplicatedStorage.Shared.Logic.BotLogic)
local Actors = require(script.Parent.Parent.Combat.Actors)
local Weapons = require(script.Parent.Parent.Combat.Weapons)
local Items = require(script.Parent.Parent.Combat.Items)
local LootService = require(script.Parent.Parent.Combat.LootService)

local S = Scale.S
local Brain = {}
Brain.visK = 1 -- portée de vue (brume : réduite)
Brain.bounty = nil :: (() -> any)? -- prime en cours (anomalie « Chasseurs de primes »)
Brain.arena = nil :: ((any) -> Vector3?)? -- arène : point à rejoindre (pas de butin, on chasse)

export type Mind = {
	lvl: number,
	target: any?,
	engageT: number,
	reactT: number,
	fireCd: number,
	burst: number,
	burstN: number,
	strafe: number,
	strafeT: number,
	goal: Vector3?,
	goalT: number,
	stuckT: number,
	lastPos: Vector3,
	lootTry: { [number]: number },
}

function Brain.new(lvl: number): Mind
	return {
		lvl = lvl,
		target = nil,
		engageT = 0,
		reactT = 0,
		fireCd = 0,
		burst = 0,
		burstN = 5,
		strafe = 1,
		strafeT = 0,
		goal = nil,
		goalT = 0,
		stuckT = 0,
		lastPos = Vector3.zero,
		lootTry = {},
	}
end

-- ligne de vue entre deux points (studs), décor seulement
local function clear(a: Vector3, b: Vector3): boolean
	local rp = RaycastParams.new()
	rp.FilterType = Enum.RaycastFilterType.Exclude
	local skip = {}
	for _, x in Actors.all() do
		if x.model then
			table.insert(skip, x.model)
		end
	end
	local loose = workspace:FindFirstChild("LooseLoot")
	if loose then
		table.insert(skip, loose)
	end
	rp.FilterDescendantsInstances = skip
	return workspace:Raycast(a, b - a, rp) == nil
end

local function moveTo(a, mind: Mind, p: Vector3, now: number)
	if not mind.goal or (mind.goal - p).Magnitude > 3 or now - mind.goalT > 1.5 then
		mind.goal = p
		mind.goalT = now
		a.hum:MoveTo(p)
	end
end

local function face(a, mind: Mind, p: Vector3, dt: number)
	local root = a.root
	local flat = Vector3.new(p.X, root.Position.Y, p.Z)
	if (flat - root.Position).Magnitude < 0.5 then
		return
	end
	local want = CFrame.lookAt(root.Position, flat)
	local turn = math.clamp(BotLogic.bv("turn", mind.lvl) * dt, 0, 1)
	root.CFrame = root.CFrame:Lerp(want, turn)
end

-- ennemi visible le plus proche (cône de vision, ou entendu dans le dos)
local function spot(a, mind: Mind)
	local me = a.root.Position
	local look = a.root.CFrame.LookVector
	local see = BotLogic.bv("see", mind.lvl) * S
	local hear = BotLogic.bv("hear", mind.lvl) * S
	local fov = BotLogic.bv("fov", mind.lvl)
	local best, bestD = nil, math.huge
	for _, v in Actors.alive() do
		if v == a or v.team == a.team or not v.root or v.drop == "ship" then
			continue
		end
		local dv = v.root.Position - me
		local d = dv.Magnitude
		if d > see or d >= bestD then
			continue
		end
		local inCone = d < 0.1 or look:Dot(dv.Unit) > fov
		if (inCone or d < hear or v == mind.target) and clear(Actors.head(a), v.root.Position + Vector3.new(0, 1.5, 0)) then
			best, bestD = v, d
		end
	end
	return best, bestD
end

-- secteur sûr le plus proche quand le sien va tomber
local function safePoint(ctx, a, t: number): Vector3?
	local p = a.root.Position / S
	local here = ctx.world:hexAt(p.X, p.Z)
	local danger = here == nil or here.state == "warn" or here.state == "fall" or here.state == "gone" or (here.warnAt and here.warnAt - t < 8)
	if not danger then
		return nil
	end
	local best, bestD = nil, math.huge
	for _, h in ctx.world.hexes do
		if h.state == "warn" or h.state == "fall" or h.state == "gone" or (h.warnAt and h.warnAt - t < 25) then
			continue
		end
		local d = (h.cx - p.X) ^ 2 + (h.cz - p.Z) ^ 2
		if d < bestD then
			best, bestD = h, d
		end
	end
	if not best then
		return nil
	end
	return Vector3.new(best.cx, ctx.world:groundAt(best.cx, best.cz) + 1, best.cz) * S
end

local function ensureWeapon(a)
	local inv = a.inv
	local function usable(i)
		local s = inv.slots[i]
		return s and (s.mag > 0 or (inv.ammo[Config.WEAPONS[s.key].ammo] or 0) > 0)
	end
	local cur = inv.active
	if cur <= 2 and usable(cur) then
		return
	end
	for i = 1, 2 do
		if i ~= cur and usable(i) then
			Weapons.switch(a, i)
			return
		end
	end
end

local function fire(a, mind: Mind, v, d: number, now: number)
	local key = Inventory.activeKey(a.inv)
	local W = Config.WEAPONS[key]
	local range = BotLogic.fireRange(key, mind.lvl) * Brain.visK
	if d / S > range or now < mind.fireCd or now < mind.reactT then
		return
	end
	local slot = Inventory.weapon(a.inv)
	if slot and slot.mag <= 0 then
		Weapons.reload(a)
		mind.fireCd = now + 0.5
		return
	end
	mind.fireCd = now + 60 / W.rpm * (if W.auto then 1 else 1.3 + math.random() * 0.7)
	if W.auto and not W.melee then
		mind.burst += 1
		if mind.burst >= mind.burstN then
			mind.burst = 0
			mind.burstN = 3 + math.random(0, 4)
			mind.fireCd += 0.35 + math.random() * 0.55
		end
	end
	local vel = v.root.AssemblyLinearVelocity / S
	local acc = BotLogic.accuracy(key, mind.lvl, {
		d = d / S,
		range = range,
		engaged = now - mind.engageT,
		speed = Vector3.new(vel.X, 0, vel.Z).Magnitude,
		gliding = v.drop == "glide",
		crouch = false,
	})
	local hits, ends = {}, {}
	local at = v.root.Position + Vector3.new(0, 1, 0)
	for _ = 1, W.pellets or 1 do
		if math.random() < acc then
			table.insert(hits, { id = v.id, head = not W.melee and math.random() < BotLogic.bv("head", mind.lvl), at = at })
		end
	end
	if #hits == 0 then
		table.insert(ends, at + Vector3.new((math.random() - 0.5) * 9, (math.random() - 0.3) * 6, (math.random() - 0.5) * 9))
	else
		table.insert(ends, at)
	end
	local origin = Actors.head(a)
	Weapons.fire(a, key, origin, (at - origin).Unit, hits, ends)
end

local function fight(a, mind: Mind, v, d: number, now: number, dt: number)
	if mind.target ~= v then
		mind.target = v
		mind.reactT = now + BotLogic.bv("react", mind.lvl) + math.random() * 0.35
		mind.engageT = mind.reactT
	end
	a.hum.AutoRotate = false
	face(a, mind, v.root.Position, dt)
	local key = Inventory.activeKey(a.inv)
	local W = Config.WEAPONS[key]
	local range = BotLogic.fireRange(key, mind.lvl) * S * Brain.visK
	-- distance : s'approcher si trop loin, reculer si trop près (sauf corps à corps), pas de côté
	if now > mind.strafeT then
		mind.strafe = -mind.strafe
		mind.strafeT = now + 0.6 + math.random() * 1.2
	end
	local to = v.root.Position - a.root.Position
	local flat = Vector3.new(to.X, 0, to.Z)
	local dir = if flat.Magnitude > 0.1 then flat.Unit else Vector3.zAxis
	local side = Vector3.new(-dir.Z, 0, dir.X) * mind.strafe
	local want = side
	if W.melee or d > range * 0.8 then
		want = dir + side * 0.4
	elseif d < 5 * S then
		want = -dir + side * 0.5
	end
	moveTo(a, mind, a.root.Position + want.Unit * 12, now)
	fire(a, mind, v, d, now)
end

local function heal(a): boolean
	local inv = a.inv
	local hp = a.hum.Health
	local kind = if hp < 70 then "heal" elseif a.sh < Actors.shieldMax(a) * 0.6 then "shield" else nil
	if not kind then
		return false
	end
	local key = Inventory.bestUse(inv, kind, hp, a.sh)
	if not key or not Inventory.canUse(inv, key, hp, a.sh) then
		return false
	end
	a.hum:MoveTo(a.root.Position)
	Items.use(a, key)
	return true
end

-- un pas de réflexion (dt ≈ 0,1 s) ; ctx = { world, t (secondes de partie), center (studs) }
function Brain.think(a, ctx, dt: number)
	local mind: Mind = a.brain
	if not a.root or not a.hum or a.st ~= "alive" or a.drop ~= nil then
		return
	end
	local now = os.clock()
	ensureWeapon(a)
	-- coincé contre un obstacle : sauter
	if mind.goal and (a.root.Position - mind.lastPos).Magnitude < 0.6 and (mind.goal - a.root.Position).Magnitude > 4 then
		mind.stuckT += dt
		if mind.stuckT > 0.8 then
			a.hum.Jump = true
			mind.stuckT = 0
		end
	else
		mind.stuckT = 0
	end
	mind.lastPos = a.root.Position
	local safe = safePoint(ctx, a, ctx.t)
	local v, d = spot(a, mind)
	if safe and (not v or d > 12 * S) then
		mind.target = nil
		a.hum.AutoRotate = true
		moveTo(a, mind, safe, now)
		return
	end
	-- sans arme, on va d'abord en chercher une, sauf si l'ennemi est au corps à corps
	local armed = a.inv.slots[1] or a.inv.slots[2]
	if v and (armed or d < 3 * S) then
		fight(a, mind, v, d, now, dt)
		return
	end
	mind.target = nil
	a.hum.AutoRotate = true
	if a.w.useUntil > 0 and now < a.w.useUntil then
		return -- soin en cours
	end
	if heal(a) then
		return
	end
	if Brain.arena then
		if not mind.goal or now - mind.goalT > 1.5 or (mind.goal - a.root.Position).Magnitude < 6 then
			local goal = Brain.arena(a)
			if goal then
				mind.goal = nil
				moveTo(a, mind, goal, now)
			end
		end
		return
	end
	local p = a.root.Position / S
	local kind, id, pos = LootService.best(p.X, p.Z, 45, function(it)
		return BotLogic.want(a.inv, it)
	end)
	if kind and id and pos and (mind.lootTry[id] or 0) < 3 then
		local target = pos * S
		local flat = Vector2.new(target.X - a.root.Position.X, target.Z - a.root.Position.Z).Magnitude
		if flat < 3.5 * S then
			mind.lootTry[id] = (mind.lootTry[id] or 0) + 1
			if kind == "take" then
				Items.take(a, id)
			else
				Items.open(a, id, false)
			end
		else
			moveTo(a, mind, target, now)
		end
		return
	end
	if not mind.goal or (mind.goal - a.root.Position).Magnitude < 6 or now - mind.goalT > 6 then
		mind.goal = nil
		-- prime : les bots armés partent souvent la traquer (à moins de 260 m)
		local bt = Brain.bounty and Brain.bounty()
		if bt and bt ~= a and bt.team ~= a.team and bt.root and (a.inv.slots[1] or a.inv.slots[2]) then
			local gap = bt.root.Position - a.root.Position
			if gap.Magnitude < 260 * S and math.random() < 0.55 then
				moveTo(a, mind, bt.root.Position + Vector3.new(math.random(-10, 10), 0, math.random(-10, 10)) * S, now)
				return
			end
		end
		moveTo(a, mind, ctx.center + Vector3.new(math.random(-30, 30), 0, math.random(-30, 30)), now)
	end
end

return Brain

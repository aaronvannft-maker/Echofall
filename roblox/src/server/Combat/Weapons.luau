--!nonstrict
-- Tirs, rechargement et changement d'arme (src/game.js : fire, startReload, switchTo), vérifiés par le serveur :
-- le client vise et dit qui il a touché ; le serveur contrôle l'arme en main, la cadence, le chargeur,
-- la position du tireur, la portée et la ligne de vue, puis calcule lui-même les dégâts.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Data.Config)
local Combat = require(ReplicatedStorage.Shared.Logic.Combat)
local Inventory = require(ReplicatedStorage.Shared.Logic.Inventory)
local Scale = require(ReplicatedStorage.Shared.World.Scale)
local Actors = require(script.Parent.Actors)
local Damage = require(script.Parent.Damage)
local Explosives = require(script.Parent.Explosives)
local Remotes = require(script.Parent.Parent.Remotes)

local S = Scale.S
local Weapons = {}
local shotRemote = Remotes.event("Shot")

-- annule rechargement et soin en cours
function Weapons.interrupt(a)
	a.w.tok += 1
	a.w.reloadUntil = 0
	a.w.useUntil = 0
	a.w.useKey = nil
end

-- cadence : réserve de coups qui se remplit au rythme de l'arme (un peu de marge pour la latence)
local function canShoot(a, W): boolean
	local now = os.clock()
	local rate = W.rpm / 60
	a.w.budget = math.min(2, a.w.budget + (now - a.w.budgetT) * rate * 1.15)
	a.w.budgetT = now
	if a.w.budget < 0.95 then
		return false
	end
	a.w.budget -= 1
	return true
end

local function sightParams(): RaycastParams
	local rp = RaycastParams.new()
	rp.FilterType = Enum.RaycastFilterType.Exclude
	local skip = {}
	for _, o in Actors.all() do
		if o.model then
			table.insert(skip, o.model)
		end
	end
	rp.FilterDescendantsInstances = skip
	rp.IgnoreWater = true
	return rp
end

-- rien de solide entre o et p (studs) ?
local function clear(o: Vector3, p: Vector3, rp: RaycastParams): boolean
	local d = p - o
	local res = workspace:Raycast(o, d, rp)
	return res == nil or res.Distance >= d.Magnitude - 3
end

-- Tir d'un joueur. hits : { { id, head, at } } ; ends : points d'arrivée des balles (traçantes)
function Weapons.fire(a, key: string, origin: Vector3, dir: Vector3, hits: { any }, ends: { Vector3 })
	local W = Config.WEAPONS[key]
	if not W or Inventory.activeKey(a.inv) ~= key or os.clock() < a.w.reloadUntil then
		return false
	end
	local head = Actors.head(a)
	if not head or (origin - head).Magnitude > 12 then
		return false
	end
	if not canShoot(a, W) then
		return false
	end
	local slot = Inventory.weapon(a.inv)
	if slot then
		if slot.mag <= 0 then
			return false
		end
		slot.mag -= 1
	end
	if a.w.useUntil > 0 then
		Weapons.interrupt(a)
	end
	local rar = if slot then slot.rar else 0
	-- lance-grenades : le serveur suit la grenade
	if W.proj then
		local v = dir.Unit * W.proj.speed
		Explosives.launch("orage", origin / S, v, a, W.dmg * Config.RARITY[rar + 1].mult, W.splash)
		return true
	end
	-- chauffe du fusil laser (retombe hors du tir)
	local now = os.clock()
	a.w.heat = math.max(0, a.w.heat - (now - a.w.heatT) * 1.2)
	a.w.heatT = now
	if W.beam then
		a.w.heat = math.min(1.6, a.w.heat + 60 / W.rpm)
	end
	local maxHits = W.pellets or 1
	local reach = (if W.melee then W.range + 1.8 else W.range * 1.6) * S + 12
	local per: { [any]: { d: number, head: boolean, at: Vector3, n: number } } = {}
	local rp = sightParams()
	for i, h in hits do
		if i > maxHits or type(h) ~= "table" then
			break
		end
		local v = Actors.get(tonumber(h.id) or -1)
		if not v or v == a or (v.st ~= "alive" and v.st ~= "echo") or v.team == a.team or not v.root then
			continue
		end
		local at = if typeof(h.at) == "Vector3" then h.at else v.root.Position
		local dist = (at - origin).Magnitude
		if dist > reach or (v.root.Position - at).Magnitude > 9 then
			continue
		end
		if not W.melee and not clear(origin, at, rp) and not clear(origin, v.root.Position, rp) then
			continue
		end
		local hd = h.head == true and not W.melee
		local e = per[v] or { d = 0, head = false, at = at, n = 0 }
		if e.n >= maxHits then
			continue
		end
		e.n += 1
		e.d += Combat.bullet(key, rar, dist / S, hd, a.w.heat)
		e.head = e.head or hd
		per[v] = e
	end
	for v, e in per do
		Damage.apply(v, e.d, a, key, e.head, e.at)
	end
	-- traçantes pour les autres joueurs
	if not W.melee then
		local list = {}
		for i, p in ends do
			if i > 4 or typeof(p) ~= "Vector3" then
				break
			end
			table.insert(list, p)
		end
		for _, p in game:GetService("Players"):GetPlayers() do
			if p ~= a.player then
				shotRemote:FireClient(p, { a = a.id, w = key, r = rar, o = origin, e = list })
			end
		end
	end
	return true
end

function Weapons.reload(a)
	local ok = Inventory.canReload(a.inv)
	if not ok or os.clock() < a.w.reloadUntil then
		return
	end
	local w = Inventory.weapon(a.inv)
	local W = Config.WEAPONS[w.key]
	Weapons.interrupt(a)
	a.w.reloadUntil = os.clock() + W.reload
	local tok = a.w.tok
	Actors.sync(a)
	task.delay(W.reload, function()
		if a.w.tok ~= tok or a.st ~= "alive" or Inventory.weapon(a.inv) ~= w then
			return
		end
		Inventory.finishReload(a.inv)
		a.w.reloadUntil = 0
		Actors.sync(a)
	end)
end

function Weapons.switch(a, i: number)
	if Inventory.switch(a.inv, i) then
		Weapons.interrupt(a)
		a.w.heat = 0
		Actors.equip(a)
		Actors.sync(a)
	end
end

return Weapons

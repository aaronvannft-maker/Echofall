--!nonstrict
-- Contrats : une petite mission personnelle à la fois pour chaque joueur (battle royale et classé), comme
-- tickContracts du web. Premier contrat à 45 s ; chasseur (éliminations), pilleur (coffres), artilleur
-- (dégâts), éclaireur (aller jusqu'à une balise dans un secteur sûr à 110–420 m), pilote (distance en
-- véhicule). 150 s pour le réussir ; récompense posée devant soi, de plus en plus belle (rare, épique, légendaire).
-- Canal Ctr : ctr (contrat ou nil, exp = expiré), ctrp (progression), ctrok (réussi).
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Gen.config) :: any
local Data = require(ReplicatedStorage.Shared.Data.Config)
local Actors = require(script.Parent.Combat.Actors)
local Damage = require(script.Parent.Combat.Damage)
local LootService = require(script.Parent.Combat.LootService)
local Vehicles = require(script.Parent.Vehicles)
local Remotes = require(script.Parent.Remotes)
local Resonance = require(script.Parent.Resonance)

local Contracts = {}
local S = 3
local C = Config.CONTRACT
local DEFS = Config.CONTRACTS
local KEYS = Config.CONTRACT_KEYS
local remote = Remotes.event("Ctr")
local st = nil

local function send(a, kind, d, extra)
	if a.player then
		remote:FireClient(a.player, kind, d, extra)
	end
end

local function pos(a): Vector3?
	return if a.root then a.root.Position / S else nil
end

-- récompense : arme de rareté croissante, munitions, plaque, soins
local function reward(a)
	local tier = math.min(3, a.ctrDone)
	local pool = {}
	for key, w in Data.WEAPONS do
		if key ~= "aiguille" and not w.melee and Data.AMMO[w.ammo] and (tier == 3 or key ~= "orage") then
			table.insert(pool, key)
		end
	end
	table.sort(pool)
	local key = pool[st.rnd:NextInteger(1, #pool)]
	local ammo = Data.WEAPONS[key].ammo
	local items = { { k = "w", key = key, rar = tier, n = 1 }, { k = "a", key = ammo, rar = 0, n = Data.AMMO[ammo].pack * 2 } }
	if tier >= 2 then
		table.insert(items, { k = "r", key = "plaque", rar = tier, n = 1 })
	end
	table.insert(items, if tier >= 2 then { k = "i", key = "batterie", rar = 2, n = 1 } else { k = "i", key = "cellule", rar = 1, n = 2 })
	table.insert(items, if tier >= 2 then { k = "i", key = "kit", rar = 2, n = 1 } else { k = "i", key = "pansement", rar = 0, n = 3 })
	local root = a.root
	if root then
		local f = root.CFrame.LookVector * 1.6
		local p = root.Position / S + Vector3.new(f.X, 0, f.Z)
		LootService.around(items, p.X, p.Y - 1, p.Z, true)
	end
	return tier
end

local function complete(a)
	local c = a.ctr
	a.ctr = nil
	a.ctrDone = (a.ctrDone or 0) + 1
	a.ctrNext = st.t + C.gap
	local tier = reward(a)
	Resonance.add(a, 50)
	send(a, "ctrok", { k = c.k, n = a.ctrDone, tier = tier })
end

function Contracts.progress(a, k: string, amt: number)
	local c = a and a.ctr
	if not c or c.k ~= k or a.st ~= "alive" then
		return
	end
	c.p = math.min(c.n, c.p + amt)
	if c.p >= c.n then
		complete(a)
		return
	end
	local p = math.floor(c.p)
	if p ~= c.sent then
		c.sent = p
		send(a, "ctrp", p)
	end
end

-- balise : un secteur sûr assez loin, un point dégagé au sol hors de l'eau
local function beacon(a, c, t: number): boolean
	local world, rnd = st.world, st.rnd
	local p = pos(a)
	if not p then
		return false
	end
	local ok = {}
	for _, h in world.hexes do
		local d = math.sqrt((h.cx - p.X) ^ 2 + (h.cz - p.Z) ^ 2)
		if h.state == "stable" and h.warnAt > t + C.time + 20 and d > 110 and d < 420 then
			table.insert(ok, h)
		end
	end
	if #ok == 0 then
		return false
	end
	local h = ok[rnd:NextInteger(1, #ok)]
	local x, z = h.cx, h.cz
	for _ = 1, 24 do
		local px, pz = h.cx + rnd:NextNumber(-40, 40), h.cz + rnd:NextNumber(-40, 40)
		if math.sqrt((px - h.cx) ^ 2 + (pz - h.cz) ^ 2) > Config.HEX_R * 0.65 or #world:query(px, pz, 2.5) > 0 then
			continue
		end
		if world:waterDepth(px, pz, world:terrainH(px, pz) + 1) > 0.3 then
			continue
		end
		x, z = px, pz
		break
	end
	local g = world:groundAt(x, z)
	if g ~= g or g < -1e9 then
		return false
	end
	c.x, c.y, c.z, c.hex = x, g, z, h.i
	return true
end

local function offer(a, t: number)
	local kinds = {}
	for _, k in KEYS do
		if k ~= a.ctrLast and (k ~= "route" or Vehicles.count() > 0) then
			table.insert(kinds, k)
		end
	end
	table.sort(kinds)
	for _ = 1, 6 do
		local k = kinds[st.rnd:NextInteger(1, #kinds)]
		local D = DEFS[k]
		local c = { k = k, n = math.round(D.n[1] + (D.n[2] - D.n[1]) * math.min(1, (a.ctrDone or 0) / 2)), p = 0, untilT = st.start + t + C.time }
		if k ~= "balise" or beacon(a, c, t) then
			a.ctr = c
			a.ctrLast = k
			send(a, "ctr", c)
			return
		end
	end
	a.ctrNext = t + 10
end

function Contracts.start(world, schedule, start: number)
	st = { world = world, schedule = schedule, start = start, rnd = Random.new(), t = 0 }
	for _, a in Actors.all() do
		a.ctr, a.ctrDone, a.ctrNext, a.ctrLast = nil, 0, C.first, nil
	end
end

-- abonnements (une seule fois par serveur)
Damage.onKill(function(killer)
	Contracts.progress(killer, "chasse", 1)
end)
Damage.onHit(function(att, _, amt)
	Contracts.progress(att, "degats", amt)
end)
LootService.onOpen(function(a)
	Contracts.progress(a, "pillage", 1)
end)
Vehicles.onMoved(function(a, d)
	Contracts.progress(a, "route", d)
end)

-- t : secondes depuis le départ
function Contracts.tick(t: number)
	if not st then
		return
	end
	st.t = t
	for _, a in Actors.all() do
		if a.bot then
			continue -- comme le web : les bots n'ont pas de contrat
		end
		if a.st == "dead" then
			if a.ctr then
				a.ctr = nil
				send(a, "ctr", nil)
			end
			continue
		end
		if a.st ~= "alive" or a.drop ~= nil then
			continue
		end
		a.ctrNext = a.ctrNext or C.first
		a.ctrDone = a.ctrDone or 0
		local c = a.ctr
		if not c then
			if t >= a.ctrNext and t < st.schedule.voidStart - 40 then
				offer(a, t)
			end
			continue
		end
		if st.start + t > c.untilT then
			a.ctr = nil
			a.ctrNext = t + 8
			send(a, "ctr", nil, true)
			continue
		end
		if c.k == "balise" then
			local h = st.world.hexes[c.hex + 1]
			if h and h.state ~= "stable" then
				a.ctr = nil
				a.ctrNext = t + 4
				send(a, "ctr", nil, true)
				continue
			end
			local p = pos(a)
			if p and math.sqrt((p.X - c.x) ^ 2 + (p.Z - c.z) ^ 2) < C.beaconR and math.abs(p.Y - 1 - c.y) < 6 then
				Contracts.progress(a, "balise", 1)
			end
		end
	end
end

return Contracts

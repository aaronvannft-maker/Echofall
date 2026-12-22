--!nonstrict
-- Anomalies : une règle spéciale tirée au hasard à chaque partie (battle royale et classé), comme le
-- serveur web. Gravité lunaire (moitié), ruée vers l'or (coffres épiques : butin et coffres à part),
-- chasseurs de primes (le meilleur tueur révélé toutes les 5 s, butin légendaire sur sa dépouille),
-- adrénaline (course plus rapide, PV qui reviennent hors combat), pluie de reliquaires (un reliquaire
-- légendaire chaque minute, annoncé 14 s avant sa chute), brume (90 m de vue, bots moins perçants),
-- festin (chaque élimination rend 50 PV et 25 de bouclier), chaos (événements de secteur enchaînés).
-- Les joueurs lisent l'attribut Anomaly ; canal Anom : bounty, bountyk, relic, feast.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Gen.config) :: any
local Data = require(ReplicatedStorage.Shared.Data.Config)
local Actors = require(script.Parent.Combat.Actors)
local LootService = require(script.Parent.Combat.LootService)
local Remotes = require(script.Parent.Remotes)
local Brain = require(script.Parent.Bots.Brain)
local Resonance = require(script.Parent.Resonance)

local Anomalies = {}
local S = 3
local ANOM = Config.ANOM
local KEYS = Config.ANOMALY_KEYS
local remote = Remotes.event("Anom")
local st = nil
local GRAVITY = 60 -- gravité normale du projet (default.project.json)

function Anomalies.pick(rnd: Random): string
	return KEYS[rnd:NextInteger(1, #KEYS)]
end

local function legendaryKit(rnd: Random, pool: { string })
	local key = pool[rnd:NextInteger(1, #pool)]
	local ammo = Data.WEAPONS[key] and Data.WEAPONS[key].ammo
	local items = { { k = "w", key = key, rar = 3, n = 1 } }
	if ammo and Data.AMMO[ammo] then
		table.insert(items, { k = "a", key = ammo, rar = 0, n = Data.AMMO[ammo].pack * 2 })
	end
	table.insert(items, { k = "r", key = "plaque", rar = 3, n = 1 })
	table.insert(items, { k = "i", key = "batterie", rar = 2, n = 2 })
	table.insert(items, { k = "i", key = "kit", rar = 2, n = 1 })
	return items
end

local function killerOf(a)
	if a.lastAtk and os.clock() - (a.lastAtkT or 0) < 8 and a.lastWeapon ~= "fade" then
		local k = Actors.get(a.lastAtk)
		if k and k ~= a then
			return k
		end
	end
	return nil
end

-- key : anomalie (nil : aucune) ; world ; schedule ; start : temps serveur du départ
function Anomalies.start(key: string?, world, schedule, start: number)
	ReplicatedStorage:SetAttribute("Anomaly", key)
	workspace.Gravity = if key == "lune" then GRAVITY * ANOM.moonG else GRAVITY
	st = { key = key, world = world, schedule = schedule, start = start, rnd = Random.new(), hp = {}, hurt = {}, bounty = 0, bnext = 0, relics = {}, relicN = 0 }
	Brain.bounty = nil
	if not key then
		return
	end
	if key == "primes" then
		Brain.bounty = function()
			return if st.bounty ~= 0 then Actors.get(st.bounty) else nil
		end
	elseif key == "reliques" then
		local t = 75
		while t < schedule.voidStart - 20 do
			table.insert(st.relics, t)
			t += 60
		end
	end
	Actors.onDied(function(a)
		if not st or st.key ~= key then
			return
		end
		local k = killerOf(a)
		if key == "festin" and k and k.st == "alive" and k.hum then
			k.hum.Health = math.min(100, k.hum.Health + 50)
			Actors.setShield(k, math.min(Actors.shieldMax(k), k.sh + 25))
			if k.player then
				remote:FireClient(k.player, "feast")
			end
		end
		if key == "primes" and st.bounty == a.id then
			st.bounty = 0
			st.bnext = os.clock() + 3
			local root = a.root
			if root and root.Position.Y > -80 * S then
				local p = root.Position / S
				LootService.around(legendaryKit(st.rnd, { "orage", "lancier", "strate", "refracteur", "faucheuse" }), p.X, p.Y - 1, p.Z)
			end
			if k then
				k.bty = (k.bty or 0) + 1
				Resonance.add(k, 100) -- prime abattue : Résonance pleine
			end
			remote:FireAllClients("bountyk", { k = k and k.name, v = a.name })
		end
	end)
end

-- prime : le meilleur tueur encore en vie (2 éliminations au moins), révélé toutes les 5 s
local function tickBounty()
	if os.clock() < st.bnext then
		return
	end
	st.bnext = os.clock() + ANOM.bountyEvery
	local best = nil
	for _, a in Actors.alive() do
		if a.drop or (a.kills or 0) < ANOM.bountyKills or not a.root then
			continue
		end
		if not best or a.kills > best.kills or (a.kills == best.kills and a.id == st.bounty) then
			best = a
		end
	end
	local id = if best then best.id else 0
	if id ~= st.bounty or id ~= 0 then
		local p = best and best.root.Position / S
		remote:FireAllClients("bounty", { id = id, name = best and best.name, team = best and best.team, x = p and p.X or 0, z = p and p.Z or 0, k = best and best.kills or 0, nw = id ~= st.bounty })
	end
	st.bounty = id
end

-- reliquaire : un secteur sûr, un point dégagé, annoncé puis posé 14 s plus tard
local function spawnRelic(t: number)
	local world, rnd = st.world, st.rnd
	local safe = {}
	for _, h in world.hexes do
		if h.state == "stable" and h.warnAt > t + 50 then
			table.insert(safe, h)
		end
	end
	local h = if #safe > 0 then safe[rnd:NextInteger(1, #safe)] else world.hexes[st.schedule.final + 1]
	local x, z = h.cx, h.cz
	for _ = 1, 20 do
		local px, pz = h.cx + rnd:NextNumber(-35, 35), h.cz + rnd:NextNumber(-35, 35)
		if math.sqrt((px - h.cx) ^ 2 + (pz - h.cz) ^ 2) > Config.HEX_R * 0.7 or #world:query(px, pz, 2) > 0 then
			continue
		end
		x, z = px, pz
		break
	end
	local y = world:terrainH(x, z)
	local id = 5000 + st.relicN
	remote:FireAllClients("relic", { id = id, x = x, y = y, z = z, landAt = st.start + t + 14 })
	task.delay(14, function()
		local hh = world.hexes[h.i + 1]
		if hh.state == "stable" or hh.state == "warn" then
			LootService.addCrate({ id = id, x = x, y = y, z = z, hex = h.i, ry = rnd:NextNumber(0, 6.28) }, true)
		end
	end)
end

-- vitesse et régénération (adrénaline)
local function adrenaline(dt: number)
	local now = os.clock()
	for _, a in Actors.alive() do
		local hum = a.hum
		if not hum then
			continue
		end
		-- bots : vitesse directe ; joueurs : leur client multiplie sa vitesse par SpeedK (Movement)
		if a.bot then
			local want = 16.2 * ANOM.speedK
			if math.abs(hum.WalkSpeed - want) > 0.01 then
				hum.WalkSpeed = want
			end
		elseif a.model and a.model:GetAttribute("SpeedK") ~= ANOM.speedK then
			a.model:SetAttribute("SpeedK", ANOM.speedK)
		end
		local last = st.hp[a.id]
		if last and hum.Health < last - 0.01 then
			st.hurt[a.id] = now
		end
		if hum.Health > 0 and hum.Health < 100 and now - (st.hurt[a.id] or -99) > ANOM.regenDelay then
			hum.Health = math.min(100, hum.Health + ANOM.regen * dt)
		end
		st.hp[a.id] = hum.Health
	end
end

-- t : secondes depuis le départ
function Anomalies.tick(t: number, dt: number)
	if not st or not st.key then
		return
	end
	local key = st.key
	if key == "primes" then
		tickBounty()
	elseif key == "adrenaline" then
		adrenaline(dt)
	elseif key == "reliques" and st.relicN < #st.relics and t >= st.relics[st.relicN + 1] then
		st.relicN += 1
		spawnRelic(t)
	end
end

-- état interne (tests)
function Anomalies.state()
	return st
end

return Anomalies

--!strict
-- Butin de la battle royale, comme le serveur du web (src/server.js : spawnTable, openCrate, rollRarity) :
-- ce qu'on trouve au sol et dans les coffres. Le tirage passe par une fonction rnd() qui rend un nombre de [0, 1[.
local Config = require("../Data/Config") :: any

export type Item = { k: string, key: string, rar: number, n: number }
type Rnd = () -> number

local Loot = {}

-- poids des armes au sol (ordre du web) et des raretés : sol, coffre, reliquaire
Loot.WEAPON_WEIGHTS = {
	{ "aiguille", 22 },
	{ "tonnerre", 11 },
	{ "ruche", 19 },
	{ "strate", 15 },
	{ "bullpup", 10 },
	{ "faucheuse", 9 },
	{ "eventail", 15 },
	{ "vigie", 8 },
	{ "lancier", 7 },
	{ "refracteur", 11 },
}
Loot.RAR_WEIGHTS = { { 60, 27, 10, 3 }, { 22, 40, 27, 11 }, { 0, 0, 25, 75 } }

local function weightedKey(rnd: Rnd, list: { { any } }): string
	local tot = 0
	for _, e in list do
		tot += e[2]
	end
	local r = rnd() * tot
	for _, e in list do
		r -= e[2]
		if r <= 0 then
			return e[1]
		end
	end
	return list[1][1]
end

-- index de 0 à n-1, comme RNG.weightedIndex du web
local function weightedIndex(rnd: Rnd, w: { number }): number
	local tot = 0
	for _, v in w do
		tot += v
	end
	local r = rnd() * tot
	for i, v in w do
		r -= v
		if r <= 0 then
			return i - 1
		end
	end
	return #w - 1
end

local function pick<T>(rnd: Rnd, list: { T }): T
	return list[math.floor(rnd() * #list) + 1]
end

-- rareté : 0 commun … 3 légendaire ; q = 0 au sol, 1 en coffre (ou anomalie « ruée vers l'or »), 2 reliquaire
function Loot.rarity(rnd: Rnd, q: number): number
	return weightedIndex(rnd, Loot.RAR_WEIGHTS[q + 1])
end

function Loot.weapon(rnd: Rnd): string
	return weightedKey(rnd, Loot.WEAPON_WEIGHTS)
end

local function ammoFor(key: string, packs: number): Item
	local ammo = Config.WEAPONS[key].ammo
	return { k = "a", key = ammo, rar = 0, n = Config.AMMO[ammo].pack * packs }
end

-- Une place de butin au sol : une arme et ses munitions, des munitions, des soins, du bouclier, une plaque ou une grenade
function Loot.spot(rnd: Rnd, q: number): { Item }
	local roll = rnd()
	if roll < 0.34 then
		local key = Loot.weapon(rnd)
		return { { k = "w", key = key, rar = Loot.rarity(rnd, q), n = 1 }, ammoFor(key, 1) }
	elseif roll < 0.56 then
		local key = pick(rnd, Config.AMMO_KEYS)
		return { { k = "a", key = key, rar = 0, n = Config.AMMO[key].pack } }
	elseif roll < 0.70 then
		local key = if rnd() < 0.72 then "pansement" else "kit"
		return { { k = "i", key = key, rar = if key == "kit" then 2 else 0, n = if key == "pansement" then 2 else 1 } }
	elseif roll < 0.84 then
		local key = if rnd() < 0.72 then "cellule" else "batterie"
		return { { k = "i", key = key, rar = if key == "batterie" then 2 else 1, n = if key == "cellule" then 2 else 1 } }
	elseif roll < 0.93 then
		return { { k = "r", key = "plaque", rar = Loot.rarity(rnd, q), n = 1 } }
	end
	return { { k = "i", key = if rnd() < 0.6 then "onde" else "brume", rar = 1, n = 1 } }
end

-- Contenu d'un coffre (q = 1) ou d'un reliquaire légendaire (q = 2). gold : anomalie « ruée vers l'or »
function Loot.crate(rnd: Rnd, q: number, gold: boolean?): { Item }
	local items: { Item } = {}
	if q == 2 then
		local key = if rnd() < 0.5 then "orage" else pick(rnd, { "lancier", "strate", "refracteur", "ruche" })
		table.insert(items, { k = "w", key = key, rar = 3, n = 1 })
		table.insert(items, ammoFor(key, 2))
		table.insert(items, { k = "r", key = "plaque", rar = if rnd() < 0.5 then 3 else 2, n = 1 })
		table.insert(items, { k = "i", key = "batterie", rar = 2, n = 2 })
		table.insert(items, { k = "i", key = "kit", rar = 2, n = 1 })
		return items
	end
	local n = 3 + math.floor(rnd() * 2)
	local cq = if gold then 2 else 1
	local i = 0
	while i < n do
		local roll = rnd()
		if roll < 0.4 then
			local key = Loot.weapon(rnd)
			table.insert(items, { k = "w", key = key, rar = Loot.rarity(rnd, cq), n = 1 })
			table.insert(items, ammoFor(key, 1))
			i += 1
		elseif roll < 0.6 then
			table.insert(items, { k = "r", key = "plaque", rar = Loot.rarity(rnd, cq), n = 1 })
		elseif roll < 0.8 then
			table.insert(items, if rnd() < 0.5 then { k = "i", key = "batterie", rar = 2, n = 1 } else { k = "i", key = "kit", rar = 2, n = 1 })
		else
			table.insert(items, { k = "i", key = pick(rnd, { "cellule", "pansement", "onde", "brume" }), rar = 1, n = 2 })
		end
		i += 1
	end
	return items
end

-- objet valide (reçu d'un client ou d'une table) : clé connue, rareté et quantité bornées
function Loot.valid(it: any): Item?
	if type(it) ~= "table" or type(it.k) ~= "string" or type(it.key) ~= "string" then
		return nil
	end
	local known = (it.k == "w" and Config.WEAPONS[it.key] ~= nil and it.key ~= "fists")
		or (it.k == "a" and Config.AMMO[it.key] ~= nil)
		or (it.k == "i" and Config.ITEMS[it.key] ~= nil)
		or (it.k == "r" and it.key == "plaque")
	if not known then
		return nil
	end
	local rar = math.clamp(math.floor(tonumber(it.rar) or 0), 0, 3)
	local n = math.clamp(math.floor(tonumber(it.n) or 1), 1, 400)
	return { k = it.k, key = it.key, rar = rar, n = n }
end

return Loot

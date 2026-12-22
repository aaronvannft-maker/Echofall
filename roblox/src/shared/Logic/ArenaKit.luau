--!strict
-- Arène, mêmes règles que le serveur du web (src/server.js : ARENA_KITS, arenaKit, startRound) :
-- équipement imposé, différent à chaque manche ; règle de manche (la première est classique, puis les
-- variantes dans un ordre tiré au sort) ; placement des combattants en spirale autour de leur secteur.
local Config = require("../Data/Config") :: any

local ArenaKit = {}

ArenaKit.RULES = { "lowgrav", "anchor", "snipers", "normal" }
ArenaKit.SIZES = { 1, 2, 3, 4 } -- 1v1 à 4v4
ArenaKit.ROUNDS = { 1, 3, 5, 7, 9 } -- manches au maximum (le premier à la majorité gagne)
ArenaKit.LOWGRAV = 0.38 -- gravité de la règle « Faible gravité »
ArenaKit.FISTS_K = 1.8 -- poings plus forts avec la règle « Ancre seulement »
ArenaKit.LIVE_DELAY = 3 -- secondes de gel au début de chaque manche (aucun dégât)

-- armes de chaque manche : { arme, rareté (0 commune … 3 légendaire) }
local KITS = {
	{ { "strate", 2 }, { "eventail", 2 } },
	{ { "ruche", 2 }, { "vigie", 2 } },
	{ { "faucheuse", 2 }, { "tonnerre", 2 } },
	{ { "refracteur", 2 }, { "eventail", 1 } },
	{ { "strate", 3 }, { "tonnerre", 2 } },
	{ { "ruche", 3 }, { "lancier", 2 } },
	{ { "vigie", 3 }, { "faucheuse", 2 } },
	{ { "bullpup", 2 }, { "eventail", 2 } },
}
local SNIPERS = { { "lancier", 3 }, { "vigie", 3 } }

export type Kit = {
	slots: { { key: string, rar: number, mag: number } | false },
	ammo: { [string]: number },
	items: { [string]: number },
	armor: number, -- rareté de la plaque (2 : 100 de bouclier)
}

local function empty(): ({ [string]: number }, { [string]: number })
	local ammo, items = {}, {}
	for _, k in Config.AMMO_KEYS do
		ammo[k] = 0
	end
	for _, k in Config.ITEM_KEYS do
		items[k] = 0
	end
	return ammo, items
end

-- équipement de la manche n (à partir de 1) avec la règle rule
function ArenaKit.kit(round: number, rule: string): Kit
	local ammo, items = empty()
	items.pansement, items.cellule, items.brume = 3, 2, 1
	if rule == "anchor" then
		items.onde = 2
		return { slots = { false, false }, ammo = ammo, items = items, armor = 2 }
	end
	items.onde = 1
	local k = if rule == "snipers" then SNIPERS else KITS[(round - 1) % #KITS + 1]
	local slots = {}
	for i, w in k do
		local W = Config.WEAPONS[w[1]]
		ammo[W.ammo] += Config.AMMO[W.ammo].pack * 4
		slots[i] = { key = w[1], rar = w[2], mag = W.mag }
	end
	return { slots = slots, ammo = ammo, items = items, armor = 2 }
end

-- règle de la manche n ; bag : variantes restantes (tirées au sort, remplies quand il est vide) ;
-- int(a, b) : entier au hasard entre a et b
function ArenaKit.rule(round: number, bag: { string }, int: (number, number) -> number): string
	if #bag == 0 then
		for _, r in ArenaKit.RULES do
			table.insert(bag, r)
		end
		for i = #bag, 2, -1 do
			local j = int(1, i)
			bag[i], bag[j] = bag[j], bag[i]
		end
	end
	if round == 1 then
		return "normal"
	end
	return table.remove(bag) :: string
end

-- décalage (mètres) du i-ème combattant (à partir de 0) autour du centre de son secteur
function ArenaKit.spot(i: number): (number, number)
	if i == 0 then
		return 0, 0
	end
	local ang, r = i * 2.39, 3 + i * 1.6
	return math.cos(ang) * r, math.sin(ang) * r
end

-- équipe du i-ème combattant (à partir de 1) : on alterne, comme le web
function ArenaKit.team(i: number): number
	return (i - 1) % 2 + 1
end

-- fin de manche : survivants par équipe → (équipe gagnante ou 0, match terminé ?)
function ArenaKit.decide(alive1: number, alive2: number, score: { number }, round: number, need: number, max: number): (number?, boolean)
	if alive1 > 0 and alive2 > 0 then
		return nil, false
	end
	local win = if alive1 > 0 then 1 elseif alive2 > 0 then 2 else 0
	if win > 0 then
		score[win] += 1
	end
	return win, score[1] >= need or score[2] >= need or round >= max
end

function ArenaKit.valid(list: { number }, v: any, default: number): number
	return if table.find(list, v) then v else default
end

return ArenaKit

-- Combat : butin, inventaire (ramassage, fusion, échange, rechargement, soins) et dégâts, comme le web
local Loot = require("../src/shared/Logic/Loot")
local Inventory = require("../src/shared/Logic/Inventory")
local Combat = require("../src/shared/Logic/Combat")
local Config = require("../src/shared/Data/Config")

return function(T)
	-- tirage prévisible
	local function seq(list)
		local i = 0
		return function()
			i += 1
			return list[(i - 1) % #list + 1]
		end
	end

	-- raretés : poids du sol (60/27/10/3) ; reliquaire jamais commun
	T.eq(Loot.rarity(seq({ 0 }), 0), 0, "rareté minimale au sol : commun")
	T.eq(Loot.rarity(seq({ 0.999 }), 0), 3, "rareté maximale : légendaire")
	T.eq(Loot.rarity(seq({ 0.01 }), 2), 2, "reliquaire : au moins épique")
	-- place de butin : 34 % arme + munitions
	local spot = Loot.spot(seq({ 0.1, 0.0, 0.0 }), 0)
	T.eq(#spot, 2, "arme au sol avec ses munitions")
	T.eq(spot[1].k, "w", "arme")
	T.eq(spot[2].key, Config.WEAPONS[spot[1].key].ammo, "munitions de l'arme")
	-- coffre : 3 ou 4 lots, reliquaire : 5 lots dont une arme légendaire
	local st = 7
	local function lcg()
		st = (st * 1103515245 + 12345) % 2147483648
		return st / 2147483648
	end
	for _ = 1, 200 do
		local c = Loot.crate(lcg, 1)
		T.ok(#c >= 3 and #c <= 5, "coffre : 3 à 5 objets")
	end
	local relic = Loot.crate(seq({ 0.2, 0.3 }), 2)
	T.eq(#relic, 5, "reliquaire : 5 objets")
	T.eq(relic[1].rar, 3, "reliquaire : arme légendaire")
	-- validation d'un objet reçu
	T.eq(Loot.valid({ k = "w", key = "fists", rar = 0, n = 1 }), nil, "les poings ne se lâchent pas")
	T.eq(Loot.valid({ k = "w", key = "strate", rar = 9, n = -3 }), { k = "w", key = "strate", rar = 3, n = 1 }, "rareté et quantité bornées")
	T.eq(Loot.valid({ k = "x", key = "strate" }), nil, "type inconnu refusé")

	-- inventaire : première arme équipée, fusion, échange
	local inv = Inventory.new()
	T.eq(Inventory.activeKey(inv), "fists", "départ aux poings")
	local r = Inventory.take(inv, { k = "w", key = "strate", rar = 0, n = 1 })
	T.eq(inv.active, 1, "première arme en main")
	T.eq(r.reload, false, "pas de rechargement sans munitions")
	Inventory.take(inv, { k = "a", key = "heavy", rar = 0, n = 20 })
	T.eq(inv.ammo.heavy, 20, "munitions lourdes")
	r = Inventory.take(inv, { k = "w", key = "strate", rar = 0, n = 1 })
	T.eq(r.fused, 1, "même arme, même rareté : fusion en rare")
	T.eq((inv.slots[1] :: any).rar, 1, "rareté montée")
	Inventory.take(inv, { k = "w", key = "eventail", rar = 2, n = 1 })
	T.eq((inv.slots[2] :: any).key, "eventail", "2e emplacement rempli")
	T.eq(inv.active, 1, "l'arme en main ne change pas quand on remplit le 2e emplacement")
	-- rechargement
	T.eq(Inventory.canReload(inv), true, "rechargement possible")
	Inventory.finishReload(inv)
	T.eq((inv.slots[1] :: any).mag, 20, "chargeur de 28 rempli avec les 20 munitions")
	T.eq(inv.ammo.heavy, 0, "réserve vidée")
	local ok, why = Inventory.canReload(inv)
	T.eq(ok, false, "plus de munitions")
	T.eq(why, "vide", "raison : vide")
	-- échange : l'arme en main est lâchée, son chargeur rendu à la réserve
	r = Inventory.take(inv, { k = "w", key = "lancier", rar = 3, n = 1 })
	T.eq(#r.drops, 1, "ancienne arme lâchée")
	T.eq(r.drops[1].key, "strate", "c'est l'arme en main")
	T.eq(inv.ammo.heavy, 20, "chargeur rendu en munitions")
	T.eq((inv.slots[1] :: any).key, "lancier", "nouvelle arme à sa place")
	-- munitions au-delà du maximum : le reste est reposé au sol
	r = Inventory.take(inv, { k = "a", key = "shells", rar = 0, n = 50 })
	T.eq(inv.ammo.shells, 40, "cartouches au maximum")
	T.eq(r.drops[1].n, 10, "10 cartouches reposées")
	-- plaques : seulement si meilleure, l'ancienne est lâchée
	T.eq(Inventory.canTake(inv, { k = "r", key = "plaque", rar = 1, n = 1 }), true, "première plaque")
	Inventory.take(inv, { k = "r", key = "plaque", rar = 1, n = 1 })
	T.eq(Inventory.shieldMax(inv), 75, "plaque rare : bouclier 75")
	T.eq(Inventory.canTake(inv, { k = "r", key = "plaque", rar = 0, n = 1 }), false, "plaque moins bonne refusée")
	r = Inventory.take(inv, { k = "r", key = "plaque", rar = 3, n = 1 })
	T.eq(r.drops[1].rar, 1, "ancienne plaque lâchée")
	-- soins
	Inventory.take(inv, { k = "i", key = "kit", rar = 2, n = 1 })
	T.eq(Inventory.canUse(inv, "kit", 100, 0), false, "PV pleins : pas de soin")
	T.eq(Inventory.canUse(inv, "kit", 40, 0), true, "soin utile")
	T.eq(Inventory.bestUse(inv, "heal", 30, 0), "kit", "PV bas : le kit")
	T.eq(select(2, Inventory.canUse(inv, "cellule", 100, 0)), "u_none", "pas de cellule")
	-- tout lâcher à la mort
	local all = Inventory.all(inv)
	T.ok(#all >= 5, "armes, munitions, objets et plaque lâchés")

	-- lâcher depuis l'écran d'inventaire
	local d = Inventory.new()
	Inventory.take(d, { k = "w", key = "strate", rar = 1, n = 1 })
	Inventory.take(d, { k = "w", key = "vigie", rar = 0, n = 1 })
	Inventory.switch(d, 1)
	local s1 = d.slots[1] :: any
	s1.mag = 10
	local ammoKey = Config.WEAPONS.strate.ammo
	local before = d.ammo[ammoKey]
	local w = Inventory.drop(d, "w", 1) :: any
	T.eq({ w.k, w.key, w.rar }, { "w", "strate", 1 }, "l'arme tombe avec sa rareté")
	T.eq(d.ammo[ammoKey], before + 10, "le chargeur retourne aux munitions")
	T.eq(d.active, 2, "on passe à l'autre arme")
	T.eq(Inventory.drop(d, "w", 1), nil, "emplacement vide : rien")
	Inventory.drop(d, "w", 2)
	T.eq(d.active, Inventory.FISTS, "plus d'arme : les poings")
	d.ammo[ammoKey] = Config.AMMO[ammoKey].pack + 3
	local am = Inventory.drop(d, "a", ammoKey) :: any
	T.eq({ am.n, d.ammo[ammoKey] }, { Config.AMMO[ammoKey].pack, 3 }, "un paquet de munitions")
	d.items.pansement = 2
	local it = Inventory.drop(d, "i", "pansement") :: any
	T.eq({ it.key, d.items.pansement }, { "pansement", 1 }, "un objet à la fois")
	T.eq(Inventory.drop(d, "i", "inconnu"), nil, "objet inconnu refusé")

	-- dégâts
	T.eq(Combat.bullet("strate", 0, 10, false), 19, "fusil d'assaut commun à courte portée")
	T.eq(Combat.bullet("strate", 3, 10, true), 19 * 1.4 * 1.8, "légendaire, tête", 1e-6)
	T.eq(Combat.falloff(Config.WEAPONS.strate, 160), 0.55, "chute maximale en bout de portée")
	T.eq(Combat.bullet("refracteur", 0, 5, false, 1.5), 7 * 1.9, "laser chauffé : x1,9", 1e-6)
	local hp, sh, took = Combat.hurt(100, 30, 50)
	T.eq({ hp, sh, took }, { 80, 0, 50 }, "le bouclier encaisse d'abord")
	hp, sh, took = Combat.hurt(10, 0, 50)
	T.eq({ hp, sh, took }, { 0, 0, 10 }, "dégâts bornés aux PV restants")
	T.eq(Combat.splash(80, 0, 5), 80, "explosion au centre")
	T.eq(Combat.splash(80, 6, 5), 0, "hors du rayon")
	T.eq({ Combat.heal("batterie", 50, 0, 100) }, { 50, 100 }, "batterie : bouclier au maximum de la plaque")
end

-- Arène : kits des manches comme le web, règles (la première classique), équipes alternées, fin de manche
return function(T)
	local ArenaKit = require("../src/shared/Logic/ArenaKit")
	local k1 = ArenaKit.kit(1, "normal")
	T.eq(k1.slots[1] and k1.slots[1].key, "strate", "manche 1 : fusil d'assaut")
	T.eq(k1.slots[2] and k1.slots[2].key, "eventail", "manche 1 : fusil à pompe")
	T.eq(k1.slots[1] and k1.slots[1].rar, 2, "rareté épique")
	T.ok(k1.ammo.shells > 0 and k1.ammo.light + k1.ammo.heavy + k1.ammo.energy > 0, "munitions des deux armes")
	T.eq(k1.armor, 2, "plaque à 100 de bouclier")
	T.eq(k1.items.pansement, 3, "3 pansements")
	T.eq(ArenaKit.kit(9, "normal").slots[1] and ArenaKit.kit(9, "normal").slots[1].key, "strate", "les kits reviennent après 8 manches")
	local sn = ArenaKit.kit(4, "snipers")
	T.eq(sn.slots[1] and sn.slots[1].key, "lancier", "tireurs d'élite : lancier")
	T.eq(sn.slots[2] and sn.slots[2].key, "vigie", "tireurs d'élite : vigie")
	local an = ArenaKit.kit(3, "anchor")
	T.ok(an.slots[1] == false and an.slots[2] == false, "ancre seulement : aucune arme")
	T.eq(an.items.onde, 2, "ancre seulement : 2 grenades à onde")
	local bag, rnd = {}, math.random
	T.eq(ArenaKit.rule(1, bag, rnd), "normal", "première manche classique")
	local seen = {}
	for n = 2, 5 do
		seen[ArenaKit.rule(n, bag, rnd)] = true
	end
	local count = 0
	for _ in seen do
		count += 1
	end
	T.ok(count >= 3, "les variantes changent d'une manche à l'autre")
	T.eq(ArenaKit.team(1), 1, "équipes alternées (1)")
	T.eq(ArenaKit.team(2), 2, "équipes alternées (2)")
	T.eq(ArenaKit.team(3), 1, "équipes alternées (3)")
	local x0, z0 = ArenaKit.spot(0)
	T.eq(x0 + z0, 0, "le premier au centre du secteur")
	local x3, z3 = ArenaKit.spot(3)
	T.ok(math.abs(math.sqrt(x3 * x3 + z3 * z3) - 7.8) < 1e-6, "spirale autour du centre")
	local score = { 0, 0 }
	local win, over = ArenaKit.decide(2, 1, score, 1, 2, 3)
	T.eq(win, nil, "deux équipes en vie : la manche continue")
	win, over = ArenaKit.decide(1, 0, score, 1, 2, 3)
	T.eq(win, 1, "équipe 1 gagne la manche")
	T.ok(not over, "1 – 0 au meilleur des 3 : on continue")
	win, over = ArenaKit.decide(0, 2, score, 2, 2, 3)
	T.eq(win, 2, "équipe 2 égalise")
	win, over = ArenaKit.decide(0, 0, score, 3, 2, 3)
	T.eq(win, 0, "tout le monde mort : égalité")
	T.ok(over, "dernière manche : fin du match")
	T.eq(ArenaKit.valid(ArenaKit.SIZES, 9, 1), 1, "taille invalide → 1v1")
	T.eq(ArenaKit.valid(ArenaKit.ROUNDS, 5, 3), 5, "5 manches accepté")
end

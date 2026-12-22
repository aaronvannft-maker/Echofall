-- Réglages du salon (comme le web) : valeurs par défaut, validation, tirage de la partie, file d'attente
local LobbyCfg = require("../src/shared/Logic/LobbyCfg")

return function(T)
	local c = LobbyCfg.defaults()
	T.eq(c, { game = "br", mode = 1, fill = 30, botLevel = 1, speed = 1, aSize = 1, rounds = 3, sbBots = 1, sbCount = 12, names = 1, creative = 0, map = "random", anom = "random" }, "réglages par défaut du web")

	T.ok(LobbyCfg.set(c, "game", "arena") and c.game == "arena", "mode de jeu arène")
	T.ok(not LobbyCfg.set(c, "game", "deathmatch") and c.game == "arena", "mode de jeu inconnu refusé")
	T.ok(LobbyCfg.set(c, "map", "givre") and c.map == "givre", "carte choisie")
	T.ok(not LobbyCfg.set(c, "map", "lune"), "carte inconnue refusée")
	T.ok(LobbyCfg.set(c, "anom", "none") and LobbyCfg.set(c, "anom", "brume") and c.anom == "brume", "anomalie choisie")
	T.ok(not LobbyCfg.set(c, "anom", "zzz"), "anomalie inconnue refusée")
	T.ok(LobbyCfg.set(c, "speed", 1.3) and c.speed == 1.3, "rythme long")
	T.ok(not LobbyCfg.set(c, "speed", 2), "rythme inconnu refusé")
	T.ok(LobbyCfg.set(c, "fill", 99) and c.fill == 32, "participants bornés à 32")
	T.ok(LobbyCfg.set(c, "fill", 0) and c.fill == 1, "au moins 1 participant")
	T.ok(LobbyCfg.set(c, "sbCount", 7.6) and c.sbCount == 7, "nombre de bots entier")
	T.ok(not LobbyCfg.set(c, "rounds", 4), "nombre de manches pair refusé")
	T.ok(not LobbyCfg.set(c, "fill", "30"), "texte refusé pour un nombre")
	T.ok(not LobbyCfg.set(c, "inconnu", 1), "réglage inconnu refusé")

	local clean = LobbyCfg.clean({ game = "sandbox", sbCount = 50, names = 3, map = "nope" })
	T.eq({ clean.game, clean.sbCount, clean.names, clean.map }, { "sandbox", 24, 1, "random" }, "réglages reçus nettoyés")

	-- tirage de la partie
	local r = 0
	local function rnd()
		r = (r + 0.37) % 1
		return r
	end
	local br = LobbyCfg.defaults()
	local p = LobbyCfg.pick(br, 2, rnd, { map = "archipel", anom = "lune" })
	T.ok(p.map ~= "archipel", "carte au hasard : jamais deux fois de suite la même")
	T.ok(p.anom ~= nil and p.anom ~= "lune", "anomalie au hasard en battle royale, différente de la précédente")
	T.eq({ p.total, p.team, p.speed }, { 30, 1, 1 }, "battle royale : 30 participants, solo, rythme normal")
	LobbyCfg.set(br, "map", "dunes")
	LobbyCfg.set(br, "anom", "none")
	LobbyCfg.set(br, "mode", 3)
	LobbyCfg.set(br, "fill", 10)
	LobbyCfg.set(br, "speed", 0.7)
	p = LobbyCfg.pick(br, 12, rnd)
	T.eq({ p.map, p.anom, p.total, p.team, p.speed }, { "dunes", nil, 12, 3, 0.7 }, "choix de l'hôte respectés, assez de places pour tous les joueurs")
	LobbyCfg.set(br, "game", "ranked")
	p = LobbyCfg.pick(br, 3, rnd)
	T.ok(p.map ~= "dunes" or p.anom ~= nil, "classé : carte et anomalie toujours au hasard")
	T.eq({ p.total, p.speed }, { 30, 1 }, "classé : 30 participants, rythme normal")
	local ar = LobbyCfg.defaults()
	LobbyCfg.set(ar, "game", "arena")
	LobbyCfg.set(ar, "aSize", 3)
	p = LobbyCfg.pick(ar, 2, rnd)
	T.eq({ p.anom, p.total, p.team }, { nil, 6, 3 }, "arène 3v3 : pas d'anomalie, 6 combattants")
	local sb = LobbyCfg.defaults()
	LobbyCfg.set(sb, "game", "sandbox")
	T.eq(LobbyCfg.pick(sb, 2, rnd).total, 14, "bac à sable : joueurs + 12 bots")
	LobbyCfg.set(sb, "sbBots", 0)
	T.eq(LobbyCfg.pick(sb, 2, rnd).total, 2, "bac à sable sans bots")
	T.eq(LobbyCfg.pick(sb, 2, rnd).anom, nil, "bac à sable : anomalie au hasard seulement en battle royale")

	-- file d'attente : seuls les groupes aux mêmes réglages sont réunis
	T.eq(LobbyCfg.queueKey(LobbyCfg.defaults()), LobbyCfg.queueKey(LobbyCfg.clean({})), "mêmes réglages, même file")
	T.ok(LobbyCfg.queueKey(LobbyCfg.defaults()) ~= LobbyCfg.queueKey(br), "réglages différents, files différentes")
end

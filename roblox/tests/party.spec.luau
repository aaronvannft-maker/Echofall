-- Groupes d'amis du salon : arrivée, code, rejoindre, expulser, quitter, départ du chef, retour de partie
local Party = require("../src/shared/Logic/Party")

return function(T)
	-- générateur de codes prévisible pour les tests
	local n = 0
	local R = Party.registry(function()
		n += 1
		return string.format("AAA%02d", n)
	end)

	-- codes
	local seq = { 0, 0.5, 0.999, 0.1, 0.3 }
	local i = 0
	local code = Party.makeCode(function()
		i += 1
		return seq[i]
	end)
	T.eq(#code, 5, "code de 5 caractères")
	T.eq(Party.normalize(code), code, "un code généré est valide")
	T.eq(Party.normalize(" k7x-qp "), "K7XQP", "code saisi : minuscules, espaces et tirets acceptés")
	T.eq(Party.normalize("K7XQ0"), nil, "code avec un 0 refusé")
	T.eq(Party.normalize("K7XQ"), nil, "code trop court refusé")

	-- arrivée : chacun est chef de son groupe solo
	local a = Party.add(R, 1)
	local b = Party.add(R, 2)
	T.eq(a.members, { 1 }, "arrivée : groupe solo")
	T.eq(a.leader, 1, "arrivée : chef de son groupe")
	T.ok(a.code ~= b.code, "chaque groupe a son propre code")

	-- rejoindre par code
	local ok, err, old = Party.join(R, 2, a.code)
	T.ok(ok and err == nil, "rejoindre un groupe par son code")
	T.eq(old, nil, "l'ancien groupe solo disparaît")
	T.eq(R.byCode[b.code], nil, "le code de l'ancien groupe solo est libéré")
	T.eq(a.members, { 1, 2 }, "le groupe compte les deux joueurs")
	T.eq({ Party.join(R, 2, a.code) }, { false, "deja" }, "rejoindre son propre groupe : refusé")
	T.eq({ Party.join(R, 3, "ZZZZZ") }, { false, "introuvable" }, "code inconnu : refusé")

	-- groupe plein
	for uid = 10, 10 + Party.MAX - 3 do
		Party.add(R, uid)
		Party.join(R, uid, a.code)
	end
	T.eq(#a.members, Party.MAX, "groupe rempli jusqu'au maximum")
	Party.add(R, 99)
	T.eq({ Party.join(R, 99, a.code) }, { false, "plein" }, "groupe plein : refusé")

	-- expulsion
	T.eq({ Party.kick(R, 2, 1) }, { false, "pas_chef" }, "un membre ne peut pas expulser")
	T.eq({ Party.kick(R, 1, 1) }, { false, "pas_membre" }, "le chef ne s'expulse pas lui-même")
	T.eq({ Party.kick(R, 1, 99) }, { false, "pas_membre" }, "on n'expulse pas un joueur d'un autre groupe")
	local kok, _, solo = Party.kick(R, 1, 2)
	T.ok(kok, "le chef expulse un membre")
	T.eq(solo and solo.members, { 2 }, "l'expulsé repart avec un groupe solo")
	T.eq(solo and solo.leader, 2, "l'expulsé est chef de son nouveau groupe")
	T.ok(table.find(a.members, 2) == nil, "l'expulsé n'est plus dans le groupe")

	-- quitter
	local mine, left = Party.leave(R, 10)
	T.eq(mine.members, { 10 }, "quitter : groupe solo")
	T.eq(left, a, "quitter : l'ancien groupe est à prévenir")

	-- départ du chef : le plus ancien membre restant prend la tête
	local gone = Party.remove(R, 1)
	T.eq(gone, a, "départ du chef : le groupe reste")
	T.eq(a.leader, a.members[1], "départ du chef : le plus ancien membre devient chef")
	T.ok(not Party.isLeader(R, 1), "un joueur parti n'est plus chef")
	T.ok(Party.isLeader(R, a.leader), "le nouveau chef peut lancer la partie")

	-- code déjà pris sur un autre serveur : nouveau code, même groupe
	local before = a.code
	local after = Party.recode(R, a)
	T.ok(after ~= before and R.byCode[after] == a and R.byCode[before] == nil, "nouveau code pour le groupe")

	-- dernier membre parti : le code est libéré
	local x = Party.add(R, 50)
	T.eq(Party.remove(R, 50), nil, "départ du dernier membre : rien à prévenir")
	T.eq(R.byCode[x.code], nil, "départ du dernier membre : code libéré")

	-- retour de partie : même code, le chef reprend la tête en arrivant (même s'il arrive en dernier)
	local R2 = Party.registry(function()
		return "BBBBB"
	end)
	local g = Party.restore(R2, 7, "QWERT", 5)
	Party.restore(R2, 8, "QWERT", 5)
	T.eq(g.leader, 7, "retour : premier arrivé chef en attendant")
	Party.restore(R2, 5, "QWERT", 5)
	T.eq(g.leader, 5, "retour : le chef reprend la tête")
	T.eq(g.members, { 7, 8, 5 }, "retour : tout le groupe est reformé")
	T.eq(R2.byCode.QWERT, g, "retour : le code est conservé")

	-- PRÊT : la manche démarre quand tout le groupe est prêt ; un départ retire l'état prêt
	local R2 = Party.registry(function()
		n += 1
		return string.format("RDY%02d", n)
	end)
	local g = Party.add(R2, 10)
	Party.join(R2, 11, g.code)
	T.eq(g.cfg.game, "br", "nouveau groupe : réglages par défaut du web")
	T.ok(not Party.setReady(R2, 10, true), "un seul membre prêt sur deux")
	T.ok(Party.setReady(R2, 11, true), "tout le monde est prêt")
	T.ok(not Party.setReady(R2, 11, false), "un membre annule")
	Party.setReady(R2, 11, true)
	Party.leave(R2, 11)
	T.eq(g.ready[11], nil, "quitter le groupe retire l'état prêt")
	T.ok(Party.allReady(g), "le membre restant est prêt")
	-- retour de partie : les réglages du salon reviennent avec le groupe
	local back = Party.restore(R2, 20, "BACK1", 20, { game = "arena", aSize = 2 })
	T.eq({ back.cfg.game, back.cfg.aSize }, { "arena", 2 }, "réglages du groupe restaurés au retour de partie")
end

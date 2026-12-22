-- Paramètres : valeurs par défaut du web, bornes et pas, listes, touches remplacées et échangées.
return function(T)
	local Settings = require("../src/shared/Logic/Settings")
	local d = Settings.defaults()
	T.eq({ d.fov, d.master, d.music, d.adsHold, d.crosshair, d.crossColor }, { 70, 0.8, 0.35, true, "cross", "#ffffff" }, "valeurs par défaut", 1e-9)
	T.eq(d.binds, {}, "aucune touche remplacée")
	-- reçu du client : bornes, pas, types et clés inconnues
	local c = Settings.clean({ fov = 999, master = 0.43, adsHold = "oui", crosshair = "étoile", crossColor = "#ff5c74", pirate = 1, music = 0 / 0 })
	T.eq(c.fov, 100, "champ de vision borné")
	T.eq(c.master, 0.4, "volume au pas de 0,1", 1e-9)
	T.eq(c.adsHold, true, "booléen invalide : défaut")
	T.eq(c.crosshair, "cross", "forme inconnue : défaut")
	T.eq(c.crossColor, "#ff5c74", "couleur de la liste gardée")
	T.eq(c.pirate, nil, "clé inconnue ignorée")
	T.eq(c.music, 0.35, "NaN : défaut", 1e-9)
	-- touches : actions connues et noms plausibles seulement
	local b = Settings.clean({ binds = { reload = "H", fly = "K", grapple = "F", map = "bad key!", inventory = string.rep("A", 30) } }).binds
	T.eq(b, { reload = "H" }, "remplacements valides seulement (identique au défaut retiré)")
	-- pas et listes
	T.eq(Settings.step("fov", 70, 1), 75, "+5°")
	T.eq(Settings.step("fov", 100, 1), 100, "plafond")
	T.eq(Settings.step("master", 0, -1), 0, "plancher")
	T.eq(Settings.step("crosshair", "cross", -1), "none", "liste qui boucle")
	-- réaffectation avec échange
	local r = Settings.rebind(Settings.KEYS, {}, "grapple", "Q")
	T.eq(r, { grapple = "Q", pulse = "F" }, "l'ancienne touche passe à l'action déplacée")
	local back = Settings.rebind(Settings.KEYS, r, "grapple", "F")
	T.eq(back, {}, "retour au défaut : plus aucun remplacement")
	T.eq(Settings.rebind(Settings.KEYS, {}, "vol", "Z"), {}, "action inconnue refusée")
	local map = Settings.keymap(Settings.KEYS, { reload = "H" })
	T.eq({ map.H, map.R, map.E }, { "reload", nil, "interact" }, "touche → action")
	local pad = Settings.rebind(Settings.PAD, {}, "jump", "ButtonB")
	T.eq(pad, { jump = "ButtonB", crouch = "ButtonA" }, "manette : échange A et B")
end

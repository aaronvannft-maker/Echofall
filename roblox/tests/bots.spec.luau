-- Bots : réglages par niveau, précision des tirs et intérêt des objets, comme le web (src/server.js)
local BotLogic = require("../src/shared/Logic/BotLogic")
local Inventory = require("../src/shared/Logic/Inventory")

return function(T)
	T.eq(BotLogic.bv("see", 0), 34, "repérage recrue")
	T.eq(BotLogic.bv("see", 4), 78, "repérage maître")
	T.eq(BotLogic.bv("acc", 1.5), (0.16 + 0.22) / 2, "précision entre deux niveaux", 1e-9)
	T.eq(BotLogic.bv("react", 9), 0.22, "niveau trop haut borné")

	local near = { d = 5, range = 46, engaged = 2, speed = 0, gliding = false, crouch = false }
	local far = { d = 46, range = 46, engaged = 2, speed = 0, gliding = false, crouch = false }
	T.ok(BotLogic.accuracy("strate", 2, near) > BotLogic.accuracy("strate", 2, far), "de près, ça touche plus")
	local fresh = table.clone(near)
	fresh.engaged = 0
	T.ok(BotLogic.accuracy("strate", 2, fresh) < BotLogic.accuracy("strate", 2, near), "premières balles imprécises")
	T.ok(BotLogic.accuracy("eventail", 2, near) > BotLogic.accuracy("strate", 2, near), "plombs plus faciles")
	T.eq(BotLogic.accuracy("fists", 2, near), 0.5, "poings : table fixe")
	T.ok(BotLogic.fireRange("lancier", 2) > BotLogic.fireRange("ruche", 2), "fusil de précision : tire de plus loin")

	local inv = Inventory.new()
	T.ok(BotLogic.want(inv, { k = "w", key = "strate", rar = 0, n = 1 }) >= 10, "sans arme : prend une arme")
	T.eq(BotLogic.want(inv, { k = "a", key = "heavy", rar = 0, n = 30 }), 0, "munitions inutiles sans arme")
	Inventory.take(inv, { k = "w", key = "strate", rar = 1, n = 1 })
	T.eq(BotLogic.want(inv, { k = "a", key = "heavy", rar = 0, n = 30 }), 4, "munitions de son arme")
	T.ok(BotLogic.want(inv, { k = "w", key = "strate", rar = 1, n = 1 }) >= 8, "même arme : fusion")
	T.ok(BotLogic.want(inv, { k = "r", key = "plate", rar = 2, n = 1 }) > 6, "plaque meilleure")
	T.ok(BotLogic.want(inv, { k = "i", key = "kit", rar = 0, n = 1 }) > 0, "soin utile")
end

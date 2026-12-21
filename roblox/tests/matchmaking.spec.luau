-- Recherche de partie : regroupement des groupes en file d'attente
local MM = require("../src/shared/Logic/Matchmaking")

return function(T)
	T.eq(MM.batch({}, 100), nil, "file vide")
	T.eq(MM.batch({ { code = "A", n = 2, t = 95 } }, 100), nil, "attend encore")
	local b = MM.batch({ { code = "A", n = 2, t = 70 }, { code = "B", n = 3, t = 90 } }, 100)
	T.eq(b and #b, 2, "le plus ancien a attendu 20 s : tout le monde part")
	local full = MM.batch({ { code = "A", n = 4, t = 99 }, { code = "B", n = 4, t = 99.5 }, { code = "C", n = 4, t = 99.6 }, { code = "D", n = 4, t = 99.7 }, { code = "E", n = 4, t = 99.8 }, { code = "F", n = 4, t = 99.9 } }, 100)
	T.eq(full and #full, 6, "24 joueurs : départ sans attendre")
	local queue = {}
	for i = 1, 9 do
		table.insert(queue, { code = "G" .. i, n = 4, t = 50 + i })
	end
	local capped = MM.batch(queue, 100)
	T.eq(capped and #capped, 7, "pas plus de 30 joueurs (7 groupes de 4)")
	T.eq(capped and capped[1], "G1", "les plus anciens d'abord")
end

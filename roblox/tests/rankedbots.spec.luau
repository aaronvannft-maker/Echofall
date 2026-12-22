-- Classé : niveau des bots selon leur cote et cote de référence des bots (mêmes formules que le web)
local Ranked = require("../src/shared/Logic/Ranked")

return function(T)
	T.eq(Ranked.botLvl(800), 0.8, "800 ELO : Recrue+")
	T.eq(Ranked.botLvl(0), 0.6, "plancher 0,6")
	T.eq(Ranked.botLvl(1592), 3, "1592 ELO : niveau 3")
	T.eq(Ranked.botLvl(2092), 4, "2092 ELO : Maître")
	T.eq(Ranked.botLvl(5000), 4, "plafond 4")
	T.eq(Ranked.botBase({}), 1000, "sans joueur : cote de départ")
	T.eq(Ranked.botBase({ 1000, 1400 }), 1270, "moyenne tirée vers le meilleur (0,65 / 0,35)")
	T.ok(Ranked.botLvl(1200) > Ranked.botLvl(1000), "plus de cote, bots plus forts")
end

-- Couteaux « Légende » : tirage à part, du plus rare au plus courant ; jamais dans les caisses normales
local Cases = require("../src/shared/Logic/Cases")

return function(T)
	local function legendOf(u: number): string?
		local it = Cases.legend(u) :: any
		return it and it.legend
	end
	T.eq(#Cases.LEGENDS, 7, "7 couteaux Légende")
	T.eq(legendOf(0), "meteore", "le plus rare d'abord")
	T.eq(legendOf(0.0028), "mille_echos", "le plus courant en dernier")
	T.eq(legendOf(0.003), nil, "rien au-delà de ≈ 0,285 %")
	local item = Cases.legend(0) :: any
	local cat, one = Cases.chance("couteaux", item)
	T.eq(cat, 1 / 1000000, "« 1 chance sur 1 000 000 »")
	T.eq(one, cat, "objet précis = catégorie")
	for _, kind in { "armes", "perso", "couteaux", "mixte" } do
		for _, it in Cases.pool(kind) do
			local k = if it.kind == "knife" then Cases.knifeById(it.id) else nil
			T.ok(not (k and k.legend), "pas de Légende dans la caisse " .. kind)
		end
	end
end

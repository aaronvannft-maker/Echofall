-- Caisses : « 1 chance sur X » (catégorie et objet précis) et noms affichés
local Cases = require("../src/shared/Logic/Cases")

return function(T)
	local item = Cases.roll("armes", function()
		return 0.999
	end)
	local cat, one = Cases.chance("armes", item)
	T.ok(cat > 0 and cat <= 1, "chance de la catégorie entre 0 et 1")
	T.ok(one <= cat, "l'objet précis est plus rare que sa catégorie")
	T.ok(Cases.itemName(item) ~= "?", "nom de l'objet tiré")
	local common = Cases.roll("armes", function()
		return 0
	end)
	local c2 = Cases.chance("armes", common)
	T.ok(c2 > cat, "le commun est plus fréquent que le plus rare")
end

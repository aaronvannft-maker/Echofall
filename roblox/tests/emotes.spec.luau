-- Émotes : les 8 du web, poses aux angles finis, mélange qui monte et retombe, pause sans fin
return function(T)
	local Emotes = require("../src/shared/Logic/Emotes")
	T.eq(#Emotes.KEYS, 8, "8 émotes comme le web")
	for _, k in Emotes.KEYS do
		T.ok(Emotes.valid(k), "émote connue " .. k)
		local p = Emotes.pose(k, 0.8, 1)
		local n = 0
		for _, v in p.joints do
			n += 1
			T.ok(v[1] == v[1] and v[2] == v[2] and v[3] == v[3], "angles finis " .. k)
		end
		T.ok(n >= 1, "au moins une articulation " .. k)
	end
	T.ok(not Emotes.valid("hack"), "émote inconnue refusée")
	T.ok(not Emotes.valid(3), "type refusé")
	T.eq(Emotes.weight("wave", 0), 0, "commence sans poids")
	T.eq(Emotes.weight("wave", 1), 1, "plein poids au milieu")
	T.ok(Emotes.weight("wave", 2.55) < 0.3, "retombe à la fin")
	T.eq(Emotes.weight("sit", 100), 1, "pause : sans fin")
	T.ok(Emotes.pose("sit", 1, 1).lift < -0.5, "assis : le corps descend")
	local idle = Emotes.pose("cheer", 0.5, 0)
	T.eq(next(idle.joints), nil, "poids nul : rien ne bouge")
end

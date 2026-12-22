-- Constructions du bac à sable : emprise tournée, collisions, placement sur la grille, porte franchie,
-- chrono, et codes de partage identiques à ceux du jeu web (calculés avec son algorithme).
return function(T)
	local Pieces = require("../src/shared/Logic/Pieces")
	local function v3(x, y, z)
		return { X = x, Y = y, Z = z } :: any
	end
	-- emprise : un mur tourné d'un quart de tour s'étend en profondeur
	local b = Pieces.box({ k = "wall", x = 10, y = 2, z = 5, r = 1 })
	T.eq({ b.minX, b.maxX, b.minZ, b.maxZ, b.maxY }, { 9.8, 10.2, 3, 7, 5 }, "mur tourné", 1e-9)
	-- collisions : la rampe garde sa pente, la porte a deux poteaux, le tremplin aucune
	local ramp = Pieces.cols({ k = "ramp", x = 0, y = 0, z = 0, r = 0 }, 3)[1]
	T.eq({ ramp.type, ramp.fx, ramp.fz, ramp.hl, ramp.hex }, { "ramp", -0, -1, 3, 3 }, "rampe vers -Z")
	T.eq(#Pieces.cols({ k = "gate", x = 0, y = 0, z = 0, r = 0 }, 1), 2, "deux poteaux")
	T.eq(#Pieces.cols({ k = "boost", x = 0, y = 0, z = 0, r = 0 }, 1), 0, "tremplin sans collision")
	T.ok(Pieces.pad({ k = "boost", x = 1, y = 0, z = 2, r = 2 }, 4) ~= nil, "tremplin pour les voitures")
	-- placement : sol plat à 2 m, visée au sol devant soi
	local flat = function()
		return 2
	end
	local pl = Pieces.place("floor", { hx = 4.4, hy = 2, hz = -7.6 }, 1, 0, flat, v3(0, 2, 0), 0)
	T.eq({ pl.x, pl.y, pl.z, pl.r, pl.ok }, { 4, 2, -8, 1, true }, "plateforme posée au sol, accrochée à la grille")
	local mid = Pieces.place("wall", { hx = 0, hy = 5.13, hz = -10 }, 0, 0, flat, v3(0, 2, 0), 0)
	T.eq(mid.y, 5.25, "en l'air : au quart de mètre")
	local onTop = Pieces.place("floor", { hx = 0, hy = 3, hz = 0, hit = { k = "wall", x = 0, y = 2, z = 0, r = 0 } }, 0, 0, flat, v3(9, 2, 9), 0)
	T.eq(onTop.y, 5, "plateforme empilée sur le mur")
	local below = Pieces.place("wall", { hx = 0, hy = 3, hz = 0, hit = { k = "wall", x = 0, y = 2, z = 0, r = 0 } }, 0, 0, flat, v3(9, 2, 9), 0)
	T.eq(below.y, 2, "mur visé par le côté : à sa base")
	T.eq(Pieces.place("wall", { hx = 0, hy = 2, hz = 0 }, 0, 0, flat, v3(0, 2, 0), 0).ok, false, "pas de mur sur soi")
	T.eq(Pieces.place("floor", { hx = 50, hy = 2, hz = 0 }, 0, 0, flat, v3(0, 2, 0), Pieces.MAX).ok, false, "400 pièces au plus")
	local cliff = Pieces.place("floor", { hx = 50, hy = 2, hz = 0 }, 0, 0, function(x)
		return if x > 50.5 then -math.huge else 2
	end, v3(0, 2, 0), 0)
	T.eq(cliff.ok, false, "au bord du vide (un coin sans sol) : refusé")
	-- porte : franchie dans l'emprise, pas à côté
	local gate = { k = "gate", x = 0, y = 0, z = 0, r = 0 }
	T.eq(Pieces.crossed(gate, v3(0, 1, 1), v3(0, 1, -1)), true, "passage au centre")
	T.eq(Pieces.crossed(gate, v3(5, 1, 1), v3(5, 1, -1)), false, "à côté de la porte")
	T.eq(Pieces.crossed(gate, v3(0, 1, 1), v3(0, 1, 0.5)), false, "pas encore passée")
	-- chrono
	T.eq(Pieces.fmtMs(42345), "42,3", "secondes")
	T.eq(Pieces.fmtMs(65800), "1:05,8", "minutes")
	-- codes de partage : mêmes octets que le web (sol en pente, deux orientations)
	local ground = function(x, z)
		return 2 + x * 0.1 - z * 0.05
	end
	local list = {
		{ k = "wall", x = 12, y = 3.2, z = -7, r = 1 },
		{ k = "ramp", x = -20, y = 0.5, z = 15, r = 3 },
		{ k = "gate", x = 5.5, y = 1, z = 40, r = 0, n = 2 },
		{ k = "boost", x = -3, y = 2.25, z = -60.5, r = 2 },
		{ k = "floor", x = 100, y = 12.75, z = 8, r = 0 },
	}
	T.eq(Pieces.encode(list, v3(3, 0, -4), 0, ground), "EFC1-AAUBABL_-v__AAv_0gAmAAcAEAAFAFgAAwIO__T_j__3AAQAwgAYAAYA", "code du web (face au nord)")
	T.eq(Pieces.encode(list, v3(3, 0, -4), 1, ground), "EFC1-AAUAAAYAEv__AAr_2v_SAAcAE_-oAAUAAwINAHH_9P_3AAf_6ADCAAYA", "code du web (quart de tour)")
	T.eq(Pieces.encode({ list[1] }, v3(0, 0, 0), 3, ground), "EFC1-AAEC__L_6P__AA", "code d'une seule pièce")
	-- aller-retour : mêmes pièces au même endroit
	local back = Pieces.decode(Pieces.encode(list, v3(3, 0, -4), 1, ground), v3(3, 0, -4), 1, ground)
	T.eq(#back, 5, "cinq pièces relues")
	T.eq({ back[1].k, back[1].x, back[1].z, back[1].r, back[1].y }, { "wall", 12, -7, 1, 3.18 }, "mur relu (hauteur au quart de mètre au-dessus du sol, comme le web)", 1e-9)
	T.eq({ back[3].k, back[3].n }, { "gate", 2 }, "numéro de porte relu")
	T.eq(Pieces.decode("n'importe quoi", v3(0, 0, 0), 0, ground), {}, "code invalide : rien")
	-- déplacé et tourné : le circuit suit le joueur
	local moved = Pieces.decode(Pieces.encode({ list[1] }, v3(0, 0, 0), 0, ground), v3(100, 0, 0), 1, ground)
	T.eq({ moved[1].x, moved[1].z, moved[1].r }, { 93, -12, 2 }, "circuit déplacé et tourné")
end

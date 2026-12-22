-- Îles vitrines du salon : places des joueurs, îles par anneau, caméras (src/showcase.js et main.js du web)
local Stage = require("../src/shared/Logic/Stage")

return function(T)
	-- places : le premier au centre, puis gauche/droite en arc, puis rangées de 7 derrière
	T.eq({ Stage.placement(0) }, { 0, 0 }, "place 0")
	T.eq({ Stage.placement(1) }, { -1.85, -0.6 }, "place 1 à gauche", 1e-9)
	T.eq({ Stage.placement(2) }, { 1.85, -0.6 }, "place 2 à droite", 1e-9)
	T.eq({ Stage.placement(3) }, { -3.7, -1.2 }, "place 3", 1e-9)
	T.eq({ Stage.placement(4) }, { 3.7, -1.2 }, "place 4", 1e-9)
	T.eq({ Stage.placement(5) }, { -3.9, -2.9 }, "place 5 : début de la 1re rangée", 1e-9)
	T.eq({ Stage.placement(11) }, { 3.9, -2.9 }, "place 11 : fin de la 1re rangée", 1e-9)
	T.eq({ Stage.placement(12) }, { -3.25, -4.4 }, "place 12 : 2e rangée décalée", 1e-9)
	-- toutes les places tiennent sur l'île
	for i = 0, 25 do
		local x, z = Stage.placement(i)
		T.ok(math.sqrt(x * x + z * z) < Stage.R, "place " .. i .. " sur l'île")
	end

	-- îles : la première est celle du web (devant le centre, à 470 m), dix par anneau, toutes différentes
	local a, alt, dist = Stage.frame(1)
	T.eq({ a, alt, dist }, { 0, 152, 470 }, "île 1")
	local a2 = Stage.frame(2)
	T.eq(a2, math.pi / 5, "île 2 : un dixième de tour", 1e-9)
	local a11, alt11, dist11 = Stage.frame(11)
	T.eq({ a11, alt11, dist11 }, { math.pi / 10, 224, 520 }, "île 11 : 2e anneau, plus haut, plus loin, décalé", 1e-9)
	local seen = {}
	for k = 1, 40 do
		local ak, yk, dk = Stage.frame(k)
		local key = string.format("%.4f/%d/%d", ak % (2 * math.pi), yk, dk)
		T.ok(not seen[key], "île " .. k .. " unique")
		seen[key] = true
		T.eq((yk * 3) % 4, 0, "île " .. k .. " sur la grille du terrain")
	end

	-- caméra du salon : recule avec le nombre de joueurs, jamais à moins de 8,4 m
	local e1 = Stage.camera(1, 16 / 9, 0)
	T.eq(e1.z, 8.4, "1 joueur : distance minimale")
	local e5, at5 = Stage.camera(5, 16 / 9, 0)
	local e9, at9 = Stage.camera(9, 16 / 9, 0)
	T.ok(e9.z > e5.z, "plus de joueurs : la caméra recule")
	T.eq(at5.z, 0, "visée au centre jusqu'à 5 joueurs")
	T.eq(at9.z, -1.8, "visée plus loin avec des rangées")
	local phone = Stage.camera(9, 844 / 390, 0)
	local square = Stage.camera(9, 1, 0)
	T.ok(square.z > phone.z, "écran étroit : la caméra recule")

	-- caméra du casier : le héros à droite de l'écran (caméra décalée à gauche)
	local le, la = Stage.lockerCamera(16 / 9, 0, 0, 0)
	T.ok(le.x < 0 and la.x == le.x, "casier : caméra décalée à gauche, visée parallèle")
	T.eq(le.z, 7.4, "casier : distance du web")
	local lg = Stage.lockerCamera(16 / 9, 1, 0, 0)
	T.ok(lg.z > le.z and lg.y > le.y, "planeur : la caméra recule et monte")

	-- menu principal : orbite de 380 m au-dessus de la carte, vaisseau sur un cercle de 260 m
	local me, mat = Stage.menuCamera(0)
	T.eq({ me.x, me.y, me.z }, { 380, 140, 0 }, "orbite au départ")
	T.eq({ mat.x, mat.y, mat.z }, { 0, -10, 0 }, "regarde le centre de la carte")
	local sp = Stage.menuShip(10)
	T.eq(math.sqrt(sp.x * sp.x + sp.z * sp.z), 260, "vaisseau à 260 m", 1e-6)
end

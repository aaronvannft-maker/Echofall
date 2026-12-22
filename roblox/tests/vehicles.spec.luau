-- Véhicules : collisions compactées (aller-retour), monde du conducteur, physique du web dedans
-- (voiture arrêtée par un mur, bateau sur l'eau, hélicoptère qui décolle, secteur tombé sans collisions)
return function(T)
	local ColPack = require("../src/shared/Logic/ColPack")
	local VehWorld = require("../src/shared/Logic/VehWorld")
	local V = require("../src/shared/Gen/vehicles")

	local cols = {
		{ type = "box", hex = 0, minX = -3, maxX = 3, minY = 0, maxY = 4, minZ = -40.5, maxZ = -40 },
		{ type = "cyl", hex = 1, x = 12.34, z = -7.5, r = 0.45, minY = 0, maxY = 6 },
		{ type = "ramp", hex = 0, minX = 20, maxX = 24, minY = 0, maxY = 2, minZ = 0, maxZ = 8, x = 22, z = 4, fx = 0, fz = -1, hw = 2, hl = 4 },
	}
	local back = ColPack.unpack(ColPack.pack(cols))
	T.eq(#back, 3, "trois collisions")
	T.eq(back[1].type, "box", "boîte")
	T.ok(math.abs(back[1].minZ + 40.5) < 0.03 and math.abs(back[1].maxY - 4) < 0.03, "boîte : mesures au vingtième")
	T.eq(back[2].type, "cyl", "cylindre")
	T.ok(math.abs(back[2].x - 12.34) < 0.03 and math.abs(back[2].r - 0.45) < 0.01, "cylindre : centre et rayon")
	T.eq(back[2].hex, 1, "secteur conservé")
	T.eq(back[3].type, "ramp", "rampe")
	T.ok(math.abs(back[3].fz + 1) < 0.001 and math.abs(back[3].hl - 4) < 0.01, "rampe : direction et longueur")

	local hexes = { { i = 0, f = -1 }, { i = 1, f = 30 } }
	local ponds = { { kind = 0, x = 100, z = 0, r = 20, y = -1, big = false, hex = 0 } }
	local w = VehWorld.new(back, hexes, ponds, function(x, z)
		return if x > 80 and x < 120 then -3 else 0
	end)
	w:update(0)
	T.eq(#w:query(12, -7, 2), 1, "le cylindre est trouvé par la grille")

	-- voiture : plein gaz vers -Z, le mur à z = -40 l'arrête
	local car = V.newVehicle(1, "car", 0, 0, 0, 0)
	car.boost = 0
	local hit = false
	for _ = 1, 300 do
		local ev = V.stepVehicle(w, car, { thr = 1, steer = 0 }, 1 / 60)
		if ev.hit then
			hit = true
		end
	end
	T.ok(hit, "la voiture percute le mur")
	T.ok(car.z > -40 and car.z < -30, "et reste devant (" .. string.format("%.1f", car.z) .. ")")
	T.ok(math.abs(car.y) < 0.01, "sur le sol plat")

	-- bateau sur le plan d'eau : flotte à la surface et avance
	local boat = V.newVehicle(2, "boat", 100, -1, 0, math.pi / 2)
	boat.boost = 0
	for _ = 1, 120 do
		V.stepVehicle(w, boat, { thr = 1, steer = 0 }, 1 / 60)
	end
	T.ok(math.abs(boat.y - (-0.98)) < 0.05, "le bateau flotte (" .. string.format("%.2f", boat.y) .. ")")
	T.ok(boat.x < 100, "et avance (" .. string.format("%.1f", boat.x) .. ")")
	T.ok(V.waterSurface(w, 100, 0) ~= nil, "surface de l'eau trouvée")
	T.ok(w:waterDepth(100, 0, -2) > 0.9, "profondeur sous la surface")

	-- hélicoptère : le rotor prend de la vitesse puis l'appareil monte
	local heli = V.newVehicle(3, "heli", -50, 0, 50, 0)
	heli.boost = 0
	for _ = 1, 360 do
		V.stepVehicle(w, heli, { thr = 0, steer = 0, up = true, down = false, aimYaw = 0, piloted = true }, 1 / 60)
	end
	T.ok(heli.rotor > 0.99, "rotor lancé")
	T.ok(heli.y > 5, "l'hélicoptère décolle (" .. string.format("%.1f", heli.y) .. " m)")

	-- secteur tombé : ses collisions disparaissent
	w:update(30 + 12)
	T.eq(w.hexes[2].state, "gone", "secteur 1 tombé")
	T.eq(#w:query(12, -7, 2), 0, "plus de cylindre")
	local p = V.exitPos(w, car)
	T.ok(p and p.y ~= nil, "sortie à côté du véhicule")
end

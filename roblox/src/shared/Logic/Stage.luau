--!strict
-- Îles vitrines du salon, comme src/showcase.js du web : chaque groupe a son île flottante au-dessus de la
-- carte, ses membres y sont placés en arc face à la caméra (placement), la caméra recule selon le nombre
-- de joueurs et la largeur de l'écran (camera). Caméra et vaisseau du menu principal (main.js renderMenu).
-- Mesures en mètres, dans le repère de l'île : x à droite, y en haut, z vers la caméra (la carte est
-- derrière, vers -z). Logique pure (nombres seulement) : utilisée par le serveur (île et personnages) et le
-- client (caméra), testée avec Lune.
local Stage = {}

export type V = { x: number, y: number, z: number }

Stage.R = 7.5 -- rayon de l'île (m)
Stage.FOV = 36 -- champ vertical de la caméra du web (degrés)
-- Le web pose l'île en (0, 150, 470), face au centre de la carte. Ici, une île par groupe : dix îles par
-- anneau autour du centre, chaque anneau plus haut et plus loin que le précédent, décalé d'un demi-pas.
Stage.ALT = 152 -- altitude (m) ; 152 m = 456 studs, sur la grille du terrain (4 studs)
Stage.DIST = 470
Stage.PER_RING = 10
Stage.RING_UP = 72
Stage.RING_OUT = 50

-- île n° k (k ≥ 1) : angle autour du centre de la carte (radians), altitude et distance au centre (m)
function Stage.frame(k: number): (number, number, number)
	local i = k - 1
	local ring = i // Stage.PER_RING
	local a = ((i % Stage.PER_RING) + ring * 0.5) * 2 * math.pi / Stage.PER_RING
	return a, Stage.ALT + ring * Stage.RING_UP, Stage.DIST + ring * Stage.RING_OUT
end

-- place du i-ème membre (0 = premier) : au centre, puis en arc de part et d'autre, puis rangées derrière
function Stage.placement(i: number): (number, number)
	if i == 0 then
		return 0, 0
	end
	if i <= 4 then
		local k = math.ceil(i / 2)
		local sx = if i % 2 == 1 then -1 else 1
		return sx * 1.85 * k, -0.6 * k
	end
	local j = i - 5
	local row, col = j // 7, j % 7
	return (col - 3) * 1.3 + (row % 2) * 0.65, -2.9 - row * 1.5
end

-- Caméra du salon : tout le monde dans le champ. aspect = largeur / hauteur de l'écran, t = temps (s).
-- Renvoie la position de la caméra et le point visé, dans le repère de l'île.
function Stage.camera(n: number, aspect: number, t: number): (V, V)
	local half = if n > 5 then 5.2 elseif n > 3 then 3.9 elseif n > 1 then 2.4 else 1.3
	local depth = if n > 12 then 5 elseif n > 5 then 3.6 else 0
	local fovH = 2 * math.atan(math.tan(math.rad(Stage.FOV) / 2) * aspect)
	local d = math.max(8.4, (half + 0.9) / math.tan(fovH / 2) + depth * 0.4)
	return { x = math.sin(t * 0.15) * 0.4, y = 2.0 + depth * 0.25, z = d }, { x = 0, y = 1.45, z = -depth * 0.5 }
end

-- Caméra du casier : un seul personnage (en x0, z0), cadré dans la moitié droite de l'écran ; glider = 0..1
-- quand un planeur est affiché (la caméra recule et monte).
function Stage.lockerCamera(aspect: number, glider: number, x0: number, z0: number): (V, V)
	local d = 7.4 + glider * 3.2
	local tx = -0.5 * d * math.tan(math.rad(Stage.FOV) / 2) * aspect
	return { x = x0 + tx, y = 1.15 + glider * 1.6, z = z0 + d }, { x = x0 + tx, y = 0.2 + glider * 1.5, z = z0 }
end

-- Caméra du menu principal : orbite lente au-dessus de la carte (repère de la carte), champ vertical 55°.
Stage.MENU_FOV = 55
function Stage.menuCamera(t: number): (V, V)
	local a = t * 0.04
	return { x = math.cos(a) * 380, y = 140 + math.sin(t * 0.1) * 20, z = math.sin(a) * 380 }, { x = 0, y = -10, z = 0 }
end

-- vaisseau du menu : cercle de 260 m à 150 m d'altitude ; renvoie la position et le cap (radians)
function Stage.menuShip(t: number): (V, number)
	local a = t * 0.06
	return { x = math.cos(a) * 260, y = 150, z = math.sin(a) * 260 }, -a
end

return Stage

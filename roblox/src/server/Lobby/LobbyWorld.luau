--!nonstrict
-- Île du salon : un secteur hexagonal flottant comme ceux de la carte (herbe, terre, dessous rocheux en cône),
-- un étang, une fontaine sur la place centrale, des lanternes, puis des arbres, rochers, buissons et fleurs
-- en couronne, et un coin feu de camp. Décor fixe (graine constante). Renvoie les points d'apparition.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Lib = require(ReplicatedStorage.Shared.Gen.models)
local Scale = require(ReplicatedStorage.Shared.World.Scale)
local Models = require(script.Parent.Parent.World.Models)

local S = Scale.S
local RADIUS = 34 -- mètres (rayon de l'hexagone)
local POND = { x = 13, z = -11, r = 5 } -- étang (mètres)
local PLAZA = 7 -- place centrale dégagée (mètres)
local MODELS = { "fountain", "lamp", "tree_oak", "tree_pine", "tree_fat", "tree_autumn", "tree_pine_tall", "rock_large",
	"rock_tall", "bush", "bush_large", "flower_red", "campfire", "tent", "log", "crystal", "stump", "mushroom_red",
	-- armes : aperçu des skins d'armes dans le casier
	"gun_aiguille", "gun_bullpup", "gun_eventail", "gun_faucheuse", "gun_lancier", "gun_orage", "gun_refracteur",
	"gun_ruche", "gun_strate", "gun_tonnerre", "gun_vigie" }

local LobbyWorld = {}

-- hexagone de terrain (rayon r en mètres) : réunion de trois rectangles tournés de 60°
local function hex(y: number, r: number, h: number, mat: Enum.Material)
	local size = Vector3.new(r, h, r * math.sqrt(3)) * S
	for k = 0, 2 do
		workspace.Terrain:FillBlock(CFrame.new(0, y * S, 0) * CFrame.Angles(0, k * math.pi / 3, 0), size, mat)
	end
end

local function insideHex(x: number, z: number, r: number): boolean
	local ax, az = math.abs(x), math.abs(z)
	return az <= r * math.sqrt(3) / 2 and ax * math.sqrt(3) / 2 + az / 2 <= r * math.sqrt(3) / 2
end

local function terrain()
	hex(-0.7, RADIUS, 1.4, Enum.Material.Grass)
	hex(-2.6, RADIUS, 2.4, Enum.Material.Ground)
	-- dessous en cône rocheux, comme les secteurs de la carte
	for i = 1, 7 do
		hex(-3.8 - i * 2.6, RADIUS * (1 - i / 8.5), 2.8, if i % 2 == 0 then Enum.Material.Basalt else Enum.Material.Rock)
	end
	-- cylindre de terrain : axe vertical (axe Y du repère)
	local pond = CFrame.new(POND.x * S, -0.9 * S, POND.z * S)
	-- l'eau ne remplace pas un terrain solide : on creuse d'abord, puis on remplit un peu sous le niveau de l'herbe
	workspace.Terrain:FillCylinder(pond, 1.8 * S, POND.r * S, Enum.Material.Air)
	workspace.Terrain:FillCylinder(pond * CFrame.new(0, -0.2 * S, 0), 1.4 * S, POND.r * S, Enum.Material.Water)
	workspace.Terrain:FillCylinder(CFrame.new(0, -0.7 * S, 0), 1.4 * S, PLAZA * S, Enum.Material.Cobblestone)
end

-- pose un modèle de la bibliothèque, à hauteur h (mètres) donnée, base au sol
local function put(parent: Instance, m: string, x: number, z: number, ry: number, height: number?, k: number?)
	local def = Lib.models[m]
	if not def then
		return
	end
	local s = k or (height or def.size[2]) / def.size[2]
	Models.place(parent, { m = m, x = x, y = 0, z = z, ry = ry, sx = s, sy = s, sz = s, col = {} })
end

local function decor(parent: Instance)
	local rng = Random.new(20261221)
	put(parent, "fountain", 0, 0, 0, nil, 1.4)
	for i = 0, 5 do
		local a = i * math.pi / 3 + math.pi / 6
		put(parent, "lamp", math.cos(a) * (PLAZA + 0.8), math.sin(a) * (PLAZA + 0.8), -a, 4.4)
	end
	-- coin feu de camp
	put(parent, "campfire", -15, 12, 0, nil, 2.6)
	put(parent, "tent", -19, 16, math.rad(-140), nil, 4.5)
	put(parent, "log", -12.5, 14.5, math.rad(70), nil, 2.2)
	put(parent, "log", -17.5, 9.5, math.rad(-20), nil, 2.2)
	put(parent, "crystal", 20, 14, math.rad(30), 5)
	-- couronne d'arbres, rochers, buissons et fleurs (hors place, étang et coin feu de camp)
	local function free(x: number, z: number, margin: number): boolean
		local d = math.sqrt(x * x + z * z)
		return d > PLAZA + 3 + margin
			and insideHex(x, z, RADIUS - 1.5 - margin)
			and (x - POND.x) ^ 2 + (z - POND.z) ^ 2 > (POND.r + 1 + margin) ^ 2
			and (x + 16) ^ 2 + (z - 13) ^ 2 > 36
			and (x - 20) ^ 2 + (z - 14) ^ 2 > 9
	end
	local trees = { tree_oak = 4.6, tree_pine = 5.4, tree_fat = 4.4, tree_autumn = 5, tree_pine_tall = 6.2 }
	local names = { "tree_oak", "tree_pine", "tree_fat", "tree_autumn", "tree_pine_tall" }
	local placed = {}
	local function spot(minD: number, margin: number): (number?, number?)
		for _ = 1, 40 do
			local a, d = rng:NextNumber(0, 2 * math.pi), rng:NextNumber(minD, RADIUS)
			local x, z = math.cos(a) * d, math.sin(a) * d
			local ok = free(x, z, margin)
			for _, q in placed do
				if ok and (q[1] - x) ^ 2 + (q[2] - z) ^ 2 < q[3] ^ 2 then
					ok = false
				end
			end
			if ok then
				return x, z
			end
		end
		return nil, nil
	end
	for _ = 1, 26 do
		local x, z = spot(16, 1)
		if x then
			local m = names[rng:NextInteger(1, #names)]
			put(parent, m, x, z, rng:NextNumber(0, 6.28), trees[m] * rng:NextNumber(1, 1.35))
			table.insert(placed, { x, z, 3.2 })
		end
	end
	for _ = 1, 8 do
		local x, z = spot(12, 0.5)
		if x then
			put(parent, if rng:NextNumber() < 0.6 then "rock_large" else "rock_tall", x, z, rng:NextNumber(0, 6.28), nil, rng:NextNumber(3.5, 5.5))
			table.insert(placed, { x, z, 2.5 })
		end
	end
	for _ = 1, 30 do
		local x, z = spot(10, 0)
		if x then
			put(parent, if rng:NextNumber() < 0.4 then "bush_large" else "bush", x, z, rng:NextNumber(0, 6.28), nil, rng:NextNumber(1.9, 2.8))
		end
	end
	for _ = 1, 45 do
		local x, z = spot(9, 0)
		if x then
			put(parent, if rng:NextNumber() < 0.85 then "flower_red" else "mushroom_red", x, z, rng:NextNumber(0, 6.28), nil, rng:NextNumber(1.8, 2.6))
		end
	end
end

-- Construit l'île (une seule fois) et renvoie les points d'apparition, en cercle autour de la fontaine.
function LobbyWorld.build(): { CFrame }
	terrain()
	local folder = Instance.new("Model")
	folder.Name = "Salon"
	folder.Parent = workspace
	Models.load(60, MODELS)
	decor(folder)
	local spawns = {}
	for i = 0, 11 do
		local a = i * math.pi / 6
		local x, z = math.cos(a) * (PLAZA + 3.5), math.sin(a) * (PLAZA + 3.5)
		table.insert(spawns, CFrame.lookAt(Vector3.new(x * S, 4, z * S), Vector3.new(0, 4, 0)))
	end
	return spawns
end

return LobbyWorld

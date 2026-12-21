--!nonstrict
-- Décor de la carte : modèles 3D du web posés selon DecorPlan (Models), boîtes des bâtiments, feux de camp.
-- Le décor ne bloque rien (CanCollide/CanQuery faux) : les collisions sont les colliders du web.
local Scale = require(game:GetService("ReplicatedStorage").Shared.World.Scale)
local Models = require(script.Parent.Models)

local S = Scale.S
local Decor = {}

local function V3(x: number, y: number, z: number): Vector3
	return Vector3.new(x * S, y * S, z * S)
end
local function hex(c: string?, fallback: string): Color3
	local ok, col = pcall(Color3.fromHex, c or fallback)
	return if ok then col else Color3.fromHex(fallback)
end

-- pièce de décor : ancrée, sans collision ni requête (les balles passent)
local function part(parent: Instance, shape: Enum.PartType, size: Vector3, cf: CFrame, color: Color3, mat: Enum.Material?): Part
	local p = Instance.new("Part")
	p.Shape = shape
	p.Anchored = true
	p.CanCollide = false
	p.CanQuery = false
	p.CanTouch = false
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	p.Size = size
	p.CFrame = cf
	p.Color = color
	p.Material = mat or Enum.Material.SmoothPlastic
	p.Parent = parent
	return p
end
Decor.part = part

local function light(parent: Instance, color: Color3, range: number, brightness: number)
	local l = Instance.new("PointLight")
	l.Color = color
	l.Range = range
	l.Brightness = brightness
	l.Shadows = false
	l.Parent = parent
end

-- feu de camp : flammes de 1,5 m comme sur le web (plans animés), lueur orangée
local GLOW = {}
function GLOW.fire(g, p)
	local a = part(g, Enum.PartType.Block, Vector3.new(0.4, 0.4, 0.4) * S, CFrame.new(V3(p.x, p.y + 0.3, p.z)), Color3.fromHex("#ff9a3a"), Enum.Material.Neon)
	a.Transparency = 1
	a.CastShadow = false
	local fire = Instance.new("Fire")
	fire.Size = 4
	fire.Heat = 6
	fire.Color = Color3.fromHex("#ff8a2a")
	fire.SecondaryColor = Color3.fromHex("#ffd23a")
	fire.Parent = a
	light(a, Color3.fromHex("#ff9a4a"), 12 * S, 2)
end
-- matériau des boîtes de bâtiment (champ m du web)
Decor.BOX_MAT = {
	found = Enum.Material.Concrete,
	brick = Enum.Material.Brick,
	trim = Enum.Material.SmoothPlastic,
	shutter = Enum.Material.WoodPlanks,
	roof = Enum.Material.RoofShingles,
	plaster = Enum.Material.Plaster,
	hlm = Enum.Material.Concrete,
	metal = Enum.Material.Metal,
	floorT = Enum.Material.CeramicTiles,
	flat = Enum.Material.Concrete,
	pave = Enum.Material.Pavement,
	floor = Enum.Material.WoodPlanks,
	deck = Enum.Material.WoodPlanks,
	stone = Enum.Material.Cobblestone,
	heli = Enum.Material.Concrete,
	wood = Enum.Material.WoodPlanks,
	snow = Enum.Material.Snow,
}

-- Une boîte de bâtiment ; collide = elle sert aussi de collision (même boîte que le collider du web)
function Decor.box(g: Instance, p, collide: boolean): Part
	local a = p.a
	local size = Vector3.new(a[4] - a[1], a[5] - a[2], a[6] - a[3]) * S
	local center = V3((a[1] + a[4]) / 2, (a[2] + a[5]) / 2, (a[3] + a[6]) / 2)
	local b = part(g, Enum.PartType.Block, size, CFrame.new(center), hex(p.c, "#cfc7e0"), Decor.BOX_MAT[p.m] or Enum.Material.SmoothPlastic)
	if collide then
		b.CanCollide = true
		b.CanQuery = true
	end
	return b
end

-- Une entrée du plan de décor (src/shared/World/DecorPlan.luau) : le modèle du web, ou un feu de camp.
-- Un modèle qui n'a pas pu être chargé est signalé (ctx.unknown).
function Decor.entry(g: Instance, e, ctx): number
	if e.fire then
		GLOW.fire(g, e)
		return 1
	end
	local n = Models.place(g, e)
	if n == 0 then
		ctx.unknown["modèle " .. e.m] = true
	end
	return n
end

return Decor

--!nonstrict
-- Décor de la carte en pièces Roblox, à partir de world.parts (même données que le rendu web).
-- Version 1 : formes simples aux dimensions des collisions du web ; les modèles 3D exportés du web
-- (phase 3 du plan) remplaceront les accessoires un par un sans changer cette interface.
-- Le décor ne bloque rien (CanCollide/CanQuery faux) : les collisions sont les colliders du web.
local Scale = require(game:GetService("ReplicatedStorage").Shared.World.Scale)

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

-- cylindre vertical (l'axe d'un cylindre Roblox est X)
local UPRIGHT = CFrame.Angles(0, 0, math.rad(90))
local function cyl(parent, r: number, h: number, base: CFrame, color: Color3, mat: Enum.Material?): Part
	return part(parent, Enum.PartType.Cylinder, Vector3.new(h * S, r * 2 * S, r * 2 * S), base * CFrame.new(0, h * S / 2, 0) * UPRIGHT, color, mat)
end
local function ball(parent, d: number, cf: CFrame, color: Color3, mat: Enum.Material?): Part
	return part(parent, Enum.PartType.Ball, Vector3.new(d * S, d * S, d * S), cf, color, mat)
end
local function block(parent, w: number, h: number, d: number, cf: CFrame, color: Color3, mat: Enum.Material?): Part
	return part(parent, Enum.PartType.Block, Vector3.new(w * S, h * S, d * S), cf, color, mat)
end

-- repère au sol : position, rotation ry, inclinaison selon la normale du terrain (champ n du web)
local function frame(p): CFrame
	local cf = CFrame.new(V3(p.x, p.y, p.z))
	if p.n then
		local n = Vector3.new(p.n.x, p.n.y, p.n.z)
		local axis = Vector3.yAxis:Cross(n)
		if axis.Magnitude > 1e-4 then
			cf *= CFrame.fromAxisAngle(axis.Unit, math.acos(math.clamp(n.Y, -1, 1)))
		end
	end
	return cf * CFrame.Angles(0, p.ry or 0, 0)
end
local function up(cf: CFrame, y: number): CFrame
	return cf * CFrame.new(0, y * S, 0)
end

local function light(parent: Instance, color: Color3, range: number, brightness: number)
	local l = Instance.new("PointLight")
	l.Color = color
	l.Range = range
	l.Brightness = brightness
	l.Shadows = false
	l.Parent = parent
end

local WOOD = Color3.fromHex("#8a5a3c")
local DARK = Color3.fromHex("#3a3448")
local SNOW = Color3.fromHex("#f2f4ff")
local GREEN = Color3.fromHex("#3faa5a")

local SOLID = {}

function SOLID.tree(g, p, ctx)
	local s = p.s or 1
	local cf = frame(p)
	local trunk = hex(p.trunk, "#7a5a52")
	local c1, c2 = hex(p.c1, "#62c9a0"), hex(p.c2 or p.c1, "#62c9a0")
	local v = (p.v or 0) % 3
	if v == 1 then
		-- sapin : tronc court, trois étages
		cyl(g, 0.28 * s, 1.4 * s, up(cf, -0.5), trunk, Enum.Material.Wood)
		for k = 0, 2 do
			local d = (2.8 - k * 0.75) * s
			block(g, d, 1.2 * s, d, up(cf, (1.3 + k * 1.0) * s) * CFrame.Angles(0, k * 0.5, 0), if k == 1 then c2 else c1)
		end
		if ctx.snowy then
			ball(g, 0.8 * s, up(cf, 4.0 * s), SNOW, Enum.Material.Snow)
		end
	else
		local h = (v == 2 and 3.8 or 3.2) * s
		cyl(g, 0.3 * s, h * 0.75, up(cf, -0.5), trunk, Enum.Material.Wood)
		ball(g, 2.8 * s, up(cf, h * 0.85), c1)
		ball(g, 1.9 * s, up(cf, h * 0.85 + 0.9 * s) * CFrame.new(0.7 * s * S, 0, 0.3 * s * S), c2)
		if v == 2 then
			ball(g, 1.6 * s, up(cf, h * 0.85 - 0.6 * s) * CFrame.new(-0.8 * s * S, 0, -0.4 * s * S), c1)
		end
		if ctx.snowy then
			ball(g, 1.6 * s, up(cf, h * 0.85 + 1.2 * s), SNOW, Enum.Material.Snow)
		end
	end
end

function SOLID.palm(g, p)
	local s = p.s or 1
	local cf = frame(p)
	local tilt = cf * CFrame.Angles(math.rad(8), 0, 0)
	cyl(g, 0.22 * s, 4.6 * s, up(tilt, -0.4), Color3.fromHex("#a07a52"), Enum.Material.Wood)
	local top = up(tilt, 4.2 * s)
	for k = 0, 5 do
		block(g, 0.5 * s, 0.1 * s, 3 * s, top * CFrame.Angles(0, k * math.pi / 3, 0) * CFrame.Angles(math.rad(-25), 0, 0) * CFrame.new(0, 0, -1.4 * s * S), GREEN, Enum.Material.Grass)
	end
	ball(g, 0.45 * s, top * CFrame.new(0.3 * S, -0.3 * S, 0), Color3.fromHex("#6a4a2a"))
end

function SOLID.cactus(g, p)
	local s = p.s or 1
	local cf = frame(p)
	local c = Color3.fromHex("#4fa860")
	cyl(g, 0.4 * s, 3.4 * s, up(cf, -0.6), c, Enum.Material.Grass)
	local arms = (p.v or 0) % 3
	for k = 1, arms + 1 do
		local side = if k % 2 == 0 then -1 else 1
		local y = (1.2 + k * 0.5) * s
		block(g, 0.9 * s, 0.45 * s, 0.45 * s, up(cf, y) * CFrame.new(side * 0.6 * s * S, 0, 0), c, Enum.Material.Grass)
		cyl(g, 0.22 * s, 1 * s, up(cf, y) * CFrame.new(side * 1.0 * s * S, 0, 0), c, Enum.Material.Grass)
	end
	if p.fl then
		ball(g, 0.5 * s, up(cf, 2.9 * s), Color3.fromHex("#ff7d9f"), Enum.Material.Neon)
	end
end

function SOLID.rock(g, p)
	local s = p.s or 1
	local cf = frame(p) * CFrame.Angles(0.35, 0, 0.2)
	block(g, 1.8 * s, 1.3 * s, 1.5 * s, up(cf, 0.35 * s), hex(p.c, "#8b80ad"), Enum.Material.Rock)
	block(g, 1.1 * s, 0.9 * s, 1.2 * s, up(cf, 0.8 * s) * CFrame.Angles(0.5, 0.8, 0.1), hex(p.c, "#8b80ad"), Enum.Material.Rock)
end

function SOLID.lamp(g, p)
	local cf = CFrame.new(V3(p.x, p.y, p.z))
	cyl(g, 0.12, 4.4, up(cf, -0.2), DARK, Enum.Material.Metal)
	local head = block(g, 0.6, 0.3, 0.6, up(cf, 4.3), Color3.fromHex("#fff2c8"), Enum.Material.Neon)
	light(head, Color3.fromHex("#ffd9a0"), 9 * S, 1.6)
end

function SOLID.snowman(g, p)
	local s = p.s or 1
	local cf = frame(p)
	ball(g, 1.1 * s, up(cf, 0.45 * s), SNOW, Enum.Material.Snow)
	ball(g, 0.8 * s, up(cf, 1.15 * s), SNOW, Enum.Material.Snow)
	ball(g, 0.55 * s, up(cf, 1.7 * s), SNOW, Enum.Material.Snow)
	block(g, 0.1 * s, 0.1 * s, 0.4 * s, up(cf, 1.7 * s) * CFrame.new(0, 0, -0.35 * s * S), Color3.fromHex("#ff8a3a"))
end

function SOLID.igloo(g, p)
	local cf = frame(p)
	ball(g, 4.6, up(cf, 0), Color3.fromHex("#e8f2ff"), Enum.Material.Ice)
	block(g, 1.4, 1.4, 1.6, up(cf, 0.6) * CFrame.new(0, 0, -2.2 * S), Color3.fromHex("#dfeaf8"), Enum.Material.Ice)
end

function SOLID.arch(g, p)
	local R = p.R or 6
	local color = hex(p.c, "#a4553c")
	local cf = CFrame.new(V3(p.x, p.y, p.z)) * CFrame.Angles(0, p.ry or 0, 0)
	for _, sg in { -1, 1 } do
		cyl(g, 1.5, R + 2.2, cf * CFrame.new(sg * R * S, -2 * S, 0), color, Enum.Material.Sandstone)
	end
	block(g, R * 2 + 3, 1.6, 2.2, up(cf, R + 0.4), color, Enum.Material.Sandstone)
end

local PROP = {}
function PROP.barrel(g, cf, p)
	cyl(g, 0.48, 1.15, cf, hex(p.tint, "#b85a3a"), Enum.Material.Metal)
end
function PROP.barrels(g, cf, p)
	for k = 0, 2 do
		cyl(g, 0.45, 1.15, cf * CFrame.Angles(0, k * 2.1, 0) * CFrame.new(0.5 * S, 0, 0), hex(p.tint, "#b85a3a"), Enum.Material.Metal)
	end
end
function PROP.tent(g, cf, p)
	local c = hex(p.tint, "#e8573c")
	for _, sg in { -1, 1 } do
		block(g, 0.12, 2.6, 2.8, up(cf, 1.1) * CFrame.new(sg * 0.85 * S, 0, 0) * CFrame.Angles(0, 0, sg * math.rad(-38)), c, Enum.Material.Fabric)
	end
end
function PROP.campfire(g, cf)
	for k = 0, 3 do
		block(g, 1.1, 0.2, 0.2, up(cf, 0.1) * CFrame.Angles(0, k * math.pi / 4, 0), WOOD, Enum.Material.Wood)
	end
end
function PROP.column(g, cf)
	cyl(g, 0.5, 4, cf, Color3.fromHex("#e8dcc8"), Enum.Material.Marble)
end
function PROP.column_broken(g, cf)
	cyl(g, 0.5, 2.8, cf, Color3.fromHex("#e0d2bc"), Enum.Material.Marble)
	block(g, 0.9, 0.7, 0.9, cf * CFrame.new(1.1 * S, 0.3 * S, 0) * CFrame.Angles(0.3, 0.5, 1.2), Color3.fromHex("#e0d2bc"), Enum.Material.Marble)
end
function PROP.rock_large(g, cf, p)
	local s = (p.s or 5) / 5
	block(g, 3.6 * s, 1.6 * s, 4.8 * s, up(cf, 0.3) * CFrame.Angles(0.15, 0, 0.1), hex(p.tint, "#8a8aa6"), Enum.Material.Rock)
	block(g, 2.4 * s, 1.4 * s, 2.6 * s, up(cf, 1.1 * s) * CFrame.Angles(0.3, 0.7, 0.2), hex(p.tint, "#8a8aa6"), Enum.Material.Rock)
end
function PROP.obelisk(g, cf)
	block(g, 1.3, 4.4, 1.3, up(cf, 2.2), Color3.fromHex("#4a3a5e"), Enum.Material.Slate)
	block(g, 0.8, 0.8, 0.8, up(cf, 4.6) * CFrame.Angles(0, math.rad(45), math.rad(45)), Color3.fromHex("#4a3a5e"), Enum.Material.Slate)
end
function PROP.generator(g, cf)
	block(g, 1.9, 1.1, 1.4, up(cf, 0.55), Color3.fromHex("#e0b43a"), Enum.Material.Metal)
	block(g, 0.5, 0.5, 0.5, up(cf, 1.3) * CFrame.new(0.5 * S, 0, 0), DARK, Enum.Material.Metal)
end
function PROP.fence(g, cf)
	for _, x in { -1.4, 0, 1.4 } do
		block(g, 0.15, 1.1, 0.15, up(cf, 0.55) * CFrame.new(x * S, 0, 0), WOOD, Enum.Material.Wood)
	end
	for _, y in { 0.45, 0.85 } do
		block(g, 3, 0.12, 0.08, up(cf, y), WOOD, Enum.Material.Wood)
	end
end
function PROP.log(g, cf)
	part(g, Enum.PartType.Cylinder, Vector3.new(2.4 * S, 0.8 * S, 0.8 * S), up(cf, 0.4), WOOD, Enum.Material.Wood)
end
function PROP.stump(g, cf)
	cyl(g, 0.45, 0.6, cf, WOOD, Enum.Material.Wood)
end
function SOLID.prop(g, p, ctx)
	local f = PROP[p.m]
	if f then
		f(g, frame(p), p)
	else
		ctx.unknown[p.m] = true
		block(g, 1, 1, 1, up(frame(p), 0.5), Color3.fromHex("#9a92b8"))
	end
end

local GLOW = {}
function GLOW.fire(g, p)
	local a = block(g, 0.4, 0.4, 0.4, CFrame.new(V3(p.x, p.y + 0.3, p.z)), Color3.fromHex("#ff9a3a"), Enum.Material.Neon)
	a.Transparency = 1
	local fire = Instance.new("Fire")
	fire.Size = 4
	fire.Heat = 6
	fire.Color = Color3.fromHex("#ff8a2a")
	fire.SecondaryColor = Color3.fromHex("#ffd23a")
	fire.Parent = a
	light(a, Color3.fromHex("#ff9a4a"), 12 * S, 2)
end
function GLOW.orb(g, p)
	local o = ball(g, 1.2, CFrame.new(V3(p.x, p.y, p.z)), hex(p.c, "#ff7a3a"), Enum.Material.Neon)
	light(o, o.Color, 10 * S, 1.5)
end
function GLOW.crystal(g, p)
	local s = p.s or 1
	local c = hex(p.c, "#9d8fe0")
	local rnd = Random.new(p.seed or 1)
	local base = CFrame.new(V3(p.x, p.y, p.z))
	for k = 1, p.n or 3 do
		local h = s * rnd:NextNumber(1.6, 3)
		block(g, 0.55 * s, h, 0.55 * s, base * CFrame.Angles(rnd:NextNumber(-0.5, 0.5), rnd:NextNumber(0, 6.28), rnd:NextNumber(-0.5, 0.5)) * CFrame.new(0, h * S / 2, 0), c, Enum.Material.Neon)
	end
	light(g:FindFirstChildWhichIsA("BasePart") or g, c, 8 * S, 1)
end
function GLOW.fountain(g, p)
	local cf = CFrame.new(V3(p.x, p.y, p.z))
	cyl(g, 2.4, 0.6, cf, Color3.fromHex("#d8d0ec"), Enum.Material.Marble)
	local w = cyl(g, 2.1, 0.5, up(cf, 0.15), Color3.fromHex("#5ab8e8"), Enum.Material.Glass)
	w.Transparency = 0.3
	cyl(g, 0.3, 1.6, cf, Color3.fromHex("#d8d0ec"), Enum.Material.Marble)
end
function GLOW.helipad(g, p)
	local cf = CFrame.new(V3(p.x, p.y, p.z))
	local ring = cyl(g, 3, 0.04, cf, Color3.fromHex("#ffd23a"), Enum.Material.Neon)
	ring.Transparency = 0.2
	cyl(g, 2.6, 0.06, cf, Color3.fromHex("#5a5470"), Enum.Material.Concrete)
	block(g, 0.4, 0.08, 2.4, up(cf, 0.03) * CFrame.new(-0.8 * S, 0, 0), SNOW, Enum.Material.SmoothPlastic)
	block(g, 0.4, 0.08, 2.4, up(cf, 0.03) * CFrame.new(0.8 * S, 0, 0), SNOW, Enum.Material.SmoothPlastic)
	block(g, 1.2, 0.08, 0.4, up(cf, 0.03), SNOW, Enum.Material.SmoothPlastic)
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

-- Décor d'un élément solide ou lumineux. ctx = { snowy, unknown = {} }
function Decor.solid(g: Instance, p, ctx)
	local f = SOLID[p.t]
	if f then
		f(g, p, ctx)
	else
		ctx.unknown[p.t] = true
	end
end
function Decor.glow(g: Instance, p, ctx)
	local f = GLOW[p.t]
	if f then
		f(g, p, ctx)
	else
		ctx.unknown[p.t] = true
	end
end

return Decor

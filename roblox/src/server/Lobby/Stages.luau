--!nonstrict
-- Îles vitrines du salon (src/showcase.js du web) : chaque groupe a son île flottante, construite à la
-- demande — dessus en herbe (terrain, brins animés), roche suspendue en cône, liseré lumineux, arbres,
-- buissons, fleurs, cristaux, deux lanternes, île du fond avec bassin et cascade, îles lointaines,
-- lucioles. Les membres du groupe y sont posés immobiles, face à la caméra (Logic/Stage.placement).
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Lib = require(ReplicatedStorage.Shared.Gen.models)
local Scale = require(ReplicatedStorage.Shared.World.Scale)
local Stage = require(ReplicatedStorage.Shared.Logic.Stage)
local Models = require(script.Parent.Parent.World.Models)

local S = Scale.S
local Stages = {}
Stages.MODELS = { "tree_oak", "tree_pine", "tree_fat", "tree_autumn", "tree_pine_tall", "rock_tall", "bush", "bush_large", "flower_red", "mushroom_red", "crystal",
	-- armes : aperçu des skins d'armes dans le casier
	"gun_aiguille", "gun_bullpup", "gun_eventail", "gun_faucheuse", "gun_lancier", "gun_orage", "gun_refracteur",
	"gun_ruche", "gun_strate", "gun_tonnerre", "gun_vigie" }

local folder: Folder? = nil
local build: (number) -> ()
local built: { [number]: boolean } = {}

local function hex(c: string): Color3
	return Color3.fromHex(c)
end

local function part(parent: Instance, size: Vector3, cf: CFrame, color: Color3, mat: Enum.Material?, shape: Enum.PartType?): Part
	local p = Instance.new("Part")
	p.Anchored = true
	p.CanCollide = false
	p.CanQuery = false
	p.CanTouch = false
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	p.Shape = shape or Enum.PartType.Block
	p.Size = size
	p.CFrame = cf
	p.Color = color
	p.Material = mat or Enum.Material.SmoothPlastic
	p.Parent = parent
	return p
end

-- prisme hexagonal (rayon r au sommet, en mètres) : trois blocs tournés de 60°, sommets sur l'axe x
local function hexPrism(parent: Instance, at: CFrame, r: number, h: number, color: Color3)
	for k = 0, 2 do
		part(parent, Vector3.new(r, h, r * math.sqrt(3)) * S, at * CFrame.Angles(0, k * math.pi / 3, 0), color)
	end
end

-- cône hexagonal renversé (la roche sous l'île), en marches de prismes de plus en plus étroits
local function hexCone(parent: Instance, top: CFrame, r: number, h: number, steps: number, color: Color3)
	local dh = h / steps
	for i = 0, steps - 1 do
		local ri = r * (1 - (i + 0.35) / steps)
		hexPrism(parent, top * CFrame.new(0, -(i + 0.5) * dh * S, 0), ri, dh, color)
	end
end

-- île flottante (showcase.js : island) ; grass : dessus en herbe de terrain, sinon en blocs colorés
local function island(parent: Instance, at: CFrame, r: number, cols: { [string]: string }, grass: boolean)
	if grass then
		for k = 0, 2 do
			workspace.Terrain:FillBlock(at * CFrame.new(0, -0.7 * S, 0) * CFrame.Angles(0, k * math.pi / 3, 0), Vector3.new(r, 1.4, r * math.sqrt(3)) * S, Enum.Material.Grass)
		end
	else
		hexPrism(parent, at * CFrame.new(0, -0.3 * S, 0), r, 0.6, hex(cols.top))
	end
	hexCone(parent, at * CFrame.new(0, -0.6 * S, 0), r * 0.96, r * 1.25, 6, hex(cols.rock))
	hexCone(parent, at * CFrame.new(r * 0.25 * S, -r * 0.75 * S, -r * 0.15 * S) * CFrame.Angles(0, 0.4, 0), r * 0.45, r * 0.9, 4, hex(cols.rock2 or "#5d4a7e"))
end

local function put(parent: Instance, at: CFrame, m: string, x: number, z: number, k: number, ry: number?, opts: any?)
	local def = Lib.models[m]
	if not def then
		return
	end
	local o = opts or {}
	local col = {}
	if o.color then
		for _, pd in def.parts do
			col[pd.name] = o.color
		end
	end
	Models.place(parent, { m = m, x = 0, y = 0, z = 0, ry = ry or 0, sx = k, sy = k, sz = k, col = col, neon = o.neon, notex = o.color ~= nil }, at * CFrame.new(x * S, 0, z * S) * CFrame.Angles(0, ry or 0, 0))
end

-- liseré lumineux le long des six bords du dessus de l'île
local function rim(parent: Instance, at: CFrame, r: number)
	for i = 0, 5 do
		local a = math.rad(30 + 60 * i)
		local d = r * math.cos(math.rad(30))
		local cf = at * CFrame.new(math.cos(a) * d * S, -0.02 * S, -math.sin(a) * d * S) * CFrame.Angles(0, a, 0)
		local p = part(parent, Vector3.new(0.14 * S, 0.12 * S, r * S), cf, hex("#9ff6ff"), Enum.Material.Neon)
		p.Transparency = 0.45
		p.CastShadow = false
	end
end

local function lantern(parent: Instance, at: CFrame, sx: number)
	local base = at * CFrame.new(sx * 6.1 * S, 0, 2.6 * S)
	local wood = hex("#4a3448")
	local post = part(parent, Vector3.new(2.3, 0.18, 0.18) * S, base * CFrame.new(0, 1.15 * S, 0) * CFrame.Angles(0, 0, math.pi / 2), wood, nil, Enum.PartType.Cylinder)
	post.CastShadow = true
	part(parent, Vector3.new(0.5, 0.06, 0.06) * S, base * CFrame.new(-sx * 0.22 * S, 2.25 * S, 0), wood)
	local lamp = part(parent, Vector3.new(0.34, 0.42, 0.34) * S, base * CFrame.new(-sx * 0.42 * S, 1.98 * S, 0), hex("#ffd27a"), Enum.Material.Neon)
	lamp.CastShadow = false
	part(parent, Vector3.new(0.42, 0.12, 0.42) * S, base * CFrame.new(-sx * 0.42 * S, 2.25 * S, 0) * CFrame.Angles(0, math.pi / 4, 0), wood)
	local light = Instance.new("PointLight")
	light.Color = hex("#ffc27a")
	light.Range = 9 * S
	light.Brightness = 2.2
	light.Shadows = false
	light.Parent = lamp
end

-- cascade : nappe d'eau claire qui tombe dans le vide, avec de la brume en bas
local function waterfall(parent: Instance, at: CFrame, w: number, h: number)
	local f = part(parent, Vector3.new(w, h, 0.15) * S, at * CFrame.new(0, -h / 2 * S, 0), hex("#bff4ff"), Enum.Material.Neon)
	f.Transparency = 0.45
	f.CastShadow = false
	local g = Instance.new("Texture")
	g.Texture = "rbxasset://textures/particles/sparkles_main.dds"
	g.Face = Enum.NormalId.Front
	g.StudsPerTileU = 6
	g.StudsPerTileV = 24
	g.Transparency = 0.6
	g.Parent = f
	local a = Instance.new("Attachment")
	a.Position = Vector3.new(0, h / 2 * S * 0.6, 0)
	a.Parent = f
	local mist = Instance.new("ParticleEmitter")
	mist.Texture = "rbxasset://textures/particles/smoke_main.dds"
	mist.Color = ColorSequence.new(hex("#e8fbff"))
	mist.Transparency = NumberSequence.new({ NumberSequenceKeypoint.new(0, 0.6), NumberSequenceKeypoint.new(1, 1) })
	mist.Size = NumberSequence.new(w * S * 0.6, w * S * 1.4)
	mist.Lifetime = NumberRange.new(2, 3)
	mist.Rate = 6
	mist.Speed = NumberRange.new(2, 4)
	mist.SpreadAngle = Vector2.new(40, 40)
	mist.EmissionDirection = Enum.NormalId.Bottom
	mist.Parent = a
end

local function fireflies(parent: Instance, at: CFrame)
	local box = part(parent, Vector3.new(20, 5, 14) * S, at * CFrame.new(0, 2.9 * S, -2 * S), Color3.new(1, 1, 1))
	box.Transparency = 1
	box.CastShadow = false
	local e = Instance.new("ParticleEmitter")
	e.Shape = Enum.ParticleEmitterShape.Box
	e.ShapeInOut = Enum.ParticleEmitterShapeInOut.Inward
	e.ShapeStyle = Enum.ParticleEmitterShapeStyle.Volume
	e.Texture = "rbxasset://textures/particles/sparkles_main.dds"
	e.Color = ColorSequence.new(hex("#fff3a0"), hex("#9ff6ff"))
	e.LightEmission = 1
	e.Size = NumberSequence.new({ NumberSequenceKeypoint.new(0, 0), NumberSequenceKeypoint.new(0.3, 0.45), NumberSequenceKeypoint.new(1, 0) })
	e.Transparency = NumberSequence.new(0.1)
	e.Lifetime = NumberRange.new(4, 7)
	e.Rate = 9
	e.Speed = NumberRange.new(0.3, 1)
	e.SpreadAngle = Vector2.new(180, 180)
	e.Parent = box
end

-- construit l'île n° k (une seule fois)
function build(k: number)
	if built[k] then
		return
	end
	built[k] = true
	local root = Instance.new("Model")
	root.Name = tostring(k)
	local at = Stages.frame(k)
	-- île principale (les joueurs)
	island(root, at, Stage.R, { top = "#5aa877", rock = "#7a5e8c" }, true)
	rim(root, at, Stage.R + 0.05)
	put(root, at, "tree_oak", -5.6, -3.4, 2.2, 0.4)
	put(root, at, "tree_pine_tall", 5.8, -3.6, 2.4, 1.2)
	put(root, at, "tree_autumn", 4.2, -5.2, 1.9, 2)
	put(root, at, "bush_large", -3.9, -4.6, 1.4)
	put(root, at, "bush", 6.4, -0.8, 1.2)
	put(root, at, "rock_tall", -6.3, 0.6, 1.2, 0.7)
	for _, f in { { -2.8, 1.5 }, { 2.6, 1.9 }, { -4.6, 2.6 }, { 4.9, 2.4 }, { 0.8, 3.4 }, { -1.4, 3.6 } } do
		put(root, at, if f[1] % 2 ~= 0 then "flower_red" else "mushroom_red", f[1], f[2], 1.1, f[1])
	end
	for _, c in { { -6.6, -1.6, 2.2, "#9ff6ff" }, { 6.9, -2.4, 1.7, "#ff7ae0" }, { -3.2, -6.0, 1.4, "#ff7ae0" }, { 2.0, -6.3, 2.6, "#9ff6ff" } } do
		put(root, at, "crystal", c[1], c[2], c[3] * 0.6, c[1], { color = c[4], neon = true })
	end
	lantern(root, at, -1)
	lantern(root, at, 1)
	-- île du fond : bassin, cascade qui tombe dans le vide, arbres
	local back = at * CFrame.new(3 * S, 4.2 * S, -24 * S)
	island(root, back, 10, { top = "#5aa877", rock = "#6e5590" }, true)
	put(root, back, "tree_pine_tall", -6, -4, 3.2, 0.3)
	put(root, back, "tree_oak", -2.5, -6.5, 3, 1.1)
	put(root, back, "tree_pine", 5.5, -5, 3, 2)
	put(root, back, "tree_fat", 7.5, -1, 2.6, 0.5)
	put(root, back, "rock_tall", -8, 1.5, 1.6, 0.2)
	put(root, back, "bush_large", 2.5, -6.8, 1.8)
	local pool = part(root, Vector3.new(0.12, 6.8, 6.8) * S, back * CFrame.new(0.5 * S, 0.03 * S, 4.2 * S) * CFrame.Angles(0, 0, math.pi / 2), hex("#6fdcff"), Enum.Material.Glass, Enum.PartType.Cylinder)
	pool.Transparency = 0.25
	part(root, Vector3.new(0.3, 7.2, 7.2) * S, back * CFrame.new(0.5 * S, -0.02 * S, 4.2 * S) * CFrame.Angles(0, 0, math.pi / 2), hex("#b9afd3"), nil, Enum.PartType.Cylinder)
	waterfall(root, back * CFrame.new(0.5 * S, 0, (4.2 + 3.4 + 0.15) * S), 2.2, 46)
	waterfall(root, back * CFrame.new(-7.4 * S, -0.2 * S, 3.6 * S) * CFrame.Angles(0, 0.5, 0), 1.2, 30)
	-- îles lointaines
	for _, d in { { -40, -7, -58, 7, true }, { 38, 9, -72, 8, true }, { -80, 16, -125, 11, false }, { 86, -16, -140, 12, true }, { 5, 28, -200, 16, false }, { -130, -4, -210, 14, true } } do
		local R = d[4]
		local far = at * CFrame.new(d[1] * S, d[2] * S, d[3] * S)
		island(root, far, R, { top = "#62b585", rock = "#7a5e8c" }, false)
		put(root, far, "tree_pine_tall", -R * 0.4, -R * 0.3, R * 0.35, d[1])
		put(root, far, "tree_oak", R * 0.35, R * 0.1, R * 0.3, d[3])
		put(root, far, "crystal", R * 0.1, -R * 0.5, R * 0.16, 0, { color = if d[1] > 0 then "#ff7ae0" else "#9ff6ff", neon = true })
		if d[5] then
			waterfall(root, far * CFrame.new(R * 0.2 * S, 0, R * 0.8 * S), R * 0.18, R * 4)
		end
	end
	fireflies(root, at)
	root.Parent = folder
end

-- repère de l'île k (studs, repère monde) : origine au centre du dessus, -z vers le centre de la carte
function Stages.frame(k: number): CFrame
	local a, alt, dist = Stage.frame(k)
	return CFrame.Angles(0, a, 0) * CFrame.new(0, alt * S, dist * S)
end

-- Pose un personnage sur l'île k, à la place i (0 = première), face à la caméra, immobile.
function Stages.pose(char: Model, k: number, i: number)
	build(k)
	local root = char:FindFirstChild("HumanoidRootPart") :: BasePart?
	local hum = char:FindFirstChildOfClass("Humanoid")
	if not root or not hum then
		return
	end
	local x, z = Stage.placement(i)
	local f = Stages.frame(k)
	local pos = f * Vector3.new(x * S, hum.HipHeight + root.Size.Y / 2, z * S)
	root.Anchored = true
	char:PivotTo(CFrame.lookAt(pos, pos + f.ZVector))
end

function Stages.init()
	local f = Instance.new("Folder")
	f.Name = "Iles"
	f.Parent = workspace
	folder = f
	workspace.Terrain:SetMaterialColor(Enum.Material.Grass, hex("#5aa877"))
	Models.load(60, Stages.MODELS)
end

return Stages

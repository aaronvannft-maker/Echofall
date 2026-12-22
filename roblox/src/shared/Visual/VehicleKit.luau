--!nonstrict
-- Modèles du bateau et de l'hélicoptère en pièces, aux mesures de boatModel / heliModel du web
-- (mètres × 3 studs). Origine au point de contact avec le sol ou l'eau, avant vers -Z. L'hélicoptère
-- a deux groupes qui tournent : Rotor (pales, axe vertical) et Tail (rotor de queue, axe X).
local Scale = require(script.Parent.Parent.World.Scale)

local S = Scale.S
local VehicleKit = {}

local function part(model: Instance, size: Vector3, cf: CFrame, color: string, kind: string?): BasePart
	local p
	if kind == "wedge" then
		p = Instance.new("WedgePart")
	else
		p = Instance.new("Part")
	end
	p.Size = size * S
	p.CFrame = CFrame.new(cf.Position * S) * cf.Rotation
	p.Color = Color3.fromHex(color)
	p.Material = Enum.Material.SmoothPlastic
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	p.Anchored = true
	p.CanCollide = false
	p.CanQuery = false
	p.CanTouch = false
	if kind == "ball" then
		local m = Instance.new("SpecialMesh")
		m.MeshType = Enum.MeshType.Sphere
		m.Parent = p
	elseif kind == "cyl" then
		p.Shape = Enum.PartType.Cylinder
	end
	p.Parent = model
	return p
end

local function box(model: Instance, w: number, h: number, d: number, x: number, y: number, z: number, color: string): BasePart
	return part(model, Vector3.new(w, h, d), CFrame.new(x, y, z), color)
end

-- cylindre vertical (l'axe des cylindres Roblox est X : on le couche)
local function cyl(model: Instance, r: number, h: number, x: number, y: number, z: number, color: string): BasePart
	return part(model, Vector3.new(h, r * 2, r * 2), CFrame.new(x, y, z) * CFrame.Angles(0, 0, math.pi / 2), color, "cyl")
end

local function root(model: Model)
	local r = Instance.new("Part")
	r.Name = "Root"
	r.Size = Vector3.new(0.2, 0.2, 0.2)
	r.Transparency = 1
	r.Anchored = true
	r.CanCollide = false
	r.CanQuery = false
	r.CanTouch = false
	r.CFrame = CFrame.new()
	r.Parent = model
	model.PrimaryPart = r
end

function VehicleKit.boat(): Model
	local m = Instance.new("Model")
	m.Name = "boat"
	root(m)
	local HULL, STRIPE = "#f4f1ea", "#ff7a3c"
	-- coque : contour pointé vers l'avant, de y -0,2 à 0,55 ; bande orange sur les flancs
	box(m, 2.02, 0.75, 2.8, 0, 0.175, 0.2, HULL)
	box(m, 2.1, 0.19, 2.86, 0, 0.245, 0.2, STRIPE)
	for _, side in { 1, -1 } do
		-- proue : deux coins couchés (triangle de (0, -2,6) à (±0,95, -1,2))
		local rot = CFrame.Angles(0, 0, -side * math.pi / 2)
		part(m, Vector3.new(0.75, 0.95, 1.4), CFrame.new(side * 0.475, 0.175, -1.9) * rot, HULL, "wedge")
		part(m, Vector3.new(0.19, 0.99, 1.43), CFrame.new(side * 0.49, 0.245, -1.9) * rot, STRIPE, "wedge")
	end
	box(m, 1.7, 0.08, 2.6, 0, 0.56, 0.15, "#c9a27a") -- pont
	box(m, 0.9, 0.5, 0.5, 0, 0.8, -0.5, "#3b8fd9") -- console
	local glass = box(m, 0.86, 0.4, 0.06, 0, 1.2, -0.72, "#9fe8ff") -- pare-brise
	glass.Transparency = 0.4
	box(m, 1.2, 0.35, 0.55, 0, 0.75, 0.95, "#3b8fd9") -- banquette
	box(m, 0.36, 0.7, 0.36, 0, 0.65, 1.78, "#2b2440") -- moteur hors-bord
	box(m, 0.14, 0.5, 0.14, 0, 0.2, 1.8, "#2b2440")
	return m
end

function VehicleKit.heli(): Model
	local m = Instance.new("Model")
	m.Name = "heli"
	root(m)
	local Y, P, D, B = "#ffcf3d", "#e85a8a", "#2b2440", "#3a3352"
	part(m, Vector3.new(2.3, 2, 3.4), CFrame.new(0, 1.25, 0), Y, "ball") -- carlingue
	local glass = part(m, Vector3.new(1.9, 1.45, 1.9), CFrame.new(0, 1.45, -0.85), "#7fd8ff", "ball")
	glass.Transparency = 0.35
	box(m, 0.45, 0.45, 3.6, 0, 1.45, 2.9, Y) -- poutre de queue
	box(m, 0.12, 1.1, 0.7, 0, 2.0, 4.55, P) -- dérive
	box(m, 1.4, 0.1, 0.5, 0, 1.55, 4.4, P) -- stabilisateur
	box(m, 2.2, 0.14, 0.14, 0, 0.12, -0.8, D) -- traverses des patins
	box(m, 2.2, 0.14, 0.14, 0, 0.12, 0.8, D)
	for _, x in { -1.05, 1.05 } do
		box(m, 0.12, 0.12, 2.6, x, 0.07, 0, D) -- patins
	end
	cyl(m, 0.12, 0.5, 0, 2.4, 0, D) -- mât
	local rotor = Instance.new("Model")
	rotor.Name = "Rotor"
	for i = 0, 3 do
		local a = i * math.pi / 2
		part(rotor, Vector3.new(0.32, 0.05, 4.4), CFrame.new(0, 2.68, 0) * CFrame.Angles(0, a, 0) * CFrame.new(0, 0, 2.2), B)
	end
	rotor.Parent = m
	local tail = Instance.new("Model")
	tail.Name = "Tail"
	for i = 0, 1 do
		part(tail, Vector3.new(0.05, 1.1, 0.16), CFrame.new(0.28, 2.05, 4.6) * CFrame.Angles(i * math.pi / 2, 0, 0), B)
	end
	tail.Parent = m
	return m
end

-- centres des rotors (dans le repère du véhicule, en studs)
VehicleKit.ROTOR = Vector3.new(0, 2.68, 0) * S
VehicleKit.TAIL = Vector3.new(0.28, 2.05, 4.6) * S

return VehicleKit

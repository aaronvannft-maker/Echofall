--!nonstrict
-- Aperçu 3D d'un objet de casier dans une fenêtre (ViewportFrame) qui tourne lentement :
-- skin d'arme (modèle de l'arme aux couleurs de la finition), couteau (modèle en pièces), héros (mannequin
-- aux couleurs du skin). item = { kind = "ws" | "knife" | "skin", id }.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local Cases = require(ReplicatedStorage.Shared.Logic.Cases)
local Knife = require(ReplicatedStorage.Shared.Visual.Knife)
local Finish = require(ReplicatedStorage.Shared.Visual.Finish)
local Orbit = require(ReplicatedStorage.Shared.Visual.Orbit)

local Showcase = {}

local function gun(ws): Model?
	local lib = ReplicatedStorage:FindFirstChild("Guns")
	local ref = lib and lib:FindFirstChild(ws.w)
	if not ref then
		return nil
	end
	local m = ref:Clone()
	for _, p in m:GetDescendants() do
		if p:IsA("BasePart") then
			p.Anchored = true
		end
	end
	Finish.paint(m, ws.f)
	return m
end

-- mannequin aux couleurs du héros (en attendant les avatars habillés)
local function hero(sk): Model
	local m = Instance.new("Model")
	local accent = Color3.fromHex(sk.accent or "#8f7ade")
	local metal = Color3.fromHex(sk.metal or "#cfd5e0")
	local skin = Color3.fromHex("#e8b994")
	local function box(size: Vector3, pos: Vector3, color: Color3, mat: Enum.Material?)
		local p = Instance.new("Part")
		p.Size = size
		p.CFrame = CFrame.new(pos)
		p.Color = color
		p.Material = mat or Enum.Material.SmoothPlastic
		p.Anchored = true
		p.Parent = m
		return p
	end
	box(Vector3.new(2, 2, 1), Vector3.new(0, 3, 0), accent)
	box(Vector3.new(2.1, 0.5, 1.1), Vector3.new(0, 3.5, 0), metal, Enum.Material.Metal)
	box(Vector3.new(1.2, 1.2, 1.2), Vector3.new(0, 4.6, 0), skin)
	box(Vector3.new(1.3, 0.45, 1.3), Vector3.new(0, 5.25, 0), metal, Enum.Material.Metal)
	box(Vector3.new(1, 2, 1), Vector3.new(-1.5, 3, 0), accent:Lerp(Color3.new(0, 0, 0), 0.25))
	box(Vector3.new(1, 2, 1), Vector3.new(1.5, 3, 0), accent:Lerp(Color3.new(0, 0, 0), 0.25))
	box(Vector3.new(1, 2, 1), Vector3.new(-0.5, 1, 0), metal:Lerp(Color3.new(0, 0, 0), 0.5))
	box(Vector3.new(1, 2, 1), Vector3.new(0.5, 1, 0), metal:Lerp(Color3.new(0, 0, 0), 0.5))
	box(Vector3.new(0.9, 0.1, 0.1), Vector3.new(0, 3.2, -0.55), Color3.fromHex(sk.accent or "#ffffff"), Enum.Material.Neon)
	return m
end

local function build(item): Model?
	if item.kind == "knife" then
		local k = Cases.knifeById(item.id)
		return if k then Knife.build(k) else nil
	elseif item.kind == "ws" then
		local ws = Cases.wskinById(item.id)
		return if ws then gun(ws) else nil
	end
	local sk = Cases.skinById(item.id)
	return if sk then hero(sk) else nil
end

-- Crée l'aperçu dans parent ; rend la fenêtre et une fonction pour l'arrêter (sinon il s'arrête seul
-- quand la fenêtre est détruite). speed : tours par seconde.
function Showcase.view(parent: GuiObject, item, speed: number?): (ViewportFrame, () -> ())
	local vp = Instance.new("ViewportFrame")
	vp.BackgroundTransparency = 1
	vp.Size = UDim2.fromScale(1, 1)
	vp.Ambient = Color3.fromRGB(170, 160, 200)
	vp.LightColor = Color3.new(1, 1, 1)
	vp.LightDirection = Vector3.new(-1, -1.4, -0.8)
	vp.Parent = parent
	local model = build(item)
	if not model then
		return vp, function() end
	end
	local cam = Instance.new("Camera")
	cam.FieldOfView = 30
	cam.Parent = vp
	vp.CurrentCamera = cam
	model.Parent = vp
	local cf, size = model:GetBoundingBox()
	local pivot = model:GetPivot()
	local offset = cf:ToObjectSpace(pivot) -- centre la boîte sur l'origine
	local r = size.Magnitude / 2
	local dist = r / math.tan(math.rad(cam.FieldOfView / 2)) * 1.05
	cam.CFrame = CFrame.lookAt(Vector3.new(0, r * 0.25, dist), Vector3.zero)
	local tilt = if item.kind == "skin" then CFrame.identity else CFrame.Angles(0, math.pi / 2, 0)
	-- couteau « Légende » : ses éléments tournent autour de lui, et la caméra recule pour les montrer
	local k = item.kind == "knife" and Cases.knifeById(item.id)
	local orbit = if k and Orbit.has(k.legend) then Orbit.build(vp, k.legend, false) else nil
	if orbit then
		cam.CFrame = CFrame.lookAt(Vector3.new(0, r * 0.4, dist * 1.5), Vector3.zero)
	end
	local t = 0
	local conn
	conn = RunService.RenderStepped:Connect(function(dt)
		if not vp.Parent then
			conn:Disconnect()
			return
		end
		t += dt * (speed or 0.25) * math.pi * 2
		model:PivotTo(CFrame.Angles(0, t, 0) * tilt * offset)
		if orbit then
			orbit.step(t / ((speed or 0.25) * math.pi * 2), CFrame.identity, r * 1.15)
		end
	end)
	return vp, function()
		conn:Disconnect()
	end
end

return Showcase

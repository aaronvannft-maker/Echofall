--!nonstrict
-- Aperçu 3D d'un objet de casier dans une fenêtre (ViewportFrame) : qui tourne lentement (view) ou fixe
-- (thumb, vignettes des cartes du casier). Skin d'arme (modèle de l'arme aux couleurs de la finition),
-- couteau (modèle en pièces), héros (le personnage du joueur habillé en héros), gants, planeur.
-- item = { kind = "ws" | "knife" | "skin" | "gloves" | "glider", id, w? (arme, pour l'arme d'origine) }.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local Cases = require(ReplicatedStorage.Shared.Logic.Cases)
local Knife = require(ReplicatedStorage.Shared.Visual.Knife)
local Finish = require(ReplicatedStorage.Shared.Visual.Finish)
local Orbit = require(ReplicatedStorage.Shared.Visual.Orbit)
local HeroLook = require(ReplicatedStorage.Shared.Visual.HeroLook)
local Gear = require(ReplicatedStorage.Shared.Visual.Gear)
local SettingsLogic = require(ReplicatedStorage.Shared.Logic.Settings) :: any
local Settings = require(script.Parent.Parent.Settings) :: any

local Showcase = {}

-- arme w, peinte de la finition f (sans finition : l'arme d'origine)
local function gun(w: string, f: string?): Model?
	local lib = ReplicatedStorage:FindFirstChild("Guns")
	local ref = lib and lib:FindFirstChild(w)
	if not ref then
		return nil
	end
	local m = ref:Clone()
	for _, p in m:GetDescendants() do
		if p:IsA("BasePart") then
			p.Anchored = true
		end
	end
	if f then
		Finish.paint(m, f)
	end
	return m
end

-- couleur du joueur (réglage pcolor)
local function playerColor(): Color3
	return Color3.fromHex(Settings.get("pcolor") or SettingsLogic.CHOICE.pcolor[1])
end

-- le personnage du joueur, habillé en héros (sans scripts ni physique)
local function avatar(skinId: number): Model?
	local char = Players.LocalPlayer.Character
	if not char or not char:FindFirstChild("UpperTorso") then
		return nil
	end
	local was = char.Archivable
	char.Archivable = true
	local m = char:Clone()
	char.Archivable = was
	for _, d in m:GetDescendants() do
		if d:IsA("BaseScript") or d:IsA("Sound") or d:IsA("BillboardGui") or d:IsA("ParticleEmitter") then
			d:Destroy()
		elseif d:IsA("BasePart") then
			d.Anchored = true
		end
	end
	local hum = m:FindFirstChildOfClass("Humanoid")
	if hum then
		hum.DisplayDistanceType = Enum.HumanoidDisplayDistanceType.None
	end
	local root = m:FindFirstChild("HumanoidRootPart") :: BasePart?
	if root then
		m.PrimaryPart = root
		m:PivotTo(CFrame.new(root.Position) * CFrame.Angles(0, math.pi, 0))
	end
	HeroLook.apply(m, skinId)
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
		local ws = if item.id ~= 0 then Cases.wskinById(item.id) else nil
		return if ws then gun(ws.w, ws.f) elseif item.w then gun(item.w, nil) else nil
	elseif item.kind == "gloves" then
		local m = Instance.new("Model")
		local pc = playerColor()
		local r = Gear.hand(item.id, pc, 1, 6)
		r:PivotTo(CFrame.new(0.5, 0, 0) * CFrame.Angles(0.5, -0.5, 0))
		r.Parent = m
		local l = Gear.hand(item.id, pc, -1, 6)
		l:PivotTo(CFrame.new(-0.5, 0, 0) * CFrame.Angles(0.5, 0.5, 0))
		l.Parent = m
		return m
	elseif item.kind == "glider" then
		return Gear.gliderModel(item.id, playerColor())
	end
	local sk = Cases.skinById(item.id)
	return avatar(item.id) or (if sk then hero(sk) else nil)
end

-- cadrage : le modèle centré, vu de face (héros, planeur) ou de côté (armes, couteaux)
local function frame(vp: ViewportFrame, model: Model, kind: string, zoom: number?): (Camera, CFrame, number)
	local cam = Instance.new("Camera")
	cam.FieldOfView = 30
	cam.Parent = vp
	vp.CurrentCamera = cam
	model.Parent = vp
	local cf, size = model:GetBoundingBox()
	local offset = cf:ToObjectSpace(model:GetPivot())
	local r = size.Magnitude / 2
	local dist = r / math.tan(math.rad(cam.FieldOfView / 2)) * (zoom or 1.05)
	cam.CFrame = CFrame.lookAt(Vector3.new(0, r * 0.25, dist), Vector3.zero)
	local tilt = if kind == "skin" or kind == "glider" or kind == "gloves" then CFrame.identity else CFrame.Angles(0, math.pi / 2, 0)
	return cam, tilt * offset, r
end

-- Vignette fixe (cartes du casier) ; rend la fenêtre (vide si l'objet n'a pas de modèle)
function Showcase.thumb(parent: GuiObject, item): ViewportFrame
	local vp = Instance.new("ViewportFrame")
	vp.Name = "Vignette"
	vp.BackgroundTransparency = 1
	vp.Size = UDim2.fromScale(1, 1)
	vp.Ambient = Color3.fromRGB(200, 190, 225)
	vp.LightColor = Color3.new(1, 1, 1)
	vp.LightDirection = Vector3.new(-0.6, -1, -1)
	vp.Parent = parent
	local model = build(item)
	if model then
		local _, pose = frame(vp, model, item.kind, if item.kind == "skin" then 0.82 else 0.95)
		local turn = if item.kind == "skin" then CFrame.Angles(0, -0.35, 0) elseif item.kind == "glider" then CFrame.Angles(0.35, 0, 0) else CFrame.Angles(0.15, 0.25, 0)
		model:PivotTo(turn * pose)
	end
	return vp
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
	local cam, pose, r = frame(vp, model, item.kind)
	local dist = cam.CFrame.Position.Z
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
		model:PivotTo(CFrame.Angles(0, t, 0) * pose)
		if orbit then
			orbit.step(t / ((speed or 0.25) * math.pi * 2), CFrame.identity, r * 1.15)
		end
	end)
	return vp, function()
		conn:Disconnect()
	end
end

return Showcase

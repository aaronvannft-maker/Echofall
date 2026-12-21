--!nonstrict
-- Arme vue à la 1re personne : copie locale du modèle d'arme, posée devant la caméra avec deux mains
-- simples. Balancement à la marche, inertie quand on tourne, recul au tir, geste de rechargement.
-- En visée, l'arme vient au centre mais reste SOUS le viseur : le viseur n'est jamais masqué (demande du web).
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Players = game:GetService("Players")
local Rarity = require(ReplicatedStorage.Shared.Logic.Rarity)
local Cases = require(ReplicatedStorage.Shared.Logic.Cases)
local Knife = require(ReplicatedStorage.Shared.Visual.Knife)
local Finish = require(ReplicatedStorage.Shared.Visual.Finish)

local Viewmodel = {}
local HIP = CFrame.new(0.62, -0.62, -1.25)
local ADS = CFrame.new(0, -0.5, -1.0) -- le haut de l'arme reste sous le centre de l'écran
local FISTS_L = CFrame.new(-0.55, -0.6, -1.1)
local FISTS_R = CFrame.new(0.55, -0.6, -1.1)

local model: Model? = nil
local key = ""
local aim = 0 -- 0 hanche → 1 visée
local kick = 0
local punch = 0
local raise = 1 -- 1 = arme baissée (changement d'arme), descend vers 0
local swayX, swayY = 0, 0
local lastLook: Vector3? = nil
local bobT = 0
local hidden = false

local function skin(): Color3
	local lp = Players.LocalPlayer
	local char = lp and lp.Character
	local arm = char and char:FindFirstChild("RightLowerArm") or char and char:FindFirstChild("Right Arm")
	return if arm and arm:IsA("BasePart") then arm.Color else Color3.fromRGB(234, 184, 146)
end

local function part(parent: Instance, name: string, size: Vector3, color: Color3): Part
	local p = Instance.new("Part")
	p.Name = name
	p.Size = size
	p.Color = color
	p.Material = Enum.Material.SmoothPlastic
	p.Parent = parent
	return p
end

local function settle(m: Model)
	for _, d in m:GetDescendants() do
		if d:IsA("BasePart") then
			d.Anchored = true
			d.CanCollide = false
			d.CanQuery = false
			d.CanTouch = false
			d.CastShadow = false
		end
	end
end

local function build(k: string, rar: number, finish: string?, knifeId: number?): Model?
	local m: Model
	local knife = if k == "fists" and knifeId then Cases.knifeById(knifeId) else nil
	if knife then
		-- couteau équipé à la place des poings : lame vers l'avant, tenu par l'avant-bras droit
		m = Knife.build(knife)
		m:PivotTo(CFrame.new(0.1, -0.05, 0.1) * CFrame.Angles(0.35, 0.25, 0))
		local c = skin()
		local arm = part(m, "ArmR", Vector3.new(0.3, 0.3, 1.1), c)
		arm.CFrame = CFrame.new(0.1, -0.2, 0.75) * CFrame.Angles(0.45, 0, 0)
	elseif k == "fists" then
		m = Instance.new("Model")
		local root = part(m, "Handle", Vector3.new(0.1, 0.1, 0.1), Color3.new())
		root.Transparency = 1
		m.PrimaryPart = root
		local c = skin()
		local l = part(m, "FistL", Vector3.new(0.34, 0.34, 0.42), c)
		local r = part(m, "FistR", Vector3.new(0.34, 0.34, 0.42), c)
		l.CFrame = FISTS_L
		r.CFrame = FISTS_R
		root.CFrame = CFrame.identity
	else
		local tpl = ReplicatedStorage:FindFirstChild("Guns") and ReplicatedStorage.Guns:FindFirstChild(k)
		if not tpl then
			return nil
		end
		m = tpl:Clone()
		m.PrimaryPart = m:FindFirstChild("Handle") :: BasePart
		Rarity.paint(m, rar)
		if finish then
			Finish.paint(m, finish)
		end
		-- mains : avant-bras droit sur la poignée, main gauche sous le canon
		local c = skin()
		local arm = part(m, "ArmR", Vector3.new(0.3, 0.3, 1.1), c)
		arm.CFrame = CFrame.new(0.05, -0.28, 0.55) * CFrame.Angles(0.45, 0, 0)
		local hand = part(m, "HandL", Vector3.new(0.26, 0.26, 0.5), c)
		hand.CFrame = CFrame.new(-0.05, -0.16, -0.75) * CFrame.Angles(0.2, 0, 0.2)
	end
	settle(m)
	m.Name = "Viewmodel"
	return m
end

-- change l'arme en main (clé du web, rareté 0-3)
function Viewmodel.set(k: string, rar: number)
	-- skin d'arme et couteau : lus sur l'arme tenue par le personnage (posée par le serveur)
	local char = Players.LocalPlayer.Character
	local tool = char and char:FindFirstChildOfClass("Tool")
	local finish = if tool and tool.Name == k then tool:GetAttribute("Finish") else nil
	local knifeId = if tool and tool.Name == k then tool:GetAttribute("Knife") else nil
	local tag = k .. ":" .. rar .. ":" .. tostring(finish) .. ":" .. tostring(knifeId)
	if tag == key then
		return
	end
	key = tag
	if model then
		model:Destroy()
	end
	model = build(k, rar, finish, knifeId)
	raise = 1
	if model then
		model.Parent = workspace.CurrentCamera
	end
end

function Viewmodel.kick(amount: number)
	kick = math.min(kick + amount, 1.5)
end

function Viewmodel.punch()
	punch = 1
end

function Viewmodel.hide(h: boolean)
	hidden = h
end

-- bout du canon (traçantes), ou devant la caméra
function Viewmodel.muzzle(): Vector3
	local cam = workspace.CurrentCamera
	local m = model and model:FindFirstChild("Handle")
	local att = m and m:FindFirstChild("Muzzle")
	if att and att:IsA("Attachment") then
		return att.WorldPosition
	end
	return cam.CFrame * Vector3.new(0.4, -0.3, -2)
end

-- à chaque image, après la caméra
function Viewmodel.update(dt: number, ads: boolean, moving: boolean, reload: number)
	local cam = workspace.CurrentCamera
	if not model or not model.PrimaryPart then
		return
	end
	if hidden then
		model:PivotTo(cam.CFrame * CFrame.new(0, -50, 0))
		return
	end
	local k = 1 - math.exp(-dt * 14)
	aim += ((if ads then 1 else 0) - aim) * k
	kick *= math.exp(-dt * 12)
	punch = math.max(0, punch - dt * 4)
	raise = math.max(0, raise - dt * 4)
	-- inertie : l'arme traîne un peu quand on tourne la tête
	local look = cam.CFrame.LookVector
	if lastLook then
		local d = cam.CFrame:VectorToObjectSpace(lastLook)
		swayX += (math.clamp(d.X, -0.2, 0.2) * 1.4 - swayX) * k
		swayY += (math.clamp(d.Y, -0.2, 0.2) * 1.4 - swayY) * k
	end
	lastLook = look
	if moving then
		bobT += dt * 9
	end
	local bobAmp = (if moving then 0.035 else 0.008) * (1 - aim * 0.85)
	local bob = CFrame.new(math.sin(bobT) * bobAmp, -math.abs(math.cos(bobT)) * bobAmp, 0)
	local base = if string.sub(key, 1, 6) == "fists:" then CFrame.identity else HIP:Lerp(ADS, aim)
	local sway = CFrame.Angles(-swayY * (1 - aim * 0.7), -swayX * (1 - aim * 0.7), swayX * 0.6)
	local recoil = CFrame.new(0, kick * 0.04, kick * 0.22) * CFrame.Angles(kick * 0.14, 0, 0)
	local hit = CFrame.new(0, 0, -math.sin(punch * math.pi) * 0.6)
	local r = math.sin(math.clamp(reload, 0, 1) * math.pi)
	local reloadPose = CFrame.new(0, -r * 0.25, 0) * CFrame.Angles(-r * 0.6, 0, r * 0.5)
	local lower = CFrame.new(0, -raise * 0.8, 0) * CFrame.Angles(-raise * 0.6, 0, 0)
	model:PivotTo(cam.CFrame * bob * base * sway * recoil * hit * reloadPose * lower)
end

return Viewmodel

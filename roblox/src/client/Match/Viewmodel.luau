--!nonstrict
-- Arme vue à la 1re personne : copie locale du modèle d'arme, posée devant la caméra avec deux mains
-- simples. Balancement à la marche, inertie quand on tourne, recul au tir, geste de rechargement.
-- En visée, l'arme vient au centre mais reste SOUS le viseur : le viseur n'est jamais masqué (demande du web).
-- Inspection [Y] comme le web : l'arme pivote pour montrer son skin (2,4 s), le couteau vient au centre,
-- montre une face, l'avant-bras roule pour montrer l'autre, puis un tour complet (3,2 s).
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
local insp = -1 -- temps d'inspection, -1 hors inspection
local INSPECT_GUN, INSPECT_KNIFE = 2.4, 3.2
local KNIFE_AT = CFrame.new(0.42, -0.5, -0.95) * CFrame.Angles(0.35, 0.25, 0)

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
		-- (le modèle pivote autour d'une racine sur la caméra, la lame est posée en bas à droite de l'écran)
		m = Knife.build(knife)
		m:PivotTo(KNIFE_AT)
		local c = skin()
		local arm = part(m, "ArmR", Vector3.new(0.3, 0.3, 1.1), c)
		arm.CFrame = KNIFE_AT * CFrame.new(0, -0.15, 0.65) * CFrame.Angles(0.1, -0.25, 0)
		local root = part(m, "Root", Vector3.new(0.1, 0.1, 0.1), Color3.new())
		root.Transparency = 1
		root.CFrame = CFrame.identity
		m.PrimaryPart = root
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
	insp = -1
	if model then
		model.Parent = workspace.CurrentCamera
	end
end

function Viewmodel.kick(amount: number)
	kick = math.min(kick + amount, 1.5)
	insp = -1
end

function Viewmodel.punch()
	punch = 1
	insp = -1
end

local function isKnife(): boolean
	return model ~= nil and model:FindFirstChild("Root") ~= nil
end

-- lance l'inspection (pas aux poings nus, pas en visée)
function Viewmodel.inspect()
	if model and aim < 0.1 and raise <= 0 and (isKnife() or string.sub(key, 1, 6) ~= "fists:") then
		insp = 0
	end
end

-- pose de l'inspection au temps t
local function inspectPose(t: number): CFrame
	if isKnife() then
		-- au centre, une face, l'autre (roulis de l'avant-bras), un tour complet, retour
		local u = t / INSPECT_KNIFE
		local show = math.sin(math.clamp(u / 0.15, 0, 1) * math.pi / 2) * (1 - math.clamp((u - 0.82) / 0.18, 0, 1))
		local roll = math.clamp((u - 0.32) / 0.16, 0, 1)
		local spin = math.clamp((u - 0.66) / 0.18, 0, 1)
		local ease = function(x)
			return x * x * (3 - 2 * x)
		end
		return CFrame.new(-0.3 * show, 0.12 * show, 0.08 * show)
			* CFrame.Angles(-0.3 * show, -0.4 * show, -0.55 * show + ease(roll) * 1.5 * show)
			* CFrame.Angles(0, 0, -ease(spin) * math.pi * 2)
	end
	local u = t / INSPECT_GUN
	local k = math.sin(math.min(1, u * 1.15) * math.pi)
	local k2 = math.sin(u * math.pi * 2) * (if u > 0.45 then 1 else 0)
	return CFrame.new(-k * 0.21, k * 0.1, k * 0.12) * CFrame.Angles(k * 0.18 + k2 * 0.3, k * 0.95 - k2 * 0.25, -k * 0.35)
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
	local show = CFrame.identity
	if insp >= 0 then
		insp += dt
		if insp > (if isKnife() then INSPECT_KNIFE else INSPECT_GUN) or reload > 0 or aim > 0.1 then
			insp = -1
		else
			show = inspectPose(insp)
		end
	end
	local pivot = if isKnife() then KNIFE_AT * show * KNIFE_AT:Inverse() else show
	model:PivotTo(cam.CFrame * bob * base * sway * recoil * hit * reloadPose * lower * pivot)
end

return Viewmodel

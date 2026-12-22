--!strict
-- Tenue d'un héros du casier sur un avatar Roblox : haut à la couleur du héros, jambes et épaulières
-- métal, liseré lumineux. Sert au serveur (personnages du salon et de la partie) et au client (aperçu
-- dans le casier, vignettes). Les habits Roblox et les couleurs d'origine sont rangés, pas détruits :
-- l'avatar redevient lui-même avec skinId -1.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Cases = require(ReplicatedStorage.Shared.Logic.Cases) :: any

local HeroLook = {}

local DARK = Color3.new(0, 0, 0)
local LEGS = { "LeftUpperLeg", "RightUpperLeg", "LeftLowerLeg", "RightLowerLeg", "LeftFoot", "RightFoot" }
local TOP = { "UpperTorso", "LowerTorso", "LeftUpperArm", "RightUpperArm", "LeftLowerArm", "RightLowerArm" }

-- couleur d'une partie du corps pour un héros (accent : couleur du héros, metal : renforts)
local function bodyColor(name: string, accent: Color3, metal: Color3): Color3
	if name == "LowerTorso" then
		return accent:Lerp(DARK, 0.3)
	elseif name == "LeftLowerArm" or name == "RightLowerArm" then
		return accent:Lerp(DARK, 0.2)
	elseif table.find(LEGS, name) then
		return metal:Lerp(DARK, 0.45)
	end
	return accent
end

-- range (ou remet) les habits Roblox : un habit dans un dossier du modèle ne s'affiche plus
local function stash(model: Model, on: boolean)
	local box = model:FindFirstChild("HabitsRanges")
	if on then
		if not box then
			box = Instance.new("Folder")
			box.Name = "HabitsRanges"
			box.Parent = model
		end
		for _, c in model:GetChildren() do
			if c:IsA("Shirt") or c:IsA("Pants") or c:IsA("ShirtGraphic") then
				c.Parent = box
			end
		end
	elseif box then
		for _, c in box:GetChildren() do
			c.Parent = model
		end
	end
end

local function piece(outfit: Folder, model: Model, on: string, size: Vector3, offset: CFrame, color: Color3, mat: Enum.Material)
	local base = model:FindFirstChild(on)
	if not base or not base:IsA("BasePart") then
		return
	end
	local p = Instance.new("Part")
	p.Size = size
	p.Color = color
	p.Material = mat
	p.CanCollide = false
	p.CanQuery = false
	p.CanTouch = false
	p.Massless = true
	p.Anchored = base.Anchored
	p.CFrame = base.CFrame * offset
	local w = Instance.new("WeldConstraint")
	w.Part0 = base
	w.Part1 = p
	w.Parent = p
	p.Parent = outfit
end

-- habille le modèle (R15) avec le héros skinId ; -1 ou inconnu : l'avatar d'origine
function HeroLook.apply(model: Model, skinId: number?)
	local sk = if skinId and skinId >= 0 then Cases.skinById(skinId) else nil
	local id = if sk then sk.id else -1
	-- une seule tenue à la fois (celle du serveur peut arriver pendant un aperçu du casier)
	local olds: { Instance } = {}
	for _, c in model:GetChildren() do
		if c.Name == "HeroOutfit" then
			table.insert(olds, c)
		end
	end
	if #olds == 1 and olds[1]:GetAttribute("Skin") == id then
		return
	end
	for _, c in olds do
		c:Destroy()
	end
	local accent = Color3.fromHex(if sk and sk.accent then sk.accent else "#8f7ade")
	local metal = Color3.fromHex(if sk and sk.metal then sk.metal else "#cfd5e0")
	for _, list in { TOP, LEGS } do
		for _, name in list do
			local p = model:FindFirstChild(name)
			if p and p:IsA("BasePart") then
				if p:GetAttribute("Couleur0") == nil then
					p:SetAttribute("Couleur0", p.Color)
				end
				p.Color = if sk then bodyColor(name, accent, metal) else p:GetAttribute("Couleur0") :: Color3
			end
		end
	end
	stash(model, sk ~= nil)
	local outfit = Instance.new("Folder")
	outfit.Name = "HeroOutfit"
	outfit:SetAttribute("Skin", id)
	outfit.Parent = model
	if not sk then
		return
	end
	piece(outfit, model, "LeftUpperArm", Vector3.new(1.15, 0.45, 1.15), CFrame.new(0, 0.45, 0), metal, Enum.Material.Metal)
	piece(outfit, model, "RightUpperArm", Vector3.new(1.15, 0.45, 1.15), CFrame.new(0, 0.45, 0), metal, Enum.Material.Metal)
	piece(outfit, model, "UpperTorso", Vector3.new(1.2, 0.12, 0.08), CFrame.new(0, 0.1, -0.55), accent:Lerp(Color3.new(1, 1, 1), 0.3), Enum.Material.Neon)
	piece(outfit, model, "LowerTorso", Vector3.new(2.05, 0.25, 1.1), CFrame.new(0, 0.1, 0), metal, Enum.Material.Metal)
end

return HeroLook

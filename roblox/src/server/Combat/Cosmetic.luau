--!nonstrict
-- Cosmétiques portés en partie et au salon, vus par tous : skins d'armes (l'arme en main est peinte),
-- couteau à la place des poings, tenue du héros équipé sur l'avatar Roblox.
-- cos = { ws = { [clé d'arme] = finition }, knife = entrée de couteau?, skin = id }
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local CollectionService = game:GetService("CollectionService")
local Cosmetics = require(ReplicatedStorage.Shared.Data.Cosmetics)
local SkinsData = require(ReplicatedStorage.Shared.Data.Skins)
local Cases = require(ReplicatedStorage.Shared.Logic.Cases)
local Finish = require(ReplicatedStorage.Shared.Visual.Finish)
local Knife = require(ReplicatedStorage.Shared.Visual.Knife)
local Guns = require(script.Parent.Guns)

local Cosmetic = {}

-- ce que porte un profil
function Cosmetic.of(prof): any
	local ws = {}
	for w in prof.p.equip.ws do
		local s = prof:wsFor(w)
		if s then
			ws[w] = s.f
		end
	end
	return { ws = ws, knife = prof:knife(), skin = prof.p.equip.skin }
end

-- tenue d'un bot : de temps en temps un skin d'arme ou un couteau, pour la variété
function Cosmetic.random(rnd: Random): any
	local ws = {}
	for _, s in Cosmetics.WSKINS do
		if rnd:NextNumber() < 0.08 then
			ws[s.w] = s.f
		end
	end
	local knife = if rnd:NextNumber() < 0.15 then Cosmetics.KNIVES[rnd:NextInteger(1, #Cosmetics.KNIVES)] else nil
	local skin = -1
	if rnd:NextNumber() < 0.25 then
		local pool = {}
		for _, s in SkinsData.SKINS do
			if s.shop and s.accent then
				table.insert(pool, s.id)
			end
		end
		skin = if #pool > 0 then pool[rnd:NextInteger(1, #pool)] else -1
	end
	return { ws = ws, knife = knife, skin = skin }
end

-- l'arme tenue en main (Tool) avec son skin ; les poings deviennent le couteau équipé
function Cosmetic.tool(cos, key: string, rar: number): Tool?
	if key == "fists" then
		if cos and cos.knife then
			local t = Knife.tool(cos.knife)
			t:SetAttribute("Rar", rar)
			return t
		end
		return nil
	end
	local tool = Guns.tool(key, rar)
	local fkey = cos and cos.ws[key]
	if tool and fkey then
		Finish.paint(tool, fkey)
		tool:SetAttribute("Finish", fkey)
	end
	return tool
end

-- tenue du héros sur l'avatar : haut à la couleur du héros, jambes et épaulières métal, liseré lumineux
function Cosmetic.dress(model: Model, skinId: number?)
	local sk = skinId and skinId >= 0 and Cases.skinById(skinId)
	if not sk or model:FindFirstChild("HeroOutfit") then
		return
	end
	local accent = Color3.fromHex(sk.accent or "#8f7ade")
	local metal = Color3.fromHex(sk.metal or "#cfd5e0")
	for _, c in model:GetChildren() do
		if c:IsA("Shirt") or c:IsA("Pants") or c:IsA("ShirtGraphic") then
			c:Destroy()
		end
	end
	local TOP = { UpperTorso = accent, LowerTorso = accent:Lerp(Color3.new(0, 0, 0), 0.3), LeftUpperArm = accent, RightUpperArm = accent, LeftLowerArm = accent:Lerp(Color3.new(0, 0, 0), 0.2), RightLowerArm = accent:Lerp(Color3.new(0, 0, 0), 0.2) }
	local LEGS = { "LeftUpperLeg", "RightUpperLeg", "LeftLowerLeg", "RightLowerLeg", "LeftFoot", "RightFoot" }
	for name, col in TOP do
		local p = model:FindFirstChild(name)
		if p and p:IsA("BasePart") then
			p.Color = col
		end
	end
	for _, name in LEGS do
		local p = model:FindFirstChild(name)
		if p and p:IsA("BasePart") then
			p.Color = metal:Lerp(Color3.new(0, 0, 0), 0.45)
		end
	end
	local outfit = Instance.new("Folder")
	outfit.Name = "HeroOutfit"
	outfit:SetAttribute("Skin", sk.id)
	outfit.Parent = model
	local function piece(on: string, size: Vector3, offset: CFrame, color: Color3, mat: Enum.Material)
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
		p.CFrame = base.CFrame * offset
		local w = Instance.new("WeldConstraint")
		w.Part0 = base
		w.Part1 = p
		w.Parent = p
		p.Parent = outfit
	end
	piece("LeftUpperArm", Vector3.new(1.15, 0.45, 1.15), CFrame.new(0, 0.45, 0), metal, Enum.Material.Metal)
	piece("RightUpperArm", Vector3.new(1.15, 0.45, 1.15), CFrame.new(0, 0.45, 0), metal, Enum.Material.Metal)
	piece("UpperTorso", Vector3.new(1.2, 0.12, 0.08), CFrame.new(0, 0.1, -0.55), accent:Lerp(Color3.new(1, 1, 1), 0.3), Enum.Material.Neon)
	piece("LowerTorso", Vector3.new(2.05, 0.25, 1.1), CFrame.new(0, 0.1, 0), metal, Enum.Material.Metal)
end

-- palier d'aura : la rareté du héros équipé (1 rare … 4 mythique) ; un couteau de finition ultra donne
-- le palier 5 (colonne, soleil ou trou noir, hexagones)
local AURA = { rare = 1, epique = 2, legendaire = 3, classe = 3, mythique = 4 }
function Cosmetic.auraTier(skinId: number?, knife): (number, any?)
	local sk = skinId and skinId >= 0 and Cases.skinById(skinId) or nil
	local tier = if sk then AURA[sk.rar] or 0 else 0
	local f = knife and Cosmetics.FINISHES[knife.f]
	if knife and (knife.grade == "ultra" or (f and f.rar == "ultra")) then
		tier = 5
	end
	return tier, sk
end

-- pose l'aura sur un personnage (dessinée par chaque client, voir client/Aura)
function Cosmetic.aura(model: Model, cos)
	if not cos then
		return
	end
	local tier, sk = Cosmetic.auraTier(cos.skin, cos.knife)
	if tier <= 0 then
		return
	end
	local color = if sk and sk.accent then Color3.fromHex(sk.accent) elseif cos.knife then Color3.fromHex(Cosmetics.FINISHES[cos.knife.f].cols[2] or "#ff3df0") else Color3.new(1, 1, 1)
	model:SetAttribute("Aura", tier)
	model:SetAttribute("AuraColor", color)
	model:SetAttribute("AuraFx", if sk then sk.fx else nil)
	model:SetAttribute("Legend", if cos.knife then cos.knife.legend else nil)
	CollectionService:AddTag(model, "Aura")
end

return Cosmetic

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
local HeroLook = require(ReplicatedStorage.Shared.Visual.HeroLook)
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

-- tenue du héros sur l'avatar (Visual/HeroLook, partagé avec l'aperçu du casier)
function Cosmetic.dress(model: Model, skinId: number?)
	HeroLook.apply(model, skinId)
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

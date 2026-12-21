-- Dans le vrai moteur : auras. Le serveur pose le palier et la couleur sur le personnage ; les effets des
-- 5 paliers se construisent et s'animent sans erreur (normal et qualité réduite, variante du Vide).
local SSS = game:GetService("ServerScriptService")
local RS = game:GetService("ReplicatedStorage")
local Players = game:GetService("Players")
local CollectionService = game:GetService("CollectionService")
local HttpService = game:GetService("HttpService")
local out = {}
local ok, err = pcall(function()
	local Cosmetic = require(SSS:WaitForChild("Server").Combat.Cosmetic)
	local Cosmetics = require(RS.Shared.Data.Cosmetics)
	local ultraKnife
	for _, k in Cosmetics.KNIVES do
		local f = Cosmetics.FINISHES[k.f]
		if f and f.rar == "ultra" then
			ultraKnife = k
			break
		end
	end
	out.tiers = {
		none = Cosmetic.auraTier(-1, nil),
		rare = Cosmetic.auraTier(12, nil),
		mythic = Cosmetic.auraTier(1005, nil),
		ultraKnife = Cosmetic.auraTier(-1, ultraKnife),
	}
	local char = Players:CreateHumanoidModelFromDescriptionAsync(Instance.new("HumanoidDescription"), Enum.HumanoidRigType.R15)
	char.Parent = workspace
	Cosmetic.aura(char, { skin = 1005, knife = nil, ws = {} })
	out.attr = { tier = char:GetAttribute("Aura"), fx = char:GetAttribute("AuraFx"), tagged = CollectionService:HasTag(char, "Aura") }
	local Client = game:GetService("StarterPlayer").StarterPlayerScripts:FindFirstChild("Client")
	local Effects = require(Client.Aura.Effects)
	out.build = {}
	for tier = 1, 5 do
		for _, variant in { { nil, false }, { "void", true } } do
			local folder = Instance.new("Folder")
			folder.Parent = workspace
			local fx = Effects.build(folder, Color3.fromHex("#b04dff"), tier, variant[1], variant[2])
			local t = 0
			for _ = 1, 30 do
				t += 0.1
				fx.step(t, 0.1, char.HumanoidRootPart.CFrame)
			end
			fx.firstPerson(true)
			fx.firstPerson(false)
			out.build[tier .. (variant[1] or "") .. (if variant[2] then "-low" else "")] = #folder:GetDescendants()
			fx.destroy()
		end
	end
end)
out.ok, out.err = ok, if ok then nil else tostring(err)
return HttpService:JSONEncode(out)

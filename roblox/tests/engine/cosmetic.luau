-- Dans le vrai moteur : cosmétiques portés. Une arme équipée prend le skin choisi (couleurs de la finition),
-- les poings deviennent le couteau équipé (tenu en main, visible par tous), la tenue de héros habille un avatar.
local SSS = game:GetService("ServerScriptService")
local RS = game:GetService("ReplicatedStorage")
local Players = game:GetService("Players")
local HttpService = game:GetService("HttpService")
local out = {}
local ok, err = pcall(function()
	local Server = SSS:WaitForChild("Server")
	local Models = require(Server.World.Models)
	Models.load(60, { "gun_tonnerre" })
	local Guns = require(Server.Combat.Guns)
	Guns.build()
	local Cosmetic = require(Server.Combat.Cosmetic)
	local Cosmetics = require(RS.Shared.Data.Cosmetics)
	local cos = { ws = { tonnerre = "phenix" }, knife = Cosmetics.KNIVES[4], skin = 60 }
	local gun = Cosmetic.tool(cos, "tonnerre", 2)
	local want = Color3.fromHex(Cosmetics.FINISHES.phenix.cols[1])
	local painted = 0
	for _, p in gun:GetDescendants() do
		if p:IsA("BasePart") and p.Color == want then
			painted += 1
		end
	end
	out.gun = { finish = gun:GetAttribute("Finish"), painted = painted, light = gun:FindFirstChild("FinishLight", true) ~= nil }
	local knife = Cosmetic.tool(cos, "fists", 0)
	out.knife = { name = knife and knife.Name, id = knife and knife:GetAttribute("Knife"), handle = knife and knife:FindFirstChild("Handle") ~= nil, parts = knife and #knife:GetChildren() }
	out.noKnife = Cosmetic.tool({ ws = {} }, "fists", 0) == nil
	-- avatar habillé en héros
	local desc = Instance.new("HumanoidDescription")
	local char = Players:CreateHumanoidModelFromDescriptionAsync(desc, Enum.HumanoidRigType.R15)
	char.Parent = workspace
	Cosmetic.dress(char, 60)
	out.dress = { outfit = char:FindFirstChild("HeroOutfit") ~= nil, torso = char.UpperTorso.Color:ToHex(), pieces = #char.HeroOutfit:GetChildren() }
	-- en main sur l'avatar
	knife.Parent = char
	char.Humanoid:EquipTool(knife)
	task.wait(0.2)
	out.equipped = char:FindFirstChildOfClass("Tool") ~= nil and knife.Handle:FindFirstChild("RightGrip") ~= nil or (char.RightHand:FindFirstChild("RightGrip") ~= nil)
end)
out.ok, out.err = ok, if ok then nil else tostring(err)
return HttpService:JSONEncode(out)

--!nonstrict
-- Corps d'un bot : personnage R15 de Roblox aux couleurs du web (PLAYER_COLORS), peau au hasard,
-- nom caché (pas de nom visible à travers les murs), animations jouées par le serveur.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Data.Config)
local Anim = require(script.Parent.Anim)

local Rig = {}
local SKINS = { "#f3d2b6", "#e8b48f", "#c98e62", "#9c6a43", "#6e4a2f", "#4b3020" }

function Rig.make(name: string, rnd: Random): Model
	local desc = Instance.new("HumanoidDescription")
	local skin = Color3.fromHex(SKINS[rnd:NextInteger(1, #SKINS)])
	local shirt = Color3.fromHex(Config.PLAYER_COLORS[rnd:NextInteger(1, #Config.PLAYER_COLORS)])
	local pants = shirt:Lerp(Color3.fromHex("#170a33"), 0.55)
	desc.HeadColor = skin
	desc.LeftArmColor = skin
	desc.RightArmColor = skin
	desc.TorsoColor = shirt
	desc.LeftLegColor = pants
	desc.RightLegColor = pants
	local m = Players:CreateHumanoidModelFromDescriptionAsync(desc, Enum.HumanoidRigType.R15)
	m.Name = name
	local hum = m:FindFirstChildOfClass("Humanoid")
	hum.DisplayName = name
	hum.DisplayDistanceType = Enum.HumanoidDisplayDistanceType.None
	hum.WalkSpeed = 16.2
	hum.JumpPower = 19.8
	local old = m:FindFirstChild("Animate")
	if old then
		old:Destroy()
	end
	Anim.attach(m)
	return m
end

return Rig

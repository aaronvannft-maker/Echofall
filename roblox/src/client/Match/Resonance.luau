--!nonstrict
-- Résonance côté joueur, comme le web (src/game.js : onPulse) : jauge du personnage (attribut « Res »),
-- [Q], R3 ou le bouton ◉ déclenche la pulsation quand elle est pleine. Chaque pulsation fait une onde rose
-- de 75 m et un son ; les ennemis touchés sont surlignés à travers les murs pendant 6 s pour l'équipe de
-- celui qui pulse, et celui-ci est surligné 3 s pour ceux qu'il a détectés.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local TweenService = game:GetService("TweenService")
local Config = require(ReplicatedStorage.Shared.Data.Config)
local Scale = require(ReplicatedStorage.Shared.World.Scale)
local Lang = require(ReplicatedStorage.Shared.Lang)
local Controls = require(script.Parent.Controls)
local Net = require(script.Parent.Net)
local Sfx = require(script.Parent.Parent.Sfx)

local S = Scale.S
local R = Config.RESONANCE
local PULSE_COLOR = Color3.fromHex("#ff7ae0")
local ENEMY_COLOR = Color3.fromHex("#ff4d6d")
local Resonance = {}
local player = Players.LocalPlayer
local revealed: { [Model]: { endT: number, hl: Highlight } } = {}

local function modelOf(id: number): Model?
	for _, m in workspace:GetChildren() do
		if m:IsA("Model") and m:GetAttribute("Actor") == id then
			return m
		end
	end
	return nil
end

local function myTeam(): number?
	local char = player.Character
	return char and char:GetAttribute("Team")
end

local function reveal(id: number, secs: number)
	local m = modelOf(id)
	if not m or m == player.Character then
		return
	end
	local r = revealed[m]
	if not r then
		local hl = Instance.new("Highlight")
		hl.DepthMode = Enum.HighlightDepthMode.AlwaysOnTop
		hl.FillColor = ENEMY_COLOR
		hl.FillTransparency = 0.7
		hl.OutlineColor = ENEMY_COLOR
		hl.Adornee = m
		hl.Parent = m
		r = { endT = 0, hl = hl }
		revealed[m] = r
	end
	r.endT = math.max(r.endT, os.clock() + secs)
end

-- onde : disque lumineux qui s'élargit jusqu'au rayon de la pulsation puis s'éteint
local function wave(at: Vector3)
	local ring = Instance.new("Part")
	ring.Shape = Enum.PartType.Cylinder
	ring.Anchored, ring.CanCollide, ring.CanQuery, ring.CanTouch, ring.CastShadow = true, false, false, false, false
	ring.Material = Enum.Material.ForceField
	ring.Color = PULSE_COLOR
	ring.Size = Vector3.new(0.6, 2, 2)
	ring.CFrame = CFrame.new(at) * CFrame.Angles(0, 0, math.rad(90))
	ring.Parent = workspace
	local d = R.radius * 2 * S
	TweenService:Create(ring, TweenInfo.new(1.5, Enum.EasingStyle.Quad, Enum.EasingDirection.Out), { Size = Vector3.new(0.6, d, d), Transparency = 1 }):Play()
	task.delay(1.6, ring.Destroy, ring)
end

local function onPulse(m, toast: (string, Color3?) -> ())
	if type(m) ~= "table" or typeof(m.at) ~= "Vector3" or type(m.ids) ~= "table" then
		return
	end
	wave(m.at)
	Sfx.play("pulse", m.at)
	local me = player.Character and player.Character:GetAttribute("Actor")
	if m.a == me then
		for _, id in m.ids do
			reveal(id, R.duration)
		end
		toast(Lang.t(if #m.ids == 1 then "res_found1" else "res_found", #m.ids), PULSE_COLOR)
	elseif table.find(m.ids, me) then
		reveal(m.a, 3)
		toast(Lang.t("res_spotted", tostring(m.name)), ENEMY_COLOR)
	elseif m.team == myTeam() then
		for _, id in m.ids do
			reveal(id, R.duration)
		end
	end
end

-- jauge de 0 à 100
function Resonance.level(): number
	local char = player.Character
	return (char and char:GetAttribute("Res")) or 0
end

-- allow() : la pulsation est utilisable ; toast(texte, couleur) : notification
function Resonance.init(allow: () -> boolean, toast: (string, Color3?) -> ())
	Controls.on("pulse", function(down)
		if not down or not allow() then
			return
		end
		if Resonance.level() >= 100 then
			Net.event("Pulse"):FireServer()
		else
			toast(Lang.t("res_level", math.floor(Resonance.level())), nil)
		end
	end)
	Net.event("Pulse").OnClientEvent:Connect(function(m)
		onPulse(m, toast)
	end)
end

function Resonance.update()
	local now = os.clock()
	for m, r in revealed do
		if now > r.endT or not m.Parent or m:GetAttribute("Dead") then
			r.hl:Destroy()
			revealed[m] = nil
		end
	end
end

return Resonance

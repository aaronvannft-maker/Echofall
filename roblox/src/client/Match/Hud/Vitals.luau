--!nonstrict
-- Barres de PV (vert) et de bouclier (bleu) en bas à gauche ; joueurs en vie et éliminations en haut à droite.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local TweenService = game:GetService("TweenService")
local Lang = require(ReplicatedStorage.Shared.Lang)
local Style = require(script.Parent.Parent.Parent.Ui.Style)

local Vitals = {}
local hpFill, hpText, shFill, shText, shBar, alive, kills

local function bar(parent: Instance, y: number, color: Color3, h: number): (Frame, Frame, TextLabel)
	local back = Instance.new("Frame")
	back.Position = UDim2.fromOffset(0, y)
	back.Size = UDim2.fromOffset(300, h)
	back.BackgroundColor3 = Style.C.ink
	back.BackgroundTransparency = 0.25
	Style.corner(back, 6)
	Style.stroke(back, Style.C.ink, 2)
	back.Parent = parent
	local fill = Instance.new("Frame")
	fill.Size = UDim2.fromScale(1, 1)
	fill.BackgroundColor3 = color
	fill.BorderSizePixel = 0
	Style.corner(fill, 6)
	fill.Parent = back
	local t = Style.text(back, "", h - 4)
	t.Size = UDim2.fromScale(1, 1)
	t.TextXAlignment = Enum.TextXAlignment.Left
	t.Position = UDim2.fromOffset(10, 0)
	t.ZIndex = 3
	return back, fill, t
end

function Vitals.build(gui: ScreenGui)
	local host = Instance.new("Frame")
	host.BackgroundTransparency = 1
	host.AnchorPoint = Vector2.new(0, 1)
	host.Position = UDim2.new(0, 24, 1, -22)
	host.Size = UDim2.fromOffset(300, 54)
	host.Parent = gui
	shBar, shFill, shText = bar(host, 0, Color3.fromHex("#4aa8ff"), 20)
	local _, f, t = bar(host, 26, Color3.fromHex("#3ddc6a"), 26)
	hpFill, hpText = f, t
	local top = Instance.new("Frame")
	top.BackgroundTransparency = 1
	top.AnchorPoint = Vector2.new(1, 0)
	top.Position = UDim2.new(1, -20, 0, 14)
	top.Size = UDim2.fromOffset(200, 60)
	top.Parent = gui
	alive = Style.text(top, "", 26)
	alive.TextXAlignment = Enum.TextXAlignment.Right
	kills = Style.text(top, "", 20, Style.C.gold)
	kills.Position = UDim2.fromOffset(0, 30)
	kills.TextXAlignment = Enum.TextXAlignment.Right
end

local lastHp = -1
function Vitals.update()
	local char = Players.LocalPlayer.Character
	local hum = char and char:FindFirstChildOfClass("Humanoid")
	local hp = if hum then math.max(0, hum.Health) else 0
	local sh = if char then char:GetAttribute("Sh") or 0 else 0
	local shMax = if char then char:GetAttribute("ShMax") or 0 else 0
	if math.floor(hp) ~= lastHp then
		lastHp = math.floor(hp)
		TweenService:Create(hpFill, TweenInfo.new(0.15), { Size = UDim2.fromScale(math.clamp(hp / 100, 0, 1), 1) }):Play()
		hpFill.BackgroundColor3 = if hp < 30 then Color3.fromHex("#ff5c74") else Color3.fromHex("#3ddc6a")
	end
	hpText.Text = "✚ " .. math.ceil(hp)
	shBar.Visible = shMax > 0
	shFill.Size = UDim2.fromScale(if shMax > 0 then math.clamp(sh / shMax, 0, 1) else 0, 1)
	shText.Text = "⬢ " .. math.ceil(sh) .. " / " .. shMax
	alive.Text = Lang.t("alive", ReplicatedStorage:GetAttribute("Alive") or 0)
	kills.Text = Lang.t("kills", if char then char:GetAttribute("Kills") or 0 else 0)
end

return Vitals

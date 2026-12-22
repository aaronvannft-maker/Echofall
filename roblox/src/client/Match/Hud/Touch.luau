--!nonstrict
-- Boutons tactiles (téléphone, tablette) : tir, visée, rechargement, ramasser, soin, bouclier, grenade.
-- Le saut et le joystick sont ceux de Roblox. Les boutons envoient les mêmes actions que le clavier.
local UserInputService = game:GetService("UserInputService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Lang = require(ReplicatedStorage.Shared.Lang)
local Style = require(script.Parent.Parent.Parent.Ui.Style)
local Controls = require(script.Parent.Parent.Controls)
local Settings = require(script.Parent.Parent.Parent.Settings)

local Touch = {}
local buttons: { [string]: GuiObject } = {}
local all: { { action: string, b: TextButton, size: number } } = {} -- tous les boutons (une action peut en avoir deux)

local function round(gui: ScreenGui, action: string, label: string, size: number, pos: UDim2, color: Color3)
	local b = Instance.new("TextButton")
	b.AnchorPoint = Vector2.new(0.5, 0.5)
	b.Position = pos
	b.Size = UDim2.fromOffset(size, size)
	b.BackgroundColor3 = color
	b.BackgroundTransparency = 1 - Settings.get("touchOpacity")
	b.Text = label
	b.Font = Style.FONT
	b.TextSize = math.floor(size * 0.32)
	b.TextColor3 = Style.C.txt
	b.TextStrokeTransparency = 0.4
	b.AutoButtonColor = false
	Style.corner(b, size)
	Style.stroke(b, Style.C.ink, 3)
	b.Parent = gui
	b.InputBegan:Connect(function(input)
		if input.UserInputType == Enum.UserInputType.Touch then
			b.BackgroundTransparency = 0
			Controls.press(action, true)
		end
	end)
	b.InputEnded:Connect(function(input)
		if input.UserInputType == Enum.UserInputType.Touch then
			b.BackgroundTransparency = 1 - Settings.get("touchOpacity")
			Controls.press(action, false)
		end
	end)
	buttons[action] = b
	table.insert(all, { action = action, b = b, size = size })
	return b
end

-- opacité et taille des boutons (paramètres)
local function restyle()
	local alpha, k = Settings.get("touchOpacity"), Settings.get("buttonSize")
	for _, e in all do
		e.b.BackgroundTransparency = 1 - alpha
		e.b.TextTransparency = math.max(0, 0.6 - alpha)
		e.b.Size = UDim2.fromOffset(e.size * k, e.size * k)
		e.b.TextSize = math.floor(e.size * k * 0.32)
	end
end

function Touch.build(gui: ScreenGui)
	if not UserInputService.TouchEnabled then
		return
	end
	local blue, gold, red = Color3.fromHex("#1d84ee"), Color3.fromHex("#ffad14"), Color3.fromHex("#e5304b")
	round(gui, "fire", Lang.t("b_fire"), 96, UDim2.new(1, -110, 1, -200), red)
	round(gui, "fire", "", 70, UDim2.new(0, 110, 0.45, 0), red) -- second tir à gauche (pouce gauche)
	round(gui, "ads", Lang.t("b_ads"), 66, UDim2.new(1, -220, 1, -250), blue)
	round(gui, "reload", Lang.t("b_reload"), 56, UDim2.new(1, -60, 1, -300), blue)
	round(gui, "interact", Lang.t("b_use"), 64, UDim2.new(0.5, 150, 0.62, 0), gold)
	round(gui, "healBest", Lang.t("b_heal"), 52, UDim2.new(1, -60, 0.56, 0), Color3.fromHex("#1fbe55"))
	round(gui, "shieldBest", Lang.t("b_shield"), 52, UDim2.new(1, -60, 0.56, 62), blue)
	round(gui, "grenade", Lang.t("b_nade"), 52, UDim2.new(1, -120, 0.56, 31), gold)
	round(gui, "emote", "☺", 46, UDim2.new(1, -120, 0.56, -31), Color3.fromHex("#8f7ade"))
	-- actions du web : ancre, pulsation, marquage, accroupi (glissade en courant)
	round(gui, "grapple", "⚓", 52, UDim2.new(1, -180, 0.56, 0), Color3.fromHex("#2bb7c9"))
	round(gui, "pulse", "◉", 48, UDim2.new(1, -180, 0.56, 62), Color3.fromHex("#d94fbf"))
	round(gui, "ping", "◆", 42, UDim2.new(1, -180, 0.56, -58), Color3.fromHex("#5b6bd6"))
	round(gui, "inventory", "🎒", 44, UDim2.new(1, -250, 0, 110), Color3.fromHex("#8f7ade"))
	round(gui, "creative", "🛠", 44, UDim2.new(1, -300, 0, 110), Color3.fromHex("#ff7ae0")) -- bac à sable créatif seulement
	-- hélicoptère : boutons « monter » et « descendre » (mêmes actions que saut et accroupi)
	local up = round(gui, "jump", "▲", 70, UDim2.new(1, -110, 1, -200), blue)
	local down = round(gui, "crouch", "▼", 60, UDim2.new(1, -200, 1, -130), blue)
	buttons.jump, buttons.crouch = nil, nil
	buttons.heliUp, buttons.heliDown = up, down
	up.Visible, down.Visible = false, false
	round(gui, "crouch", "⤓", 56, UDim2.new(1, -200, 1, -130), blue) -- à pied (même place que « descendre »)
	restyle()
	Settings.changed:Connect(function(k)
		if k == "*" or k == "touchOpacity" or k == "buttonSize" then
			restyle()
		end
	end)
end

-- en hélicoptère : monter et descendre
local heliShown = nil
function Touch.vehicle(kind: string?)
	local on = kind == "heli"
	if heliShown == on or not buttons.heliUp then
		return
	end
	heliShown = on
	buttons.heliUp.Visible = on
	buttons.heliDown.Visible = on
end

-- le bouton « ramasser » n'apparaît que s'il y a quelque chose à prendre
function Touch.showInteract(on: boolean)
	local b = buttons.interact
	if b then
		b.Visible = on
	end
end

function Touch.setVisible(on: boolean)
	for _, e in all do
		local b = e.b
		if b ~= buttons.heliUp and b ~= buttons.heliDown then
			local shown = if b == buttons.creative then ReplicatedStorage:GetAttribute("Creative") == true else b ~= buttons.interact
			b.Visible = on and shown -- « ramasser » : montré par showInteract
		end
	end
end

return Touch

--!nonstrict
-- Roue des émotes (comme le web) : V, bouton tactile ☺ ou flèche gauche de la manette ; 8 émotes en
-- cercle, clic, toucher ou touches 1 à 8. La roue libère la souris (bouton « Modal ») même en 1re personne.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local UserInputService = game:GetService("UserInputService")
local GuiService = game:GetService("GuiService")
local EmoteData = require(ReplicatedStorage.Shared.Logic.Emotes)
local Lang = require(ReplicatedStorage.Shared.Lang)
local Style = require(script.Parent.Parent.Parent.Ui.Style)
local Sfx = require(script.Parent.Parent.Parent.Sfx)

local EmoteWheel = {}
local host: Frame
local open = false
local onPick: ((string) -> ())? = nil
local items: { TextButton } = {}
local DIGITS = {
	[Enum.KeyCode.One] = 1,
	[Enum.KeyCode.Two] = 2,
	[Enum.KeyCode.Three] = 3,
	[Enum.KeyCode.Four] = 4,
	[Enum.KeyCode.Five] = 5,
	[Enum.KeyCode.Six] = 6,
	[Enum.KeyCode.Seven] = 7,
	[Enum.KeyCode.Eight] = 8,
}

function EmoteWheel.build(gui: ScreenGui, pick: (string) -> ())
	onPick = pick
	local f = Instance.new("Frame")
	f.AnchorPoint = Vector2.new(0.5, 0.5)
	f.Position = UDim2.fromScale(0.5, 0.5)
	f.Size = UDim2.fromOffset(380, 380)
	f.BackgroundTransparency = 1
	f.Visible = false
	f.ZIndex = 30
	f.Parent = gui
	local ring = Instance.new("Frame")
	ring.AnchorPoint = Vector2.new(0.5, 0.5)
	ring.Position = UDim2.fromScale(0.5, 0.5)
	ring.Size = UDim2.fromOffset(300, 300)
	ring.BackgroundColor3 = Style.C.ink
	ring.BackgroundTransparency = 0.35
	ring.ZIndex = 30
	ring.Parent = f
	Style.corner(ring, 150)
	Style.stroke(ring, Style.C.p1, 3)
	local center = Style.text(ring, Lang.t("emo_title"), 22, Style.C.gold)
	center.AnchorPoint = Vector2.new(0.5, 0.5)
	center.Position = UDim2.fromScale(0.5, 0.45)
	center.ZIndex = 31
	local hint = Style.text(ring, Lang.t(if UserInputService.TouchEnabled and not UserInputService.KeyboardEnabled then "emo_hint_touch" else "emo_hint"), 13, Style.C.muted)
	hint.AnchorPoint = Vector2.new(0.5, 0.5)
	hint.Position = UDim2.fromScale(0.5, 0.56)
	hint.ZIndex = 31
	local n = #EmoteData.KEYS
	for i, k in EmoteData.KEYS do
		local a = (i - 1) / n * math.pi * 2 - math.pi / 2
		local b = Instance.new("TextButton")
		b.AnchorPoint = Vector2.new(0.5, 0.5)
		b.Position = UDim2.new(0.5, math.cos(a) * 140, 0.5, math.sin(a) * 140)
		b.Size = UDim2.fromOffset(82, 82)
		b.BackgroundColor3 = Style.C.p3
		b.Text = ""
		b.Modal = true -- libère la souris en 1re personne
		b.AutoButtonColor = true
		b.ZIndex = 32
		b.Parent = f
		Style.corner(b, 41)
		Style.stroke(b, Style.C.ink, 3)
		local ico = Style.text(b, EmoteData.DEFS[k].ico, 30)
		ico.Position = UDim2.fromOffset(0, 8)
		ico.ZIndex = 33
		local name = Style.text(b, Lang.t("emo_" .. k), 13)
		name.Position = UDim2.fromOffset(0, 46)
		name.ZIndex = 33
		if UserInputService.KeyboardEnabled then
			local key = Style.text(b, tostring(i), 12, Style.C.gold)
			key.Size = UDim2.fromOffset(18, 18)
			key.Position = UDim2.fromOffset(4, 2)
			key.ZIndex = 33
		end
		b.Activated:Connect(function()
			EmoteWheel.pick(k)
		end)
		items[i] = b
	end
	host = f
	UserInputService.InputBegan:Connect(function(input)
		local i = DIGITS[input.KeyCode]
		if open and i then
			EmoteWheel.pick(EmoteData.KEYS[i])
		end
	end)
end

function EmoteWheel.isOpen(): boolean
	return open
end

function EmoteWheel.toggle(on: boolean?)
	if not host then
		return
	end
	local want = if on == nil then not open else on
	if want == open then
		return
	end
	open = want
	host.Visible = open
	Sfx.play(if open then "ui" else "uiback")
	if open and UserInputService:GetLastInputType() == Enum.UserInputType.Gamepad1 then
		GuiService.SelectedObject = items[1]
	elseif not open and GuiService.SelectedObject and GuiService.SelectedObject:IsDescendantOf(host) then
		GuiService.SelectedObject = nil
	end
end

function EmoteWheel.pick(k: string)
	EmoteWheel.toggle(false)
	if onPick then
		onPick(k)
	end
end

return EmoteWheel

--!nonstrict
-- Capacités au-dessus des barres de vie, comme le HUD du web (setGrapple, setRes) : l'Ancre (⚓, une pastille
-- par charge, la suivante se remplit pendant la recharge, ∞ en arène « Ancre seulement ») et la Résonance
-- (◉, jauge rose qui brille quand elle est pleine, avec la touche à presser).
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local UserInputService = game:GetService("UserInputService")
local Config = require(ReplicatedStorage.Shared.Data.Config)
local Style = require(script.Parent.Parent.Parent.Ui.Style)

local CHARGES = Config.GRAPPLE.charges
local PINK = Color3.fromHex("#ff7ae0")
local CYAN = Color3.fromHex("#9ff6ff")
local Abilities = {}
local host, pips, resFill, resText, anchorText

local function chip(x: number, w: number): Frame
	local f = Instance.new("Frame")
	f.Position = UDim2.fromOffset(x, 0)
	f.Size = UDim2.fromOffset(w, 34)
	f.BackgroundColor3 = Style.C.ink
	f.BackgroundTransparency = 0.3
	Style.corner(f, 8)
	Style.stroke(f, Style.C.ink, 2)
	f.Parent = host
	return f
end

function Abilities.build(gui: ScreenGui)
	host = Instance.new("Frame")
	host.AnchorPoint = Vector2.new(0, 1)
	host.Position = UDim2.new(0, 24, 1, -84)
	host.Size = UDim2.fromOffset(300, 34)
	host.BackgroundTransparency = 1
	host.Visible = false
	host.Parent = gui
	local a = chip(0, 118)
	anchorText = Style.text(a, "⚓ F", 16, CYAN)
	anchorText.Size = UDim2.fromOffset(50, 34)
	pips = {}
	for i = 1, CHARGES do
		local back = Instance.new("Frame")
		back.Position = UDim2.fromOffset(52 + (i - 1) * 30, 9)
		back.Size = UDim2.fromOffset(24, 16)
		back.BackgroundColor3 = Color3.fromRGB(40, 30, 70)
		Style.corner(back, 5)
		back.Parent = a
		local fill = Instance.new("Frame")
		fill.Size = UDim2.fromScale(1, 1)
		fill.BackgroundColor3 = CYAN
		fill.BorderSizePixel = 0
		Style.corner(fill, 5)
		fill.Parent = back
		pips[i] = fill
	end
	local r = chip(126, 174)
	local back = Instance.new("Frame")
	back.Position = UDim2.fromOffset(40, 9)
	back.Size = UDim2.fromOffset(124, 16)
	back.BackgroundColor3 = Color3.fromRGB(40, 30, 70)
	Style.corner(back, 5)
	back.Parent = r
	resFill = Instance.new("Frame")
	resFill.Size = UDim2.fromScale(0, 1)
	resFill.BackgroundColor3 = PINK
	resFill.BorderSizePixel = 0
	Style.corner(resFill, 5)
	resFill.Parent = back
	resText = Style.text(r, "◉", 18, PINK)
	resText.Size = UDim2.fromOffset(40, 34)
end

-- visible : à pied et en vie ; charges, recharge (0 à 1), illimitée ; res : jauge de 0 à 100
function Abilities.update(visible: boolean, charges: number, rech: number, unlimited: boolean, res: number)
	host.Visible = visible
	if not visible then
		return
	end
	local keys = UserInputService.KeyboardEnabled
	anchorText.Text = if unlimited then "⚓ ∞" elseif keys then "⚓ F" else "⚓"
	for i, fill in pips do
		local k = if unlimited or i <= charges then 1 elseif i == charges + 1 then rech else 0
		fill.Size = UDim2.fromScale(k, 1)
		fill.BackgroundTransparency = if k >= 1 then 0 else 0.45
	end
	local full = res >= 100
	resFill.Size = UDim2.fromScale(math.clamp(res / 100, 0, 1), 1)
	resFill.BackgroundColor3 = if full then PINK:Lerp(Color3.new(1, 1, 1), (math.sin(os.clock() * 8) + 1) * 0.25) else PINK
	resText.Text = if full and keys then "◉ Q" else "◉"
end

return Abilities

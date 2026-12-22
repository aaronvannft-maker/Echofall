--!nonstrict
-- Bandeau du haut (construction de la carte, compte à rebours, vaisseau, alertes) et bulle d'action
-- au-dessus des objets (« [E] Ramasser Fusil d'assaut · Légendaire »).
local UserInputService = game:GetService("UserInputService")
local Style = require(script.Parent.Parent.Parent.Ui.Style)

local Banner = {}
local title: TextLabel
local sub: TextLabel
local prompt: TextLabel

function Banner.build(gui: ScreenGui)
	local host = Instance.new("Frame")
	host.BackgroundTransparency = 1
	host.AnchorPoint = Vector2.new(0.5, 0)
	host.Position = UDim2.new(0.5, 0, 0, 110)
	host.Size = UDim2.fromOffset(700, 80)
	host.Parent = gui
	title = Style.text(host, "", 34)
	sub = Style.text(host, "", 20, Style.C.muted)
	sub.Position = UDim2.fromOffset(0, 40)
	prompt = Style.text(gui, "", 20)
	prompt.AnchorPoint = Vector2.new(0.5, 0)
	prompt.Position = UDim2.new(0.5, 0, 0.58, 0)
	prompt.Size = UDim2.fromOffset(0, 34)
	prompt.AutomaticSize = Enum.AutomaticSize.X
	prompt.BackgroundColor3 = Style.C.ink
	prompt.BackgroundTransparency = 0.25
	Style.corner(prompt, 8)
	local pad = Instance.new("UIPadding")
	pad.PaddingLeft = UDim.new(0, 12)
	pad.PaddingRight = UDim.new(0, 12)
	pad.Parent = prompt
	prompt.Visible = false
end

local flashUntil = 0

function Banner.set(t: string?, s: string?)
	if os.clock() < flashUntil then
		return
	end
	title.Text = t or ""
	sub.Text = s or ""
end

-- annonce qui prend le bandeau quelques secondes (événement de secteur…)
function Banner.flash(t: string, s: string?, dur: number)
	flashUntil = os.clock() + dur
	title.Text = t
	sub.Text = s or ""
end

-- action proposée (texte déjà traduit) ; la touche affichée dépend de l'appareil
function Banner.prompt(text: string?, color: Color3?)
	prompt.Visible = text ~= nil
	if text then
		local key = if UserInputService.GamepadEnabled then "[X] " elseif UserInputService.KeyboardEnabled then "[E] " else ""
		prompt.Text = key .. text
		prompt.TextColor3 = color or Style.C.txt
	end
end

return Banner

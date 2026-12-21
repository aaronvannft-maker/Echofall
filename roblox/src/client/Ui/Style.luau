--!strict
-- Briques d'interface au style « Blocky » du jeu web : panneaux violets à contour encre, boutons épais
-- (dégradé, tranche sombre en dessous, enfoncement au clic), textes à contour, messages courts en haut d'écran.
-- Les tailles sont en pixels d'un écran de 1280×720 ; autoScale adapte tout à l'écran du joueur.
local TweenService = game:GetService("TweenService")

local Style = {}

local function hex(s: string): Color3
	return Color3.fromHex(s)
end

Style.FONT = Enum.Font.FredokaOne
Style.C = {
	ink = hex("#170a33"),
	p1 = Color3.fromRGB(92, 62, 178),
	p3 = Color3.fromRGB(38, 22, 88),
	txt = hex("#ffffff"),
	muted = hex("#cfc2f2"),
	gold = hex("#ffcf3d"),
	danger = hex("#ff5c74"),
}
-- variantes de bouton : haut du dégradé, bas, tranche, texte (mêmes couleurs que .btn du web)
local VARIANTS: { [string]: { Color3 } } = {
	base = { hex("#8f7ade"), hex("#5b45ad"), hex("#2c1d69"), hex("#ffffff") },
	primary = { hex("#ffe56b"), hex("#ffad14"), hex("#9a4f00"), hex("#3b1c00") },
	blue = { hex("#6fdcff"), hex("#1d84ee"), hex("#0b3d86"), hex("#ffffff") },
	green = { hex("#84ff94"), hex("#1fbe55"), hex("#0b6328"), hex("#ffffff") },
	danger = { hex("#ff8094"), hex("#e5304b"), hex("#74101f"), hex("#ffffff") },
}

local function corner(parent: Instance, px: number)
	local c = Instance.new("UICorner")
	c.CornerRadius = UDim.new(0, px)
	c.Parent = parent
end

local function stroke(parent: Instance, color: Color3, thickness: number, transparency: number?)
	local s = Instance.new("UIStroke")
	s.ApplyStrokeMode = Enum.ApplyStrokeMode.Border
	s.Color = color
	s.Thickness = thickness
	s.Transparency = transparency or 0
	s.Parent = parent
end

local function gradient(parent: Instance, top: Color3, bottom: Color3)
	local g = Instance.new("UIGradient")
	g.Color = ColorSequence.new(top, bottom)
	g.Rotation = 90
	g.Parent = parent
end

Style.corner = corner
Style.stroke = stroke

-- Texte « jeu » : police ronde, contour encre.
function Style.text(parent: Instance, text: string, size: number, color: Color3?): TextLabel
	local t = Instance.new("TextLabel")
	t.BackgroundTransparency = 1
	t.Font = Style.FONT
	t.Text = text
	t.TextSize = size
	t.TextColor3 = color or Style.C.txt
	t.TextStrokeColor3 = Style.C.ink
	t.TextStrokeTransparency = 0.35
	t.Size = UDim2.new(1, 0, 0, size + 6)
	t.Parent = parent
	return t
end

-- Panneau violet en dégradé, coins arrondis, contour encre et liseré clair.
function Style.panel(parent: Instance, width: number): Frame
	local f = Instance.new("Frame")
	f.BackgroundColor3 = Color3.new(1, 1, 1)
	f.Size = UDim2.fromOffset(width, 0)
	f.AutomaticSize = Enum.AutomaticSize.Y
	gradient(f, Style.C.p1, Style.C.p3)
	corner(f, 18)
	stroke(f, Style.C.ink, 4)
	local pad = Instance.new("UIPadding")
	for _, side in { "PaddingTop", "PaddingBottom", "PaddingLeft", "PaddingRight" } do
		(pad :: any)[side] = UDim.new(0, 14)
	end
	pad.Parent = f
	local list = Instance.new("UIListLayout")
	list.Padding = UDim.new(0, 10)
	list.SortOrder = Enum.SortOrder.LayoutOrder
	list.HorizontalAlignment = Enum.HorizontalAlignment.Center
	list.Parent = f
	f.Parent = parent
	return f
end

-- Bouton épais : la face (TextButton, à brancher) posée sur sa tranche ; renvoie (face, support pour la mise en page).
function Style.button(parent: Instance, text: string, variant: string, size: UDim2, textSize: number?): (TextButton, Frame)
	local v = VARIANTS[variant] or VARIANTS.base
	local holder = Instance.new("Frame")
	holder.BackgroundTransparency = 1
	holder.Size = size
	local edge = Instance.new("Frame")
	edge.BackgroundColor3 = v[3]
	edge.Size = UDim2.new(1, 0, 1, -4)
	edge.Position = UDim2.fromOffset(0, 4)
	corner(edge, 12)
	edge.Parent = holder
	local face = Instance.new("TextButton")
	face.AutoButtonColor = false
	face.BackgroundColor3 = Color3.new(1, 1, 1)
	face.Size = UDim2.new(1, 0, 1, -4)
	face.Font = Style.FONT
	face.Text = text
	face.TextSize = textSize or 18
	face.TextColor3 = v[4]
	face.TextStrokeColor3 = if variant == "primary" then Color3.new(1, 1, 1) else Style.C.ink
	face.TextStrokeTransparency = if variant == "primary" then 0.6 else 0.55
	gradient(face, v[1], v[2])
	corner(face, 12)
	stroke(face, Color3.new(1, 1, 1), 2, 0.55)
	face.Parent = holder
	-- relief : soulevé au survol, enfoncé au clic
	local info = TweenInfo.new(0.08)
	local function at(y: number)
		TweenService:Create(face, info, { Position = UDim2.fromOffset(0, y) }):Play()
	end
	face.MouseEnter:Connect(function()
		at(-2)
	end)
	face.MouseLeave:Connect(function()
		at(0)
	end)
	face.MouseButton1Down:Connect(function()
		at(3)
	end)
	face.MouseButton1Up:Connect(function()
		at(0)
	end)
	holder.Parent = parent
	return face, holder
end

-- Champ de saisie (ou d'affichage seul) sur fond encre.
function Style.field(parent: Instance, size: UDim2, textSize: number): TextBox
	local b = Instance.new("TextBox")
	b.BackgroundColor3 = Style.C.ink
	b.BackgroundTransparency = 0.35
	b.Size = size
	b.Font = Style.FONT
	b.TextSize = textSize
	b.TextColor3 = Style.C.txt
	b.PlaceholderColor3 = Style.C.muted
	b.ClearTextOnFocus = false
	b.Text = ""
	corner(b, 12)
	stroke(b, Color3.new(1, 1, 1), 2, 0.7)
	b.Parent = parent
	return b
end

-- Toute l'interface suit la taille de l'écran (référence 1280×720, bornée pour rester lisible sur téléphone).
function Style.autoScale(gui: ScreenGui)
	local scale = Instance.new("UIScale")
	scale.Parent = gui
	local function fit()
		local cam = workspace.CurrentCamera
		if not cam then
			return
		end
		local v = cam.ViewportSize
		scale.Scale = math.clamp(math.min(v.X / 1280, v.Y / 720), 0.55, 1.15)
	end
	fit()
	workspace:GetPropertyChangedSignal("CurrentCamera"):Connect(fit)
	if workspace.CurrentCamera then
		workspace.CurrentCamera:GetPropertyChangedSignal("ViewportSize"):Connect(fit)
	end
end

-- Messages courts empilés en haut de l'écran, qui disparaissent seuls.
function Style.toastHost(gui: ScreenGui): Frame
	local host = Instance.new("Frame")
	host.BackgroundTransparency = 1
	host.AnchorPoint = Vector2.new(0.5, 0)
	host.Position = UDim2.new(0.5, 0, 0, 64)
	host.Size = UDim2.fromOffset(520, 0)
	host.AutomaticSize = Enum.AutomaticSize.Y
	local list = Instance.new("UIListLayout")
	list.Padding = UDim.new(0, 6)
	list.HorizontalAlignment = Enum.HorizontalAlignment.Center
	list.Parent = host
	host.Parent = gui
	return host
end

function Style.toast(host: Frame, text: string, color: Color3?)
	local pill = Instance.new("TextLabel")
	pill.AutomaticSize = Enum.AutomaticSize.X
	pill.Size = UDim2.fromOffset(0, 40)
	pill.BackgroundColor3 = Style.C.ink
	pill.BackgroundTransparency = 0.15
	pill.Font = Style.FONT
	pill.TextSize = 19
	pill.Text = text
	pill.TextColor3 = color or Style.C.txt
	local pad = Instance.new("UIPadding")
	pad.PaddingLeft = UDim.new(0, 18)
	pad.PaddingRight = UDim.new(0, 18)
	pad.Parent = pill
	corner(pill, 20)
	stroke(pill, color or Style.C.gold, 2, 0.2)
	pill.Parent = host
	task.delay(3.2, function()
		local t = TweenService:Create(pill, TweenInfo.new(0.35), { TextTransparency = 1, BackgroundTransparency = 1 })
		t:Play()
		t.Completed:Wait()
		pill:Destroy()
	end)
end

return Style

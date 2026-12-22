--!strict
-- Le thème « Blocky » du jeu web (src/blocky.css), traduit en objets d'interface Roblox, valeur pour valeur :
-- panneaux violets en dégradé à bord clair, tranche sombre sous les panneaux et les boutons, reflets,
-- titres Londrina Solid (à la place de Lilita One, absente de Roblox) et texte FredokaOne (Fredoka),
-- texte « jeu » à contour encre et ombre portée.
-- Toutes les mesures sont en pixels CSS du web : un pixel du web vaut un point d'écran Roblox.
local Blocky = {}

local function hex(s: string): Color3
	return Color3.fromHex(s)
end

-- couleurs de blocky.css (:root)
Blocky.C = {
	ink = hex("#170a33"),
	white = Color3.new(1, 1, 1),
	black = Color3.new(0, 0, 0),
	p1 = Color3.fromRGB(92, 62, 178),
	p2 = Color3.fromRGB(58, 36, 124),
	p3 = Color3.fromRGB(38, 22, 88),
	deep = Color3.fromRGB(14, 6, 36), -- fonds de champs et de segments
	slab = Color3.fromRGB(13, 5, 36), -- tranches et ombres
	txt = hex("#ffffff"),
	muted = hex("#cfc2f2"),
	gold = hex("#ffcf3d"),
	ok = hex("#5dff7a"),
	c1 = hex("#5ef2ff"),
	c2 = hex("#ff7ae0"),
	danger = hex("#ff5c74"),
	err = hex("#ffd0d8"),
}

-- polices : titres (Lilita One sur le web) et texte (Fredoka)
Blocky.F = {
	display = Font.new("rbxassetid://113086061264643", Enum.FontWeight.Heavy),
	body = Font.fromEnum(Enum.Font.FredokaOne),
}
-- Roblox fait tenir toute la ligne (ascendantes et descendantes) dans TextSize : pour retrouver la taille
-- CSS d'un texte du web, on agrandit d'autant (mesuré avec TextService:GetTextBoundsAsync)
local GROW: { [string]: number } = { display = 1 / 0.852, body = 1 / 0.835 }
function Blocky.ts(px: number, kind: string?): number
	return math.floor(px * GROW[kind or "body"] + 0.5)
end

-- majuscules avec les accents du français (text-transform: uppercase)
local ACCENTS: { [string]: string } = {
	["é"] = "É", ["è"] = "È", ["ê"] = "Ê", ["ë"] = "Ë", ["à"] = "À", ["â"] = "Â", ["ä"] = "Ä", ["î"] = "Î",
	["ï"] = "Ï", ["ô"] = "Ô", ["ö"] = "Ö", ["ù"] = "Ù", ["û"] = "Û", ["ü"] = "Ü", ["ç"] = "Ç", ["œ"] = "Œ",
	["æ"] = "Æ", ["ÿ"] = "Ÿ",
}
function Blocky.upper(s: string): string
	return (string.gsub(string.upper(s), "[\195\197][\128-\191]", ACCENTS))
end

-- espacement des lettres (letter-spacing du web, que Roblox n'a pas) : espaces fines entre les caractères
function Blocky.track(s: string, n: number?): string
	local sep = string.rep("\u{200A}", n or 1)
	local out = {}
	for _, c in utf8.codes(s) do
		table.insert(out, utf8.char(c))
	end
	return table.concat(out, sep)
end

-- ---------- briques ----------
function Blocky.corner(o: Instance, r: number)
	local c = Instance.new("UICorner")
	c.CornerRadius = UDim.new(0, r)
	c.Parent = o
end

-- bordure CSS : dessinée à l'intérieur du cadre
function Blocky.border(o: Instance, px: number, color: Color3, alpha: number): UIStroke
	local s = Instance.new("UIStroke")
	s.ApplyStrokeMode = Enum.ApplyStrokeMode.Border
	s.Thickness = px
	s.Color = color
	s.Transparency = 1 - alpha
	pcall(function()
		(s :: any).BorderStrokePosition = Enum.BorderStrokePosition.Inner
	end)
	s.Parent = o
	return s
end

-- dégradé vertical ; stops = { { position 0..1, couleur, opacité } } (le premier à 0, le dernier à 1)
function Blocky.vgrad(o: Instance, stops: { { any } }): UIGradient
	local g = Instance.new("UIGradient")
	g.Rotation = 90
	local cs, ts = {}, {}
	for _, s in stops do
		table.insert(cs, ColorSequenceKeypoint.new(s[1], s[2]))
		table.insert(ts, NumberSequenceKeypoint.new(s[1], 1 - (s[3] or 1)))
	end
	g.Color = ColorSequence.new(cs)
	g.Transparency = NumberSequence.new(ts)
	g.Parent = o
	return g
end

-- reflet « radial-gradient(ellipse at 50% top, blanc alpha, transparent stop) » posé sur un cadre arrondi
function Blocky.glow(o: GuiObject, alpha: number, stop: number, r: number, top: number?)
	local f = Instance.new("Frame")
	f.Name = "Reflet"
	f.BackgroundColor3 = Color3.new(1, 1, 1)
	f.BorderSizePixel = 0
	f.Size = UDim2.fromScale(1, 1)
	f.ZIndex = 0
	Blocky.corner(f, r)
	local g = Instance.new("UIGradient")
	g.Transparency = NumberSequence.new({
		NumberSequenceKeypoint.new(0, 1 - alpha),
		NumberSequenceKeypoint.new(stop, 1),
		NumberSequenceKeypoint.new(1, 1),
	})
	local elliptical = pcall(function()
		(g :: any).Type = Enum.GradientType.Elliptical
	end)
	if elliptical then
		g.Offset = Vector2.new(0, (top or 0) - 0.5)
	else
		g.Rotation = 90
	end
	g.Parent = f
	f.Parent = o
end

-- liseré intérieur (inset 0 2px blanc .32, inset 0 -3px noir .22) : sous le bord, une bande claire en haut
-- et une sombre en bas qui suivent les coins arrondis (cadre arrondi dont seul le bord garde sa couleur)
function Blocky.inset(o: GuiObject, bw: number, r: number)
	local ri = math.max(r - bw, 0)
	local h = math.max(2 * ri, 8)
	local function band(edge: number, px: number, color: Color3, alpha: number)
		local f = Instance.new("Frame")
		f.Name = "Liseré"
		f.BorderSizePixel = 0
		f.BackgroundColor3 = color
		f.AnchorPoint = Vector2.new(0.5, edge)
		f.Position = UDim2.new(0.5, 0, edge, if edge == 0 then bw else -bw)
		f.Size = UDim2.new(1, -2 * bw, 0, h)
		f.ZIndex = 0
		Blocky.corner(f, ri)
		local g = Instance.new("UIGradient")
		g.Rotation = 90
		local k = math.clamp(px / h, 0.01, 0.98)
		local on, off = 1 - alpha, 1
		g.Transparency = if edge == 0
			then NumberSequence.new({ NumberSequenceKeypoint.new(0, on), NumberSequenceKeypoint.new(k, on), NumberSequenceKeypoint.new(k + 0.01, off), NumberSequenceKeypoint.new(1, off) })
			else NumberSequence.new({ NumberSequenceKeypoint.new(0, off), NumberSequenceKeypoint.new(1 - k - 0.01, off), NumberSequenceKeypoint.new(1 - k, on), NumberSequenceKeypoint.new(1, on) })
		g.Parent = f
		f.Parent = o
	end
	band(0, 2, Color3.new(1, 1, 1), 0.32)
	band(1, 3, Color3.new(0, 0, 0), 0.22)
end

-- Texte. opts : text, px (taille CSS), kind ("display" | "body"), color, alpha, upper, stroke (épaisseur CSS
-- de -webkit-text-stroke), strokeColor, shadow (décalage vertical de l'ombre), shadowColor, shadowAlpha,
-- xa, ya, wrap, size, pos, anchor, auto, order, name.
-- L'ombre est un second texte posé dessous ; changer .Text ou .TextColor3 du texte rendu suffit.
export type TextOpts = { [string]: any }
local function rawText(parent: Instance?, o: TextOpts, size: number): TextLabel
	local t = Instance.new("TextLabel")
	t.BackgroundTransparency = 1
	t.BorderSizePixel = 0
	t.FontFace = Blocky.F[o.kind or "body"]
	t.TextSize = size
	t.TextColor3 = o.color or Blocky.C.txt
	t.TextTransparency = 1 - (o.alpha or 1)
	t.TextXAlignment = o.xa or Enum.TextXAlignment.Center
	t.TextYAlignment = o.ya or Enum.TextYAlignment.Center
	t.TextWrapped = o.wrap == true
	t.RichText = o.rich == true
	t.LineHeight = o.lineHeight or 1
	-- la taille de texte choisie par le joueur dans Roblox ne doit pas agrandir l'interface (comme sur le web)
	local lim = Instance.new("UITextSizeConstraint")
	lim.MaxTextSize = size
	lim.MinTextSize = 1
	lim.Parent = t
	if parent then
		t.Parent = parent
	end
	return t
end

local function strokeText(t: TextLabel, px: number, color: Color3, alpha: number?)
	local s = Instance.new("UIStroke")
	s.ApplyStrokeMode = Enum.ApplyStrokeMode.Contextual
	s.Thickness = px / 2 -- le contour CSS est centré sur le tracé : seule la moitié dépasse
	s.Color = color
	s.Transparency = 1 - (alpha or 1)
	s.LineJoinMode = Enum.LineJoinMode.Round
	s.Parent = t
end

function Blocky.text(parent: Instance, o: TextOpts): TextLabel
	local size = Blocky.ts(o.px or 15, o.kind)
	local text = if o.upper then Blocky.upper(o.text or "") else (o.text or "")
	local t = rawText(nil, o, size)
	t.Name = o.name or "Texte"
	t.Text = text
	t.Size = o.size or UDim2.new(1, 0, 0, size)
	if o.pos then
		t.Position = o.pos
	end
	if o.anchor then
		t.AnchorPoint = o.anchor
	end
	if o.auto then
		t.AutomaticSize = o.auto
	end
	t.LayoutOrder = o.order or 0
	if o.z then
		t.ZIndex = o.z
	end
	if o.stroke then
		strokeText(t, o.stroke, o.strokeColor or Blocky.C.ink, o.strokeAlpha)
	end
	if o.shadow then
		-- ombre portée : le cadre dessine l'ombre (texte encre, décalé vers le bas) et un enfant « Face »
		-- dessine le texte visible par-dessus, remonté d'autant (un enfant est toujours dessiné après son parent)
		t.TextColor3 = o.shadowColor or Blocky.C.ink
		t.TextTransparency = 1 - (o.shadowAlpha or 1)
		local st = t:FindFirstChildOfClass("UIStroke")
		if st then
			st.Color = o.shadowColor or Blocky.C.ink
			st.Transparency = 1 - (o.shadowAlpha or 1)
		end
		t.Position = (o.pos or UDim2.new()) + UDim2.fromOffset(0, o.shadow)
		local face = rawText(t, o, size)
		face.Name = "Face"
		face.Size = UDim2.fromScale(1, 1)
		face.Position = UDim2.fromOffset(0, -o.shadow)
		face.Text = text
		if o.stroke then
			strokeText(face, o.stroke, o.strokeColor or Blocky.C.ink, o.strokeAlpha)
		end
		if o.rich then
			-- texte riche (couleurs par mot) : l'ombre reste d'une seule couleur, sans balises
			t.RichText = false
			t.Text = (string.gsub(text, "<[^>]+>", ""))
		else
			t:GetPropertyChangedSignal("Text"):Connect(function()
				face.Text = t.Text
			end)
		end
	end
	t.Parent = parent
	return t
end

-- texte visible d'un texte créé par Blocky.text (la face s'il a une ombre)
function Blocky.face(t: TextLabel): TextLabel
	return (t:FindFirstChild("Face") :: TextLabel?) or t
end
-- ◆ des Éclats en cyan (.coin du web), pour un texte riche
function Blocky.gem(s: string): string
	return (string.gsub(s, "◆", '<font color="#7ff6ff">◆</font>'))
end

function Blocky.setColor(t: TextLabel, c: Color3)
	Blocky.face(t).TextColor3 = c
end

-- ---------- panneaux (.panel) ----------
-- Panneau de taille fixe : tranche sombre dessous, dégradé violet, bord clair, reflet, liseré.
-- Renvoie le contenu (cadre transparent, avec la marge intérieure) et le support (à placer).
export type PanelOpts = { size: UDim2, pos: UDim2?, anchor: Vector2?, radius: number?, pad: { number }?, order: number?, name: string? }
function Blocky.panel(parent: Instance, o: PanelOpts): (Frame, Frame)
	local r = o.radius or 22
	local holder = Instance.new("Frame")
	holder.Name = o.name or "Panneau"
	holder.BackgroundTransparency = 1
	holder.Size = o.size
	holder.Position = o.pos or UDim2.new()
	holder.AnchorPoint = o.anchor or Vector2.zero
	holder.LayoutOrder = o.order or 0
	local slab = Instance.new("Frame")
	slab.Name = "Tranche"
	slab.BorderSizePixel = 0
	slab.BackgroundColor3 = Blocky.C.slab
	slab.BackgroundTransparency = 0.45
	slab.Size = UDim2.fromScale(1, 1)
	slab.Position = UDim2.fromOffset(0, 6)
	Blocky.corner(slab, r)
	slab.Parent = holder
	local face = Instance.new("Frame")
	face.Name = "Face"
	face.BorderSizePixel = 0
	face.BackgroundColor3 = Color3.new(1, 1, 1)
	face.Size = UDim2.fromScale(1, 1)
	Blocky.vgrad(face, { { 0, Blocky.C.p1, 0.95 }, { 0.55, Blocky.C.p2, 0.94 }, { 1, Blocky.C.p3, 0.93 } })
	Blocky.corner(face, r)
	Blocky.border(face, 3, Color3.new(1, 1, 1), 0.34)
	Blocky.glow(face, 0.2, 0.55, r, -0.1)
	Blocky.inset(face, 3, r)
	face.Parent = holder
	local body = Instance.new("Frame")
	body.Name = "Contenu"
	body.BackgroundTransparency = 1
	body.Size = UDim2.fromScale(1, 1)
	body.ZIndex = 2
	local p = o.pad or { 14, 18, 14, 18 }
	local pad = Instance.new("UIPadding")
	pad.PaddingTop = UDim.new(0, p[1] + 3)
	pad.PaddingRight = UDim.new(0, p[2] + 3)
	pad.PaddingBottom = UDim.new(0, p[3] + 3)
	pad.PaddingLeft = UDim.new(0, p[4] + 3)
	pad.Parent = body
	body.Parent = face
	holder.Parent = parent
	return body, holder
end

-- titre de panneau (.panel h2) : majuscules, contour et ombre encre, filet en dessous
function Blocky.h2(parent: Instance, text: string, px: number, order: number?): Frame
	local f = Instance.new("Frame")
	f.Name = "Titre"
	f.BackgroundTransparency = 1
	f.Size = UDim2.new(1, 0, 0, math.floor(px * 1.25) + 12)
	f.LayoutOrder = order or 0
	Blocky.text(f, { text = text, px = px, kind = "display", upper = true, stroke = 3, shadow = math.max(2, math.floor(px / 8)), xa = Enum.TextXAlignment.Left, size = UDim2.new(1, 0, 0, math.floor(px * 1.25)) })
	local rule = Instance.new("Frame")
	rule.Name = "Filet"
	rule.BorderSizePixel = 0
	rule.BackgroundColor3 = Color3.new(1, 1, 1)
	rule.BackgroundTransparency = 0.86
	rule.AnchorPoint = Vector2.new(0, 1)
	rule.Position = UDim2.fromScale(0, 1)
	rule.Size = UDim2.new(1, 0, 0, 3)
	rule.Parent = f
	f.Parent = parent
	return f
end

-- liste verticale (ou horizontale) simple
function Blocky.list(parent: Instance, gap: number, horizontal: boolean?, align: Enum.HorizontalAlignment?): UIListLayout
	local l = Instance.new("UIListLayout")
	l.SortOrder = Enum.SortOrder.LayoutOrder
	l.Padding = UDim.new(0, gap)
	if horizontal then
		l.FillDirection = Enum.FillDirection.Horizontal
		l.VerticalAlignment = Enum.VerticalAlignment.Center
	end
	l.HorizontalAlignment = align or Enum.HorizontalAlignment.Left
	l.Parent = parent
	return l
end

function Blocky.box(parent: Instance, size: UDim2, order: number?, name: string?): Frame
	local f = Instance.new("Frame")
	f.Name = name or "Boîte"
	f.BackgroundTransparency = 1
	f.BorderSizePixel = 0
	f.Size = size
	f.LayoutOrder = order or 0
	f.Parent = parent
	return f
end

-- étiquette de formulaire (.profile label) : petites majuscules grises espacées
function Blocky.label(parent: Instance, text: string, px: number, order: number?): TextLabel
	return Blocky.text(parent, { text = text, px = px, upper = true, color = Blocky.C.muted, xa = Enum.TextXAlignment.Left, order = order, size = UDim2.new(1, 0, 0, math.ceil(px * 1.25)) })
end

return Blocky

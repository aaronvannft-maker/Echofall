--!strict
-- Bouton 3D du thème Blocky (.btn de blocky.css) : face en dégradé avec reflet, bord clair, tranche colorée
-- dessous qui s'écrase quand on appuie, éclat lumineux qui balaie la face. Variantes de couleur du web,
-- tailles normale, petite (.small) et grande à deux lignes (.big : titre Lilita + sous-titre).
local TweenService = game:GetService("TweenService")
local Blocky = require(script.Parent.Blocky)

local Button = {}

local function hex(s: string): Color3
	return Color3.fromHex(s)
end

-- [haut du dégradé, bas, tranche, texte, ombre du texte (couleur, opacité), bord (opacité), reflet, éclat permanent]
export type Variant = { bt: Color3, bb: Color3, bd: Color3, fg: Color3, sh: Color3, sha: number, edge: number, glow: number, shine: boolean, bw: number?, ec: Color3?, st: Color3? }
local WHITE, BLACK = Color3.new(1, 1, 1), Color3.new(0, 0, 0)
local DARK = hex("#3b1c00")
Button.VARIANTS = {
	base = { bt = hex("#8f7ade"), bb = hex("#5b45ad"), bd = hex("#2c1d69"), fg = WHITE, sh = BLACK, sha = 0.28, edge = 0.34, glow = 0.35, shine = false },
	-- le bouton principal n'a pas de bord (styles.css : .btn.primary { border: none })
	primary = { bt = hex("#ffe56b"), bb = hex("#ffad14"), bd = hex("#9a4f00"), fg = DARK, sh = WHITE, sha = 0.45, edge = 0.6, glow = 0.4, shine = true, bw = 0 },
	blue = { bt = hex("#6fdcff"), bb = hex("#1d84ee"), bd = hex("#0b3d86"), fg = WHITE, sh = BLACK, sha = 0.28, edge = 0.34, glow = 0.4, shine = false },
	green = { bt = hex("#84ff94"), bb = hex("#1fbe55"), bd = hex("#0b6328"), fg = WHITE, sh = BLACK, sha = 0.28, edge = 0.34, glow = 0.4, shine = false },
	pink = { bt = hex("#ff92ea"), bb = hex("#cf41c2"), bd = hex("#64135d"), fg = WHITE, sh = BLACK, sha = 0.28, edge = 0.45, glow = 0.4, shine = false },
	danger = { bt = hex("#ff8094"), bb = hex("#e5304b"), bd = hex("#74101f"), fg = WHITE, sh = BLACK, sha = 0.28, edge = 0.5, glow = 0.4, shine = false, ec = hex("#ff5a6e") },
	gold = { bt = hex("#fff3a6"), bb = hex("#f0a800"), bd = hex("#7a4600"), fg = DARK, sh = WHITE, sha = 0.5, edge = 0.75, glow = 0.55, shine = true },
	-- #btn-ready du salon : vert sans bord, texte encre ; une fois prêt (ANNULER), lavande
	ready = { bt = hex("#84ff94"), bb = hex("#1fbe55"), bd = hex("#0b6328"), fg = hex("#170b2e"), sh = hex("#0b6328"), sha = 1, edge = 0.6, glow = 0.4, shine = true, bw = 0, st = hex("#0b6328") },
	isready = { bt = hex("#b9aee0"), bb = hex("#7a6aa8"), bd = hex("#3a2d66"), fg = WHITE, sh = hex("#0b6328"), sha = 1, edge = 0.34, glow = 0.35, shine = false, bw = 0, st = hex("#0b6328") },
} :: { [string]: Variant }
Button.VARIANTS.hl = Button.VARIANTS.pink

-- Mesures (px CSS) : texte, marges, rayon, bord, tranche. Les tailles du web, ordinaires et sur téléphone.
-- shadow : décalage de l'ombre du texte (2 par défaut) ; stroke : contour du texte (couleur : st de la variante)
export type Metrics = { px: number, padX: number, padY: number, radius: number, border: number, slab: number, upper: boolean?, kind: string?, shadow: number?, stroke: number? }
Button.M = {
	normal = { px = 15, padX = 18, padY = 11, radius = 15, border = 3, slab = 5 },
	compact = { px = 13, padX = 12, padY = 8, radius = 13, border = 3, slab = 5 },
	small = { px = 12, padX = 11, padY = 6, radius = 11, border = 2, slab = 3 },
} :: { [string]: Metrics }

export type Opts = {
	text: string?,
	variant: string?,
	m: Metrics?,
	-- grand bouton : titre (Lilita, majuscules) et sous-titre ; tailles en px
	title: string?,
	sub: string?,
	titlePx: number?,
	subPx: number?,
	size: UDim2?, -- taille fixe ; sinon s'ajuste au texte
	minW: number?, -- largeur minimale (min-width du web), le texte reste centré
	pos: UDim2?,
	anchor: Vector2?,
	order: number?,
	name: string?,
	xa: Enum.TextXAlignment?,
	wrap: boolean?,
	gem: boolean?, -- ◆ des Éclats en cyan dans le texte
	-- désactivé : opacité en plus du filtre gris (.lk-side .btn:disabled { opacity: .55 }), sur ce fond
	fade: { alpha: number, over: Color3 }?,
	onClick: (() -> ())?,
}
export type Handle = {
	holder: Frame,
	face: TextButton,
	label: TextLabel?,
	setText: (string) -> (),
	setVariant: (string) -> (),
	setEnabled: (boolean) -> (),
	badge: (number?) -> (),
}

local function shineBand(face: GuiObject, r: number): UIGradient
	local f = Instance.new("Frame")
	f.Name = "Éclat"
	f.BorderSizePixel = 0
	f.BackgroundColor3 = Color3.new(1, 1, 1)
	f.Size = UDim2.fromScale(1, 1)
	f.ZIndex = 1
	Blocky.corner(f, r)
	local g = Instance.new("UIGradient")
	g.Rotation = 10
	g.Transparency = NumberSequence.new({
		NumberSequenceKeypoint.new(0, 1),
		NumberSequenceKeypoint.new(0.42, 1),
		NumberSequenceKeypoint.new(0.5, 0.55),
		NumberSequenceKeypoint.new(0.58, 1),
		NumberSequenceKeypoint.new(1, 1),
	})
	g.Offset = Vector2.new(-1, 0)
	g.Parent = f
	f.Parent = face
	return g
end

function Button.new(parent: Instance, o: Opts): Handle
	local m = o.m or Button.M.normal
	local variant = Button.VARIANTS[o.variant or "base"]
	local r, bw, slabH = m.radius, variant.bw or m.border, m.slab
	local holder = Instance.new("Frame")
	holder.Name = o.name or "Bouton"
	holder.BackgroundTransparency = 1
	holder.Size = o.size or UDim2.new()
	holder.Position = o.pos or UDim2.new()
	holder.AnchorPoint = o.anchor or Vector2.zero
	holder.LayoutOrder = o.order or 0
	if not o.size then
		holder.AutomaticSize = Enum.AutomaticSize.XY
	end

	local slab = Instance.new("Frame")
	slab.Name = "Tranche"
	slab.BorderSizePixel = 0
	slab.Size = UDim2.fromScale(1, 1)
	slab.Position = UDim2.fromOffset(0, slabH)
	Blocky.corner(slab, r)
	slab.Parent = holder

	local face = Instance.new("TextButton")
	face.Name = "Face"
	face.Text = ""
	face.AutoButtonColor = false
	face.BorderSizePixel = 0
	face.BackgroundColor3 = Color3.new(1, 1, 1)
	face.Size = UDim2.fromScale(1, 1)
	face.AutomaticSize = if o.size then Enum.AutomaticSize.None else Enum.AutomaticSize.XY
	Blocky.corner(face, r)
	local grad = Blocky.vgrad(face, { { 0, variant.bt, 1 }, { 1, variant.bb, 1 } })
	local edge = Blocky.border(face, math.max(bw, 0.01), Color3.new(1, 1, 1), if bw > 0 then variant.edge else 0)
	Blocky.glow(face, variant.glow, 0.6, r, 0)
	Blocky.inset(face, bw, r)
	local band = shineBand(face, r)
	local pad = Instance.new("UIPadding")
	pad.PaddingLeft = UDim.new(0, m.padX + bw)
	pad.PaddingRight = UDim.new(0, m.padX + bw)
	pad.PaddingTop = UDim.new(0, m.padY + bw)
	pad.PaddingBottom = UDim.new(0, m.padY + bw)
	face.Parent = holder

	local content = Instance.new("Frame")
	content.Name = "Contenu"
	content.BackgroundTransparency = 1
	content.ZIndex = 2
	content.Size = if o.size then UDim2.fromScale(1, 1) else UDim2.new()
	content.AutomaticSize = if o.size then Enum.AutomaticSize.None else Enum.AutomaticSize.XY

	-- la marge est celle du contenu : sur la face, elle décalerait aussi le reflet, le liseré et l'éclat
	pad.Parent = content
	content.Parent = face

	local labels: { TextLabel } = {}
	local main: TextLabel? = nil
	local function textOpts(px: number, kind: string?, upper: boolean?): Blocky.TextOpts
		return {
			px = px,
			kind = kind,
			upper = upper,
			color = variant.fg,
			shadow = m.shadow or 2,
			shadowColor = variant.sh,
			shadowAlpha = variant.sha,
			stroke = m.stroke,
			strokeColor = variant.st,
			strokeAlpha = 0.9,
			xa = o.xa or Enum.TextXAlignment.Center,
			wrap = o.wrap,
			rich = o.gem,
		}
	end
	if o.title then
		-- .btn.big : titre et sous-titre empilés, alignés à gauche comme sur le web
		local l = Blocky.list(content, 0, false, Enum.HorizontalAlignment.Left)
		l.VerticalAlignment = Enum.VerticalAlignment.Center
		local tp = textOpts(o.titlePx or 23, "display", true)
		tp.text = o.title
		tp.xa = Enum.TextXAlignment.Left
		tp.size = UDim2.new(if o.size then 1 else 0, 0, 0, Blocky.ts(o.titlePx or 23, "display"))
		tp.auto = if o.size then nil else Enum.AutomaticSize.X
		tp.order = 1
		main = Blocky.text(content, tp)
		table.insert(labels, main :: TextLabel)
		if o.sub then
			local sp = textOpts(o.subPx or 13)
			sp.text = o.sub
			sp.xa = Enum.TextXAlignment.Left
			sp.alpha = 0.9
			sp.size = UDim2.new(if o.size then 1 else 0, 0, 0, Blocky.ts(o.subPx or 13))
			sp.auto = if o.size then nil else Enum.AutomaticSize.X
			sp.order = 2
			table.insert(labels, Blocky.text(content, sp))
		end
	else
		local tp = textOpts(m.px, m.kind, m.upper ~= false)
		tp.text = o.text or ""
		tp.size = if o.size then UDim2.fromScale(1, 1) else UDim2.new(0, 0, 0, Blocky.ts(m.px, m.kind))
		tp.auto = if o.size then nil else Enum.AutomaticSize.X
		main = Blocky.text(content, tp)
		table.insert(labels, main :: TextLabel)
		if o.minW and main then
			-- largeur minimale : le texte s'élargit, centré, jusqu'à la largeur voulue moins les marges
			local lim = Instance.new("UISizeConstraint")
			lim.MinSize = Vector2.new(o.minW - 2 * (m.padX + bw), 0)
			lim.Parent = main
		end
	end

	-- état : survol (bord blanc), appui (la face descend sur sa tranche), désactivé (grisé)
	local enabled = true
	local hovered, pressed = false, false
	-- bouton désactivé : filter: grayscale(.6) brightness(.8), puis l'opacité éventuelle sur son fond
	local function off(c: Color3): Color3
		if enabled then
			return c
		end
		local l = 0.2126 * c.R + 0.7152 * c.G + 0.0722 * c.B
		local g = c:Lerp(Color3.new(l, l, l), 0.6)
		g = Color3.new(g.R * 0.8, g.G * 0.8, g.B * 0.8)
		return if o.fade then o.fade.over:Lerp(g, o.fade.alpha) else g
	end
	local function paint()
		edge.Transparency = if bw <= 0 then 1 elseif hovered and enabled then 0 else 1 - variant.edge
		edge.Color = variant.ec or WHITE
		-- appui : la face descend sur sa tranche, dont il ne reste qu'un pixel visible
		face.Position = UDim2.fromOffset(0, if pressed and enabled then slabH - 1 else 0)
		grad.Color = ColorSequence.new(off(variant.bt), off(variant.bb))
		slab.BackgroundColor3 = off(variant.bd)
		for _, l in labels do
			Blocky.setColor(l, off(variant.fg))
		end
	end
	paint()
	face.MouseEnter:Connect(function()
		hovered = true
		paint()
	end)
	face.MouseLeave:Connect(function()
		hovered, pressed = false, false
		paint()
	end)
	face.InputBegan:Connect(function(input: InputObject)
		local t = input.UserInputType
		if t == Enum.UserInputType.MouseButton1 or t == Enum.UserInputType.Touch then
			pressed = true
			paint()
		end
	end)
	face.InputEnded:Connect(function(input: InputObject)
		local t = input.UserInputType
		if t == Enum.UserInputType.MouseButton1 or t == Enum.UserInputType.Touch then
			pressed = false
			paint()
		end
	end)
	face.Activated:Connect(function()
		if enabled and o.onClick then
			o.onClick()
		end
	end)

	-- éclat : balaye la face en boucle (boutons dorés) ou au survol
	local sweeping = false
	local function sweep()
		if sweeping then
			return
		end
		sweeping = true
		band.Offset = Vector2.new(-1, 0)
		local tw = TweenService:Create(band, TweenInfo.new(1.4, Enum.EasingStyle.Sine, Enum.EasingDirection.InOut), { Offset = Vector2.new(1, 0) })
		tw.Completed:Once(function()
			sweeping = false
		end)
		tw:Play()
	end
	if variant.shine then
		task.spawn(function()
			while holder.Parent do
				sweep()
				task.wait(if o.variant == "gold" then 2.2 else 2.6)
			end
		end)
	end
	face.MouseEnter:Connect(sweep)

	local badgeFrame: Frame? = nil
	local handle: Handle = {
		holder = holder,
		face = face,
		label = main,
		setText = function(s: string)
			if main then
				local t = if o.title or m.upper ~= false then Blocky.upper(s) else s
				main.Text = t
				if o.gem then
					-- texte riche sur la face seulement, l'ombre reste unie
					Blocky.face(main).Text = Blocky.gem(t)
				end
			end
		end,
		setVariant = function(name: string)
			variant = Button.VARIANTS[name] or variant
			for _, l in labels do
				Blocky.setColor(l, variant.fg)
				l.TextColor3 = variant.sh
				l.TextTransparency = 1 - variant.sha
			end
			paint()
		end,
		setEnabled = function(on: boolean)
			enabled = on
			face.Active = on
			paint()
		end,
		-- pastille rouge en haut à droite (.badge) ; nil ou 0 la cache
		badge = function(n: number?)
			if not n or n <= 0 then
				if badgeFrame then
					badgeFrame.Visible = false
				end
				return
			end
			if not badgeFrame then
				local b = Instance.new("Frame")
				b.Name = "Pastille"
				b.BorderSizePixel = 0
				b.BackgroundColor3 = Color3.new(1, 1, 1)
				b.AnchorPoint = Vector2.new(1, 0)
				b.Position = UDim2.new(1, -1, 0, 1)
				b.Size = UDim2.fromOffset(16, 16)
				b.AutomaticSize = Enum.AutomaticSize.X
				b.ZIndex = 5
				Blocky.corner(b, 10)
				Blocky.vgrad(b, { { 0, hex("#ff8094"), 1 }, { 1, hex("#e5304b"), 1 } })
				Blocky.border(b, 1.5, Color3.new(1, 1, 1), 1)
				local p = Instance.new("UIPadding")
				p.PaddingLeft = UDim.new(0, 4)
				p.PaddingRight = UDim.new(0, 4)
				p.Parent = b
				Blocky.text(b, { text = "", px = 9, color = Color3.new(1, 1, 1), size = UDim2.new(0, 8, 1, 0), auto = Enum.AutomaticSize.X, name = "N" })
				b.Parent = holder
				badgeFrame = b
			end
			local bf = badgeFrame :: Frame
			bf.Visible = true
			local nl = bf:FindFirstChild("N") :: TextLabel
			nl.Text = tostring(n)
		end,
	}
	holder.Parent = parent
	return handle
end

return Button

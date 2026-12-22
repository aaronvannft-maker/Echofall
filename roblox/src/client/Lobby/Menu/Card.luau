--!strict
-- Carte d'objet du casier et de la boutique (.lk-card du web, src/blocky.css) : fond en dégradé de la
-- couleur de rareté avec un reflet, vignette 3D, nom sur une bande sombre en bas ; cadenas et texte de
-- déblocage par-dessus la vignette si l'objet est verrouillé, pastille verte ✓ s'il est équipé, anneau
-- doré s'il est choisi. La vignette 3D se crée à la demande (load), quand la carte devient visible.
local Blocky = require(script.Parent.Parent.Parent.Ui.Blocky)
local Showcase = require(script.Parent.Parent.Parent.Ui.Showcase) :: any

local C = Blocky.C
local Card = {}

local NIGHT = Color3.fromHex("#12062e")
local STRIP = Color3.fromRGB(14, 6, 36)
local R = 16 -- rayon de la carte
local BW = 3 -- bord

export type Opts = {
	w: number,
	h: number,
	imgH: number,
	stripH: number, -- hauteur de la bande du nom (une ou deux lignes)
	wrap: boolean?, -- nom sur deux lignes
	namePx: number,
	lockPx: number,
	color: Color3, -- rareté
	name: string,
	lock: string?, -- texte du cadenas (objet verrouillé)
	wide: boolean?, -- vignette d'arme (plus large que haute)
	thumb: any?, -- objet à montrer en 3D (voir Showcase)
	price: string?, -- bande de prix (boutique)
	priceKind: string?, -- "coins" | "robux" | "free" | "excl" | "own"
	priceH: number?,
	pricePx: number?,
	case: Color3?, -- caisse : icône dessinée de cette couleur à la place de la vignette
	icon: string?, -- article Robux sans modèle : "pack" (gemme), "vip" (insigne), "pass" (ticket)
	sub: string?, -- ligne sous le nom (« × 2 » des caisses)
	subH: number?,
	order: number?,
	onClick: () -> (),
}
export type Handle = { holder: Frame, set: (sel: boolean, eq: boolean) -> (), load: () -> () }

-- bande arrondie en bas seulement (le haut droit, le bas suit les coins de la carte)
local function strip(parent: GuiObject, h: number, y: number, color: Color3, alpha: number, z: number): Frame
	local f = Instance.new("Frame")
	f.Name = "Bande"
	f.BackgroundTransparency = 1
	f.Position = UDim2.new(0, BW, 0, y)
	f.Size = UDim2.new(1, -2 * BW, 0, h)
	f.ZIndex = z
	local r = R - BW
	local top = Instance.new("Frame")
	top.Name = "Haut"
	top.BorderSizePixel = 0
	top.BackgroundColor3 = color
	top.BackgroundTransparency = 1 - alpha
	top.Size = UDim2.new(1, 0, 0, math.max(h - r, 0))
	top.ZIndex = z
	top.Parent = f
	local bottom = Instance.new("Frame")
	bottom.Name = "Bas"
	bottom.BorderSizePixel = 0
	bottom.BackgroundColor3 = color
	bottom.BackgroundTransparency = 1 - alpha
	bottom.AnchorPoint = Vector2.new(0, 1)
	bottom.Position = UDim2.fromScale(0, 1)
	bottom.Size = UDim2.new(1, 0, 0, 2 * r)
	bottom.ZIndex = z
	Blocky.corner(bottom, r)
	-- seule la moitié basse du cadre arrondi se voit : pas de double épaisseur sous le haut
	local g = Instance.new("UIGradient")
	g.Rotation = 90
	g.Transparency = NumberSequence.new({ NumberSequenceKeypoint.new(0, 1), NumberSequenceKeypoint.new(0.499, 1), NumberSequenceKeypoint.new(0.5, 0), NumberSequenceKeypoint.new(1, 0) })
	g.Parent = bottom
	bottom.Parent = f
	f.Parent = parent
	return f
end

local SEL_TOP = C.p2:Lerp(Color3.new(1, 1, 1), 0.08)
local SEL_BOT = C.p2:Lerp(Color3.new(1, 1, 1), 0.2)

-- icône de caisse (.case-ico) : coffre de la couleur de la caisse, sangle dorée, gemme cyan
local function caseIcon(parent: GuiObject, color: Color3)
	local box = Instance.new("Frame")
	box.Name = "Caisse"
	box.AnchorPoint = Vector2.new(0.5, 0.5)
	box.Position = UDim2.fromScale(0.5, 0.52)
	box.Size = UDim2.fromScale(0.74, 0.74)
	box.BackgroundColor3 = Color3.new(1, 1, 1)
	box.ZIndex = 2
	local ar = Instance.new("UIAspectRatioConstraint")
	ar.AspectRatio = 1.45
	ar.Parent = box
	Blocky.corner(box, 10)
	Blocky.vgrad(box, { { 0, color:Lerp(Color3.new(1, 1, 1), 0.25), 1 }, { 1, color:Lerp(NIGHT, 0.4), 1 } })
	Blocky.border(box, 3, Color3.new(1, 1, 1), 1)
	local strap = Instance.new("Frame")
	strap.Name = "Sangle"
	strap.Position = UDim2.new(-0.06, 0, 0.22, 0)
	strap.Size = UDim2.new(1.12, 0, 0.18, 0)
	strap.BackgroundColor3 = Color3.new(1, 1, 1)
	strap.ZIndex = 3
	Blocky.corner(strap, 5)
	Blocky.vgrad(strap, { { 0, Color3.fromHex("#fff3a6"), 1 }, { 1, Color3.fromHex("#f0a800"), 1 } })
	Blocky.border(strap, 2, Color3.new(1, 1, 1), 1)
	strap.Parent = box
	local gem = Instance.new("Frame")
	gem.Name = "Gemme"
	gem.AnchorPoint = Vector2.new(0.5, 0)
	gem.Position = UDim2.fromScale(0.5, 0.14)
	gem.Size = UDim2.fromScale(0.2, 0.2)
	gem.Rotation = 45
	gem.BackgroundColor3 = Color3.new(1, 1, 1)
	gem.ZIndex = 4
	local gr = Instance.new("UIAspectRatioConstraint")
	gr.Parent = gem
	Blocky.corner(gem, 4)
	local gg = Blocky.vgrad(gem, { { 0, Color3.fromHex("#b6fbff"), 1 }, { 1, Color3.fromHex("#2ab7ff"), 1 } })
	gg.Rotation = 135
	Blocky.border(gem, 2, Color3.new(1, 1, 1), 1)
	gem.Parent = box
	box.Parent = parent
end

-- icône d'un article Robux : gemme des Éclats, insigne VIP ou ticket du passe
local function robuxIcon(parent: GuiObject, kind: string, color: Color3)
	local f = Instance.new("Frame")
	f.Name = "Icone"
	f.AnchorPoint = Vector2.new(0.5, 0.5)
	f.Position = UDim2.fromScale(0.5, 0.5)
	f.BackgroundColor3 = Color3.new(1, 1, 1)
	f.ZIndex = 2
	local ar = Instance.new("UIAspectRatioConstraint")
	ar.Parent = f
	if kind == "sh_kind_pack" then
		f.Size = UDim2.fromScale(0.42, 0.42)
		f.Rotation = 45
		Blocky.corner(f, 8)
		local g = Blocky.vgrad(f, { { 0, Color3.fromHex("#b6fbff"), 1 }, { 1, Color3.fromHex("#2ab7ff"), 1 } })
		g.Rotation = 135
		Blocky.border(f, 3, Color3.new(1, 1, 1), 1)
	elseif kind == "sh_kind_vip" then
		f.Size = UDim2.fromScale(0.6, 0.6)
		Blocky.corner(f, 999)
		Blocky.vgrad(f, { { 0, Color3.fromHex("#fff3a6"), 1 }, { 1, Color3.fromHex("#f0a800"), 1 } })
		Blocky.border(f, 3, Color3.new(1, 1, 1), 1)
		Blocky.text(f, { text = "VIP", px = 22, kind = "display", color = Color3.fromHex("#3b1c00"), size = UDim2.fromScale(1, 1), z = 3 })
	else
		f.Size = UDim2.fromScale(0.7, 0.7)
		ar.AspectRatio = 1.6
		Blocky.corner(f, 10)
		Blocky.vgrad(f, { { 0, color:Lerp(Color3.new(1, 1, 1), 0.3), 1 }, { 1, color:Lerp(NIGHT, 0.3), 1 } })
		Blocky.border(f, 3, Color3.new(1, 1, 1), 1)
		Blocky.text(f, { text = "★", px = 26, color = Color3.fromHex("#ffcf3d"), shadow = 2, size = UDim2.fromScale(1, 1), z = 3 })
	end
	f.Parent = parent
end

function Card.new(parent: Instance, o: Opts): Handle
	local holder = Instance.new("Frame")
	holder.Name = "Carte"
	holder.BackgroundTransparency = 1
	holder.Size = UDim2.fromOffset(o.w, o.h)
	holder.LayoutOrder = o.order or 0

	-- anneau doré de la carte choisie (box-shadow 0 0 0 4px or)
	local ring = Instance.new("Frame")
	ring.Name = "Anneau"
	ring.BorderSizePixel = 0
	ring.BackgroundColor3 = C.gold
	ring.Position = UDim2.fromOffset(-4, -4)
	ring.Size = UDim2.new(1, 8, 1, 8)
	ring.Visible = false
	Blocky.corner(ring, R + 4)
	ring.Parent = holder

	local slab = Instance.new("Frame")
	slab.Name = "Tranche"
	slab.BorderSizePixel = 0
	slab.BackgroundColor3 = C.slab
	slab.BackgroundTransparency = 0.4
	slab.Position = UDim2.fromOffset(0, 5)
	slab.Size = UDim2.fromScale(1, 1)
	Blocky.corner(slab, R)
	slab.Parent = holder

	local face = Instance.new("TextButton")
	face.Name = "Face"
	face.Text = ""
	face.AutoButtonColor = false
	face.BorderSizePixel = 0
	face.BackgroundColor3 = Color3.new(1, 1, 1)
	face.Size = UDim2.fromScale(1, 1)
	Blocky.corner(face, R)
	local top, bot = o.color:Lerp(Color3.new(1, 1, 1), 0.15), o.color:Lerp(NIGHT, 0.45)
	local fill = Blocky.vgrad(face, { { 0, top, 1 }, { 1, bot, 1 } })
	local edge = Blocky.border(face, BW, Color3.new(1, 1, 1), 0.3)
	-- reflet radial-gradient(circle at 50% 38%, blanc .4, transparent 60%)
	local glow = Instance.new("Frame")
	glow.Name = "Reflet"
	glow.BackgroundColor3 = Color3.new(1, 1, 1)
	glow.BorderSizePixel = 0
	glow.AnchorPoint = Vector2.new(0.5, 0.5)
	glow.Position = UDim2.fromScale(0.5, 0.38)
	glow.Size = UDim2.fromOffset(o.w * 1.2, o.w * 1.2)
	glow.ZIndex = 0
	Blocky.corner(glow, o.w)
	local gg = Instance.new("UIGradient")
	gg.Transparency = NumberSequence.new({ NumberSequenceKeypoint.new(0, 0.6), NumberSequenceKeypoint.new(0.5, 1), NumberSequenceKeypoint.new(1, 1) })
	pcall(function()
		(gg :: any).Type = Enum.GradientType.Elliptical
	end)
	gg.Parent = glow
	glow.Parent = face
	Blocky.inset(face, BW, R)

	-- vignette
	local img = Instance.new("Frame")
	img.Name = "Image"
	img.BackgroundTransparency = 1
	img.Position = UDim2.fromOffset(BW + 4, BW + 6)
	img.Size = UDim2.new(1, -2 * (BW + 4), 0, o.imgH)
	img.ZIndex = 2
	img.Parent = face

	if o.case then
		caseIcon(img, o.case)
	elseif o.icon then
		robuxIcon(img, o.icon, o.color)
	end

	-- bande du nom (et du prix en boutique, ou du nombre de caisses)
	local priceH = if o.price then o.priceH or o.stripH - 2 else 0
	local subH = if o.sub then o.subH or 14 else 0
	local nameY = o.h - BW - o.stripH - priceH - subH
	local band = strip(face, o.stripH + priceH + subH, nameY, STRIP, 0.72, 3)
	if o.sub then
		Blocky.text(band, { text = o.sub, px = 10, color = C.muted, size = UDim2.new(1, 0, 0, subH), pos = UDim2.fromOffset(0, o.stripH - 3), z = 4 })
	end
	local name = Blocky.text(band, { text = o.name, px = o.namePx, kind = "display", wrap = o.wrap, size = UDim2.new(1, -4, 0, o.stripH), pos = UDim2.fromOffset(2, -1), z = 4 })
	name.TextTruncate = Enum.TextTruncate.AtEnd
	name.LineHeight = 0.95
	if o.price then
		local kind = o.priceKind
		local bg = Instance.new("Frame")
		bg.Name = "Prix"
		bg.BorderSizePixel = 0
		-- un dégradé se multiplie avec la couleur du fond : fond blanc sous les bandes colorées
		bg.BackgroundColor3 = if kind == "free" or kind == "excl" then Color3.new(1, 1, 1) else STRIP
		bg.BackgroundTransparency = if kind == "free" or kind == "excl" then 0 else 0.12
		bg.Position = UDim2.fromOffset(0, o.stripH)
		bg.Size = UDim2.new(1, 0, 0, priceH)
		bg.ZIndex = 4
		if kind == "free" then
			Blocky.vgrad(bg, { { 0, Color3.fromHex("#84ff94"), 1 }, { 1, Color3.fromHex("#1fbe55"), 1 } })
		elseif kind == "excl" then
			Blocky.vgrad(bg, { { 0, Color3.fromHex("#ffb0f4"), 1 }, { 1, Color3.fromHex("#d04ac0"), 1 } })
		end
		bg.Parent = band
		local col = if kind == "free" then Color3.fromHex("#3b1c00") elseif kind == "excl" then Color3.fromHex("#3b0030") elseif kind == "own" then Color3.fromHex("#9dffb0") else C.white
		local px = o.pricePx or o.namePx + 1
		local coins = kind == "coins"
		Blocky.text(bg, { text = if coins then Blocky.gem(o.price) else o.price, rich = coins, px = if kind == "own" then px - 2 else px, kind = "display", color = col, size = UDim2.fromScale(1, 1), z = 5 })
	end

	-- cadenas
	if o.lock then
		local em = Instance.new("Frame")
		em.Name = "Cadenas"
		em.BorderSizePixel = 0
		em.BackgroundColor3 = STRIP
		em.BackgroundTransparency = 0.25
		em.AnchorPoint = Vector2.new(0, 0)
		em.Position = UDim2.new(0, 4, 0.38, 0)
		em.Size = UDim2.new(1, -8, 0, 0)
		em.AutomaticSize = Enum.AutomaticSize.Y
		em.ZIndex = 5
		Blocky.corner(em, 8)
		local pad = Instance.new("UIPadding")
		pad.PaddingTop, pad.PaddingBottom = UDim.new(0, 2), UDim.new(0, 2)
		pad.PaddingLeft, pad.PaddingRight = UDim.new(0, 3), UDim.new(0, 3)
		pad.Parent = em
		local t = Blocky.text(em, { text = "🔒 " .. o.lock, px = o.lockPx, wrap = true, size = UDim2.new(1, 0, 0, 0), auto = Enum.AutomaticSize.Y, z = 6 })
		t.LineHeight = 1.05
		em.Parent = face
	end

	-- pastille ✓ (équipé)
	local eq = Instance.new("Frame")
	eq.Name = "Equipe"
	eq.BorderSizePixel = 0
	eq.BackgroundColor3 = Color3.new(1, 1, 1)
	eq.AnchorPoint = Vector2.new(1, 0)
	eq.Position = UDim2.new(1, -6, 0, 6)
	eq.Size = UDim2.fromOffset(24, 24)
	eq.ZIndex = 7
	eq.Visible = false
	Blocky.corner(eq, 8)
	Blocky.vgrad(eq, { { 0, Color3.fromHex("#84ff94"), 1 }, { 1, Color3.fromHex("#1fbe55"), 1 } })
	Blocky.border(eq, 2, Color3.new(1, 1, 1), 1)
	Blocky.text(eq, { text = "✓", px = 14, kind = "display", shadow = 1, shadowColor = Color3.fromHex("#0b6328"), size = UDim2.fromScale(1, 1), z = 8 })
	eq.Parent = face

	face.Parent = holder
	face.Activated:Connect(function()
		o.onClick()
	end)
	holder.Parent = parent

	local loaded = false
	return {
		holder = holder,
		set = function(isSel: boolean, isEq: boolean)
			ring.Visible = isSel
			edge.Transparency = if isSel then 0 else 0.7
			-- fond de la carte choisie : voile blanc (.08 → .2) sur le violet du panneau (rendu opaque ici,
			-- sinon l'anneau et la tranche dessous se verraient au travers)
			fill.Color = if isSel then ColorSequence.new(SEL_TOP, SEL_BOT) else ColorSequence.new(top, bot)
			glow.Visible = not isSel
			-- la carte choisie se soulève (translateY(-3px)), son anneau avec elle
			face.Position = UDim2.fromOffset(0, if isSel then -3 else 0)
			ring.Position = UDim2.fromOffset(-4, if isSel then -7 else -4)
			eq.Visible = isEq
		end,
		load = function()
			if loaded then
				return
			end
			loaded = true
			if not o.thumb then
				return
			end
			local vp = Showcase.thumb(img, o.thumb)
			vp.ZIndex = 2
			if o.lock then
				-- objet verrouillé : vignette assombrie (grayscale + brightness .35 sur le web)
				vp.ImageColor3 = if o.wide then Color3.fromRGB(150, 150, 160) else Color3.fromRGB(80, 80, 90)
			end
		end,
	}
end

return Card

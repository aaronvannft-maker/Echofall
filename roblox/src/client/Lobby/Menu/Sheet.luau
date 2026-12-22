--!nonstrict
-- Grand panneau défilant du web (.panel.wide.scroll : profil, aide, arsenal, compte, paramètres) : centré,
-- titre souligné, contenu qui défile, barre de boutons collée en bas (fondu vers le haut, .row:last-child).
-- Les écrans y empilent des titres (h3, h4), des paragraphes, des grilles de cartes (.cards) et leurs
-- propres blocs, avec les marges du web (pas de fusion des marges : le panneau est une colonne flex).
-- Texte riche : **mot** en police d'affichage (les <b> des cartes), !!mot!! en rouge (.warnc).
local GuiService = game:GetService("GuiService")
local Blocky = require(script.Parent.Parent.Parent.Ui.Blocky)
local Button = require(script.Parent.Parent.Parent.Ui.BlockyButton)

local C = Blocky.C
local Sheet = {}

Sheet.METRICS = {
	compact = { padTop = 10, padX = 12, h2Px = 22, h2Stroke = 2, h2Shadow = 3, h2Pad = 6, h2Gap = 8, maxH = 0.96, btn = "compact" },
	normal = { padTop = 20, padX = 20, h2Px = 32, h2Stroke = 3, h2Shadow = 4, h2Pad = 10, h2Gap = 12, maxH = 0.92, btn = "normal" },
}
local H3 = 18.72
local CARD_MIN, CARD_GAP = 260, 10
local INK = Color3.fromHex("#170a33")
local CARD_TXT = Color3.fromHex("#e3d9f6")
local ROW_BG = Color3.fromHex("#2a1763")

-- **mot** → police d'affichage (taille px), !!mot!! → rouge ; le reste est échappé pour le texte riche
function Sheet.rich(s: string, px: number): string
	s = string.gsub(s, "&", "&amp;")
	s = string.gsub(s, "<", "&lt;")
	s = string.gsub(s, ">", "&gt;")
	local size = Blocky.ts(px, "display")
	s = string.gsub(s, "%*%*(.-)%*%*", function(w)
		return string.format('<font family="rbxassetid://113086061264643" weight="heavy" size="%d" color="#ffffff">%s</font>', size, w)
	end)
	s = string.gsub(s, "!!(.-)!!", '<font color="#ff5a5a">%1</font>')
	-- touche (kbd) : pastille blanche, texte encre
	s = string.gsub(s, "%[%[(.-)%]%]", '<mark color="#ffffff"><font color="#170a33" size="' .. Blocky.ts(11) .. '"> %1 </font></mark>')
	return s
end

-- boîte des cartes du web (.card, .wcard, .icard, .rar…) : dégradé blanc léger, bord blanc 3 px, coins 16,
-- ombre portée ; padY/padX : padding CSS (le bord de 3 px s'ajoute à l'intérieur comme en CSS)
function Sheet.box(w: number, order: number, padY: number, padX: number, radius: number?): Frame
	local f = Instance.new("Frame")
	f.Name = "Carte"
	f.BorderSizePixel = 0
	f.BackgroundColor3 = Color3.new(1, 1, 1)
	f.Size = UDim2.fromOffset(w, 0)
	f.AutomaticSize = Enum.AutomaticSize.Y
	f.LayoutOrder = order
	Blocky.corner(f, radius or 16)
	Blocky.vgrad(f, { { 0, Color3.new(1, 1, 1), 0.1 }, { 1, Color3.new(1, 1, 1), 0.04 } })
	Blocky.border(f, 3, Color3.new(1, 1, 1), 0.16)
	local p = Instance.new("UIPadding")
	p.PaddingTop, p.PaddingBottom = UDim.new(0, padY + 3), UDim.new(0, padY + 3)
	p.PaddingLeft, p.PaddingRight = UDim.new(0, padX + 3), UDim.new(0, padX + 3)
	p.Parent = f
	return f
end

export type Opts = {
	name: string,
	title: string,
	buttons: { { text: string, variant: string?, onClick: () -> () } }, -- de gauche à droite, calés à droite
	collapse: boolean?,
}

function Sheet.build(ctx: any, root: Frame, o: Opts): any
	local M = if ctx.compact then Sheet.METRICS.compact else Sheet.METRICS.normal
	local vs = workspace.CurrentCamera.ViewportSize
	local S: any = { M = M }
	local frame = Instance.new("Frame")
	frame.Name = o.name
	frame.BackgroundTransparency = 1
	frame.Size = UDim2.fromScale(1, 1)
	frame.Visible = false
	frame.Parent = root
	-- voile de l'écran (.screen : radial léger, plus sombre sur les bords)
	local veil = Instance.new("Frame")
	veil.Name = "Voile"
	veil.BorderSizePixel = 0
	veil.BackgroundColor3 = INK
	veil.BackgroundTransparency = 0.55
	veil.Size = UDim2.fromScale(1, 1)
	veil.Parent = frame
	S.frame = frame

	-- panneau centré : min(980, 96vw) × 92vh (96vh sur téléphone), sous la barre de Roblox
	-- quand le panneau passe sous le bouton du menu Roblox (en haut à gauche, ~130 px), il commence
	-- juste en dessous et garde 8 px en bas ; sinon il est centré comme sur le web
	local inset = GuiService:GetGuiInset().Y
	local w = math.min(980, math.floor(vs.X * 0.96))
	local h = math.floor(vs.Y * M.maxH)
	local pos, anchor = UDim2.fromScale(0.5, 0.5), Vector2.new(0.5, 0.5)
	local top = math.floor((vs.Y - h) / 2)
	if (vs.X - w) / 2 < 140 and top < inset - 20 then
		top = inset - 20
		h = math.min(h, vs.Y - top - 8)
		pos, anchor = UDim2.new(0.5, 0, 0, top), Vector2.new(0.5, 0)
	end
	local body, holder = Blocky.panel(frame, { size = UDim2.fromOffset(w, h), pos = pos, anchor = anchor, pad = { M.padTop, M.padX, 0, M.padX }, name = "Panneau" })
	S.holder = holder
	S.W = w - 2 * (M.padX + 3)

	-- barre de boutons collée en bas
	local bm = Button.M[M.btn]
	local bh = Blocky.ts(bm.px) + bm.padY * 2 + bm.border * 2
	local rowH = bh + bm.slab + 24
	local row = Instance.new("Frame")
	row.Name = "Boutons"
	row.BorderSizePixel = 0
	row.BackgroundColor3 = ROW_BG
	-- sur toute la largeur intérieure du panneau (sous le bord de 3 px), coins du bas arrondis
	row.AnchorPoint = Vector2.new(0, 1)
	row.Position = UDim2.new(0, -M.padX, 1, 3)
	row.Size = UDim2.new(1, 2 * M.padX, 0, rowH + 3)
	row.ZIndex = 5
	Blocky.corner(row, 19)
	local rp = Instance.new("UIPadding")
	rp.PaddingLeft, rp.PaddingRight, rp.PaddingBottom = UDim.new(0, M.padX), UDim.new(0, M.padX), UDim.new(0, 3)
	rp.Parent = row
	local fade = Instance.new("UIGradient")
	fade.Rotation = 90
	fade.Transparency = NumberSequence.new({ NumberSequenceKeypoint.new(0, 1), NumberSequenceKeypoint.new(0.22, 0), NumberSequenceKeypoint.new(1, 0) })
	fade.Parent = row
	local rl = Blocky.list(row, 10, true, Enum.HorizontalAlignment.Right)
	rl.VerticalAlignment = Enum.VerticalAlignment.Center
	row.Parent = body
	S.buttons = {}
	for i, b in o.buttons do
		local btn = Button.new(row, { text = b.text, variant = b.variant or "primary", m = bm, order = i, onClick = b.onClick })
		btn.holder.ZIndex = 6
		table.insert(S.buttons, btn)
	end

	-- contenu défilant (le titre défile avec, comme sur le web)
	local scroll = Instance.new("ScrollingFrame")
	scroll.Name = "Contenu"
	scroll.BackgroundTransparency = 1
	scroll.BorderSizePixel = 0
	scroll.Size = UDim2.fromScale(1, 1)
	scroll.CanvasSize = UDim2.new()
	scroll.AutomaticCanvasSize = Enum.AutomaticSize.Y
	scroll.ScrollingDirection = Enum.ScrollingDirection.Y
	scroll.ScrollBarThickness = 4
	scroll.ScrollBarImageColor3 = Color3.new(1, 1, 1)
	scroll.ScrollBarImageTransparency = 0.6
	scroll.ElasticBehavior = Enum.ElasticBehavior.Never
	local sp = Instance.new("UIPadding")
	sp.PaddingBottom = UDim.new(0, rowH + 10)
	sp.Parent = scroll
	Blocky.list(scroll, 0)
	scroll.Parent = body
	S.scroll = scroll

	-- ---------- empilement avec les marges du web ----------
	-- collapse : le contenu du web est dans un bloc (div) où les marges verticales fusionnent
	-- (sauf avec le titre, qui est dans la colonne flex du panneau)
	local n, pending = 0, 0
	local function add(inst: GuiObject, top: number, bottom: number)
		local gap = if o.collapse and n > 1 then math.max(pending, top) else pending + top
		if n > 0 and gap > 0 then
			n += 1
			Blocky.box(scroll, UDim2.new(1, 0, 0, gap), n, "Marge")
		end
		n += 1
		inst.LayoutOrder = n
		inst.Parent = scroll
		pending = bottom
	end
	S.add = add

	-- titre (h2 souligné)
	local title = Instance.new("Frame")
	title.Name = "Titre"
	title.BackgroundTransparency = 1
	local h2H = math.floor(M.h2Px * 1.25)
	title.Size = UDim2.new(1, 0, 0, h2H + M.h2Pad + 3)
	local h2 = Blocky.text(title, { text = o.title, px = M.h2Px, kind = "display", upper = true, stroke = M.h2Stroke, shadow = M.h2Shadow, xa = Enum.TextXAlignment.Left, size = UDim2.new(1, 0, 0, h2H) })
	local rule = Instance.new("Frame")
	rule.Name = "Filet"
	rule.BorderSizePixel = 0
	rule.BackgroundColor3 = Color3.new(1, 1, 1)
	rule.BackgroundTransparency = 0.86
	rule.AnchorPoint = Vector2.new(0, 1)
	rule.Position = UDim2.fromScale(0, 1)
	rule.Size = UDim2.new(1, 0, 0, 3)
	rule.Parent = title
	add(title, 0, M.h2Gap)
	function S.setTitle(t: string)
		h2.Text = Blocky.upper(t)
	end

	-- vide le contenu (garde le titre)
	function S.clear()
		for _, c in scroll:GetChildren() do
			if c:IsA("GuiObject") and c ~= title then
				c:Destroy()
			end
		end
		n, pending = 1, M.h2Gap
	end

	-- h3 doré (police d'affichage), marges 1,2 em / 0,5 em
	function S.h3(text: string)
		local t = Blocky.text(nil :: any, { text = text, px = H3, kind = "display", color = C.gold, shadow = 2, xa = Enum.TextXAlignment.Left, size = UDim2.new(1, 0, 0, math.ceil(H3 * 1.15)) })
		add(t, math.floor(H3 * 1.2), math.floor(H3 * 0.5))
		return t
	end

	-- h4 : petites majuscules dorées espacées (titres de sections du profil), avec une note grise
	function S.h4(text: string, note: string?)
		local f = Instance.new("Frame")
		f.Name = "Section"
		f.BackgroundTransparency = 1
		f.Size = UDim2.new(1, 0, 0, 16)
		Blocky.list(f, 6, true)
		Blocky.text(f, { text = Blocky.track(Blocky.upper(text), 2), px = 12, color = C.gold, shadow = 1, size = UDim2.new(0, 0, 1, 0), auto = Enum.AutomaticSize.X, order = 1 })
		if note then
			Blocky.text(f, { text = Blocky.track(Blocky.upper(note), 1), px = 10, color = C.muted, size = UDim2.new(0, 0, 1, 0), auto = Enum.AutomaticSize.X, order = 2 })
		end
		add(f, 12, 8)
		return f
	end

	-- paragraphe (16 px, blanc ; muted : gris)
	function S.p(text: string, muted: boolean?)
		local t = Blocky.text(nil :: any, { text = Sheet.rich(text, 15), rich = true, px = 16, color = if muted then C.muted else C.txt, wrap = true, xa = Enum.TextXAlignment.Left, ya = Enum.TextYAlignment.Top, size = UDim2.new(1, 0, 0, 0), auto = Enum.AutomaticSize.Y })
		t.LineHeight = 1.25
		add(t, 16, 16)
		return t
	end

	-- carte (.card) : titre en police d'affichage, texte gris clair ; hauteur au moins h
	local function card(parent: Instance, c: { title: string, text: string }, cw: number, order: number): Frame
		local f = Sheet.box(cw, order, 12, 14)
		Blocky.list(f, 5)
		Blocky.text(f, { text = c.title, px = 19, kind = "display", shadow = 2, xa = Enum.TextXAlignment.Left, size = UDim2.new(1, 0, 0, 23), order = 1 })
		local t = Blocky.text(f, { text = Sheet.rich(c.text, 14), rich = true, px = 14, color = CARD_TXT, wrap = true, xa = Enum.TextXAlignment.Left, ya = Enum.TextYAlignment.Top, size = UDim2.new(1, 0, 0, 0), auto = Enum.AutomaticSize.Y, order = 2 })
		t.LineHeight = 1.2
		f.Parent = parent
		return f
	end

	-- grille CSS auto-fill minmax(min, 1fr) : make(parent, largeur, ordre) crée la i-ème cellule ;
	-- les cellules d'une rangée prennent la hauteur de la plus grande
	function S.grid(min: number, gap: number, count: number, make: (Instance, number, number) -> GuiObject)
		local cols = math.max(1, math.floor((S.W + gap) / (min + gap)))
		local cw = math.floor((S.W - (cols - 1) * gap) / cols)
		local grid = Instance.new("Frame")
		grid.Name = "Grille"
		grid.BackgroundTransparency = 1
		grid.Size = UDim2.new(1, 0, 0, 0)
		grid.AutomaticSize = Enum.AutomaticSize.Y
		Blocky.list(grid, gap)
		for r = 1, math.ceil(count / cols) do
			local rowF = Blocky.box(grid, UDim2.new(1, 0, 0, 0), r, "Rangee")
			rowF.AutomaticSize = Enum.AutomaticSize.Y
			local rl = Blocky.list(rowF, gap, true)
			rl.Wraps = true
			rl.ItemLineAlignment = Enum.ItemLineAlignment.Stretch
			for i = (r - 1) * cols + 1, math.min(count, r * cols) do
				make(rowF, cw, i)
			end
		end
		add(grid, 0, 0)
		return grid
	end

	-- grille de cartes (.cards : minmax(260px, 1fr), écart 10)
	function S.cards(list: { { title: string, text: string } })
		return S.grid(CARD_MIN, CARD_GAP, #list, function(parent, cw, i)
			return card(parent, list[i], cw, i)
		end)
	end

	return S
end

return Sheet

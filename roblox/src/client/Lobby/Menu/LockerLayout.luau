--!nonstrict
-- Cadre commun du casier et de la boutique (#scr-locker et #scr-shop du web, .screen.sc) : voile, panneau
-- de gauche (titre, onglets, grille de cartes) et panneau de droite en bas (rareté, nom, texte, étiquettes,
-- Retour + bouton d'action). Chaque écran y ajoute ce qui lui est propre (compteur, couleurs, chances…).
-- Mesures du web, téléphone (hauteur ≤ 500) et ordinateur.
local GuiService = game:GetService("GuiService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local TextService = game:GetService("TextService")
local Lang = require(ReplicatedStorage.Shared.Lang)
local Blocky = require(script.Parent.Parent.Parent.Ui.Blocky)
local Button = require(script.Parent.Parent.Parent.Ui.BlockyButton)
local Form = require(script.Parent.Parent.Parent.Ui.BlockyForm)
local CardGrid = require(script.Parent.CardGrid)

local C = Blocky.C
local LockerLayout = {}

LockerLayout.METRICS = {
	compact = {
		padY = 8, padX = 20, pad = 10, h2Px = 22, h2Stroke = 2, h2Shadow = 3, headH = 39, headGap = 10,
		tabs = { px = 10, padX = 8, padY = 4, border = 2, radius = 10, gap = 4 }, tabsGap = 6,
		grid = { min = 78, wideMin = 112, casesMin = 100, gap = 6, namePx = 11, lockPx = 9, stripH = 22, pricePx = 11 },
		side = { w = 330, pad = 10, gap = 6, namePx = 20, tagPx = 9 },
		btn = "compact",
	},
	normal = {
		padY = 20, padX = 20, pad = 14, h2Px = 32, h2Stroke = 3, h2Shadow = 4, headH = 49, headGap = 10,
		tabs = { px = 13, padX = 14, padY = 8, border = 3, radius = 14, gap = 8 }, tabsGap = 10,
		grid = { min = 100, wideMin = 150, casesMin = 130, gap = 8, namePx = 13, lockPx = 10, stripH = 24, pricePx = 14 },
		side = { w = 330, pad = 14, gap = 10, namePx = 30, tagPx = 11 },
		btn = "normal",
	},
}

-- couleurs des étiquettes (4 en boucle, .lk-tags i:nth-child)
local TAG_COLORS = { Color3.fromHex("#5ef2ff"), Color3.fromHex("#ff7ae0"), Color3.fromHex("#ffcf3d"), Color3.fromHex("#5dff7a") }
local EXCL = Color3.fromHex("#ff3df0")
local TAG_GAP = 5

export type Info = { rar: string, rarColor: Color3, name: string, text: string, tags: { string }, excl: string? }
export type Opts = {
	name: string, -- nom de l'écran
	title: string,
	tabs: { { string } }, -- { clé, libellé }
	tabPadX: number?, -- marge des onglets (#shop-tabs : 10 px)
	onTab: (string) -> (),
	action: () -> (), -- bouton principal du panneau de droite
}

-- voile de l'écran (.screen.sc) : encre en haut et en bas
local function veil(parent: Instance)
	local v = Instance.new("Frame")
	v.Name = "Voile"
	v.BorderSizePixel = 0
	v.BackgroundColor3 = C.ink
	v.Size = UDim2.fromScale(1, 1)
	local g = Instance.new("UIGradient")
	g.Rotation = 90
	g.Transparency = NumberSequence.new({ NumberSequenceKeypoint.new(0, 0.5), NumberSequenceKeypoint.new(0.2, 1), NumberSequenceKeypoint.new(0.72, 1), NumberSequenceKeypoint.new(1, 0.45) })
	g.Parent = v
	v.Parent = parent
end

local function textSize(text: string, px: number, width: number?): Vector2
	return TextService:GetTextSize(text, Blocky.ts(px), Enum.Font.FredokaOne, Vector2.new(width or 1e4, 1e4))
end

function LockerLayout.build(ctx: any, root: Frame, o: Opts): any
	local M = if ctx.compact then LockerLayout.METRICS.compact else LockerLayout.METRICS.normal
	local vs = workspace.CurrentCamera.ViewportSize
	local L: any = { M = M }
	local frame = Instance.new("Frame")
	frame.Name = o.name
	frame.BackgroundTransparency = 1
	frame.Size = UDim2.fromScale(1, 1)
	frame.Visible = false
	frame.Parent = root
	veil(frame)
	L.frame = frame

	-- ---------- panneau de gauche ----------
	-- sous les boutons de Roblox en haut à gauche
	local top = math.max(M.padY, GuiService:GetGuiInset().Y)
	local panelW = math.min(560, math.floor(vs.X * 0.54))
	local body = Blocky.panel(frame, { size = UDim2.fromOffset(panelW, vs.Y - top - M.padY), pos = UDim2.fromOffset(M.padX, top), pad = { M.pad, M.pad, M.pad, M.pad }, name = "Liste" })
	L.body = body
	L.innerW = panelW - 2 * (M.pad + 3)

	local head = Blocky.box(body, UDim2.new(1, 0, 0, M.headH), 1, "Entete")
	Blocky.list(head, 10, true).VerticalAlignment = Enum.VerticalAlignment.Top
	local h2 = Blocky.text(head, { text = o.title, px = M.h2Px, kind = "display", upper = true, stroke = M.h2Stroke, shadow = M.h2Shadow, size = UDim2.new(0, 0, 0, math.floor(M.h2Px * 1.15)), auto = Enum.AutomaticSize.X, order = 1 })
	h2.TextXAlignment = Enum.TextXAlignment.Left
	L.head = head
	L.h2H = math.floor(M.h2Px * 1.15)

	L.tabs = Form.tabs(body, {
		items = o.tabs,
		value = o.tabs[1][1],
		px = M.tabs.px, padX = o.tabPadX or M.tabs.padX, padY = M.tabs.padY, gap = M.tabs.gap, border = M.tabs.border, radius = M.tabs.radius,
		order = 2,
		onChange = o.onTab,
	})
	L.tabs.frame.Position = UDim2.fromOffset(0, M.headH + M.headGap)
	L.tabs.frame.Size = UDim2.new(1, 0, 0, L.tabs.frame.Size.Y.Offset)
	L.tabsBottom = M.headH + M.headGap + L.tabs.frame.Size.Y.Offset - 4 + M.tabsGap

	-- grille des cartes, sous ce que l'écran place entre les onglets et elle
	local grid = CardGrid.scroller(body)
	L.grid = grid
	function L.setGridTop(y: number)
		grid.Position = UDim2.fromOffset(-6, y - 6)
		grid.Size = UDim2.new(1, 12, 1, -y + 6)
	end
	L.setGridTop(L.tabsBottom)

	local handles: { any } = {}
	local listKey = ""
	local function loadVisible()
		CardGrid.loadVisible(grid, handles)
	end
	grid:GetPropertyChangedSignal("CanvasPosition"):Connect(loadVisible)
	-- reconstruit la grille quand sig change ; rend les poignées des cartes (dans l'ordre des entrées)
	function L.cards(sig: string, entries: { any }, kind: string?): { any }
		if sig == listKey then
			return handles
		end
		listKey = sig
		for _, c in handles do
			c.holder:Destroy()
		end
		local G = M.grid
		handles = CardGrid.fill(grid, entries, {
			width = L.innerW,
			min = if kind == "wide" then G.wideMin elseif kind == "cases" then G.casesMin else G.min,
			gap = G.gap, namePx = G.namePx, lockPx = G.lockPx, stripH = G.stripH, wide = kind == "wide", cases = kind == "cases",
			priceH = if entries[1] and entries[1].price then G.pricePx + 10 else nil, pricePx = G.pricePx,
		})
		task.defer(loadVisible)
		return handles
	end
	function L.resetCards()
		listKey = ""
	end

	-- ---------- panneau de droite (objet choisi) ----------
	local S = M.side
	-- hauteur calculée à chaque objet (fit()) : le panneau colle au bas de l'écran
	local sideBody, side = Blocky.panel(frame, { size = UDim2.fromOffset(S.w, 200), pos = UDim2.new(1, -M.padX, 1, -M.padY), anchor = Vector2.new(1, 1), pad = { S.pad, S.pad, S.pad, S.pad }, name = "Objet" })
	L.side = sideBody
	L.sideW = S.w - 2 * (S.pad + 3)
	Blocky.list(sideBody, S.gap)
	local rarH, nmH = 15, math.ceil(S.namePx * 1.1) + 3
	local nameBox = Blocky.box(sideBody, UDim2.new(1, 0, 0, 0), 1, "Nom")
	Blocky.list(nameBox, 0)
	local rar = Blocky.text(nameBox, { text = "", px = 12, upper = true, shadow = 1, xa = Enum.TextXAlignment.Left, size = UDim2.new(1, 0, 0, rarH), order = 1 })
	local nm = Blocky.text(nameBox, { text = "", px = S.namePx, kind = "display", stroke = 3, shadow = 3, wrap = true, xa = Enum.TextXAlignment.Left, size = UDim2.new(1, 0, 0, nmH), order = 2 })
	nm.LineHeight = 0.95
	local state = Blocky.text(nameBox, { text = "", px = 13, xa = Enum.TextXAlignment.Left, ya = Enum.TextYAlignment.Top, wrap = true, size = UDim2.new(1, 0, 0, 0), order = 3 })
	state.LineHeight = 1.1

	local tagH = Blocky.ts(S.tagPx) + 10
	local tagRow = Blocky.box(sideBody, UDim2.new(1, 0, 0, 0), 2, "Etiquettes")
	Blocky.list(tagRow, TAG_GAP, true).Wraps = true

	local bm = Button.M[M.btn]
	local bh = Blocky.ts(bm.px) + bm.padY * 2 + bm.border * 2
	L.btn, L.btnH = bm, bh
	local row = Blocky.box(sideBody, UDim2.new(1, 0, 0, bh + bm.slab), 9, "Boutons")
	local back = Button.new(row, { text = Lang.t("lk_back"), variant = "base", m = bm, size = UDim2.new(0.5, -4, 0, bh), onClick = function()
		ctx.back()
	end })
	back.holder.Size = UDim2.new(0.5, -4, 0, bh + bm.slab)
	local action = Button.new(row, { text = "", variant = "primary", m = bm, size = UDim2.new(0.5, -4, 0, bh), pos = UDim2.new(0.5, 4, 0, 0), wrap = true, gem = true, fade = { alpha = 0.55, over = C.p2 }, onClick = o.action })
	action.holder.Size = UDim2.new(0.5, -4, 0, bh + bm.slab)

	-- bouton principal : passe sur deux lignes quand son texte est trop long (Retour reste centré)
	function L.setAction(text: string, enabled: boolean)
		action.setText(text)
		action.setEnabled(enabled)
		local avail = L.sideW / 2 - 4 - 2 * (bm.padX + bm.border)
		local two = textSize(string.upper(text), bm.px).X > avail
		local h = bh + (if two then Blocky.ts(bm.px) else 0)
		action.holder.Size = UDim2.new(0.5, -4, 0, h + bm.slab)
		back.holder.Position = UDim2.fromOffset(0, math.floor((h - bh) / 2))
		row.Size = UDim2.new(1, 0, 0, h + bm.slab)
	end

	-- hauteurs particulières (enfants dont la taille suit leur contenu)
	local heights: { [Instance]: () -> number } = {}
	function L.height(child: Instance, fn: () -> number)
		heights[child] = fn
	end

	local function tagChip(text: string, i: number, excl: boolean)
		local t = Instance.new("Frame")
		t.Name = "Etiquette"
		t.BorderSizePixel = 0
		t.BackgroundColor3 = C.deep
		t.BackgroundTransparency = 0.45
		t.AutomaticSize = Enum.AutomaticSize.X
		t.Size = UDim2.fromOffset(0, tagH)
		t.LayoutOrder = i
		Blocky.corner(t, 8)
		Blocky.border(t, 2, if excl then EXCL else TAG_COLORS[(i - 1) % 4 + 1], if excl then 0.75 else 0.6)
		local p = Instance.new("UIPadding")
		p.PaddingLeft, p.PaddingRight = UDim.new(0, 10), UDim.new(0, 10)
		p.Parent = t
		Blocky.text(t, { text = text, px = S.tagPx, upper = true, color = if excl then Color3.fromHex("#ffb0f4") else nil, size = UDim2.new(0, 0, 1, 0), auto = Enum.AutomaticSize.X })
		t.Parent = tagRow
	end

	-- hauteur du panneau de droite selon ce qui y est montré
	function L.fit()
		local stateH = if state.Visible then math.ceil(textSize(state.Text, 13, L.sideW).Y * 1.1) else 0
		state.Size = UDim2.new(1, 0, 0, stateH)
		-- nom long : deux lignes (la police d'affichage fait environ 0,78 × la largeur de Fredoka)
		local two = textSize(nm.Text, S.namePx).X * 0.78 > L.sideW
		local nameH = if two then nmH * 2 - 2 else nmH
		nm.Size = UDim2.new(1, 0, 0, nameH)
		nameBox.Size = UDim2.new(1, 0, 0, rarH + nameH + stateH)
		local h, n = 0, 0
		for _, c in sideBody:GetChildren() do
			if c:IsA("GuiObject") and c.Visible then
				local fn = heights[c]
				h += if fn then fn() else c.Size.Y.Offset
				n += 1
			end
		end
		side.Size = UDim2.fromOffset(S.w, h + math.max(0, n - 1) * S.gap + 2 * (S.pad + 3))
	end

	-- objet choisi : rareté, nom, texte, étiquettes (la dernière en rose si excl)
	function L.show(info: Info)
		rar.Text = Blocky.upper(Blocky.track(info.rar, 2))
		Blocky.setColor(rar, info.rarColor)
		nm.Text = info.name
		state.Text = info.text
		state.Visible = info.text ~= ""
		for _, c in tagRow:GetChildren() do
			if c:IsA("GuiObject") then
				c:Destroy()
			end
		end
		local rows, x = 1, 0
		for i, t in info.tags do
			tagChip(t, i, t == info.excl)
			local w = textSize(string.upper(t), S.tagPx).X + 20
			if x > 0 and x + w > L.sideW then
				rows += 1
				x = 0
			end
			x += w + TAG_GAP
		end
		tagRow.Size = UDim2.new(1, 0, 0, rows * tagH + (rows - 1) * TAG_GAP)
		tagRow.Visible = #info.tags > 0
	end

	return L
end

return LockerLayout

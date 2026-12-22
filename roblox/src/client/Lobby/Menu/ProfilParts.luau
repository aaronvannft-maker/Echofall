--!nonstrict
-- Pièces de l'écran Profil (renderProfile de src/ui.js) : badge de niveau (.lv.big), barre d'XP
-- (.xpbar), ligne de défi (.ch), case de stat (.stats3), case de maîtrise (.ms) et barème ELO
-- (.elo-rules). Chaque fonction crée sa pièce dans parent, aux mesures du web.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Lang = require(ReplicatedStorage.Shared.Lang)
local Cosmetics = require(ReplicatedStorage.Shared.Data.Cosmetics) :: any
local RankedData = require(ReplicatedStorage.Shared.Data.Ranked) :: any
local Ranked = require(ReplicatedStorage.Shared.Logic.Ranked) :: any
local Blocky = require(script.Parent.Parent.Parent.Ui.Blocky)
local Sheet = require(script.Parent.Sheet)

local C = Blocky.C
local Parts = {}

local GOLD_TXT = Color3.fromHex("#3b1c00")
local OK = Color3.fromHex("#7dffb0")

-- texte traduit s'il existe, sinon le texte du web
local function tr(key: string, web: string): string
	return if Lang.has(key) then Lang.t(key) else web
end
Parts.tr = tr

-- badge de niveau doré (.lv.big) : tranche brune dessous, bord blanc, chiffre encre
function Parts.lvBadge(parent: Instance, w: number, h: number, px: number): TextLabel
	local holder = Instance.new("Frame")
	holder.Name = "Niveau"
	holder.BackgroundTransparency = 1
	holder.Size = UDim2.fromOffset(w, h + 4)
	holder.LayoutOrder = 1
	local slab = Instance.new("Frame")
	slab.BorderSizePixel = 0
	slab.BackgroundColor3 = Color3.fromHex("#9a4f00")
	slab.Size = UDim2.fromOffset(w, h)
	slab.Position = UDim2.fromOffset(0, 4)
	Blocky.corner(slab, 20)
	slab.Parent = holder
	local face = Instance.new("Frame")
	face.BorderSizePixel = 0
	face.BackgroundColor3 = Color3.new(1, 1, 1)
	face.Size = UDim2.fromOffset(w, h)
	Blocky.corner(face, 20)
	Blocky.vgrad(face, { { 0, Color3.fromHex("#ffe56b") }, { 1, Color3.fromHex("#ffad14") } })
	Blocky.border(face, 3, Color3.new(1, 1, 1), 1)
	Blocky.inset(face, 3, 20)
	face.Parent = holder
	local t = Blocky.text(face, { text = "1", px = px, kind = "display", color = GOLD_TXT, shadow = 2, shadowColor = Color3.new(1, 1, 1), shadowAlpha = 0.5, size = UDim2.fromScale(1, 1), z = 2 })
	holder.Parent = parent
	return t
end

-- barre d'XP (.xpbar) : fond sombre bordé, remplissage cyan à deux tons (vert quand c'est fini)
function Parts.xpbar(parent: Instance, h: number, order: number): (number, boolean?) -> ()
	local b = Instance.new("Frame")
	b.Name = "Barre"
	b.BorderSizePixel = 0
	b.BackgroundColor3 = Color3.fromHex("#0e0624")
	b.BackgroundTransparency = 0.3
	b.Size = UDim2.new(1, 0, 0, h)
	b.LayoutOrder = order
	b.ClipsDescendants = true
	Blocky.corner(b, math.min(8, h / 2))
	Blocky.border(b, 2, Color3.fromHex("#0d0524"), 0.2)
	local fill = Instance.new("Frame")
	fill.Name = "Plein"
	fill.BorderSizePixel = 0
	fill.BackgroundColor3 = Color3.new(1, 1, 1)
	fill.Size = UDim2.fromScale(0, 1)
	Blocky.corner(fill, math.min(8, h / 2))
	local grad = Instance.new("UIGradient")
	grad.Rotation = 90
	grad.Parent = fill
	fill.Parent = b
	b.Parent = parent
	return function(k: number, done: boolean?)
		fill.Size = UDim2.fromScale(math.clamp(k, 0, 1), 1)
		local top, bot = if done then Color3.fromHex("#b6ffc2") else Color3.fromHex("#9ff8ff"), if done then Color3.fromHex("#2fd36a") else Color3.fromHex("#22c3e6")
		grad.Color = ColorSequence.new({ ColorSequenceKeypoint.new(0, top), ColorSequenceKeypoint.new(0.45, top), ColorSequenceKeypoint.new(0.451, bot), ColorSequenceKeypoint.new(1, bot) })
	end
end

-- récompense d'un défi : « +250 XP · ◆60 · 🎁 Arsenal » (doré, Éclats en cyan, caisse à sa couleur)
local function reward(c: any): string
	local s = string.format('+%d XP · <font color="#7ff6ff">◆</font>%d', c.xp, c.coins)
	local case = c.box and Cosmetics.CASES[c.box]
	if case then
		local short = string.gsub(string.gsub(case.name, "Caisse ", ""), "^d’", "")
		short = string.gsub(string.gsub(short, "^de ", ""), "^d'", "")
		s ..= string.format(' · <font color="%s">🎁 %s</font>', case.color, short)
	end
	return s
end

-- ligne de défi (.ch) : texte et barre à gauche (prennent la place libre), avancement et récompense
-- à droite (au moins 70 px)
function Parts.challenge(parent: Instance, c: any, order: number)
	local f = Sheet.box(0, order, 8, 12)
	f.Size = UDim2.new(1, 0, 0, 0)
	if c.done then
		Blocky.vgrad(f, { { 0, Color3.fromHex("#5dff7a"), 0.25 }, { 1, Color3.fromHex("#1fbe55"), 0.12 } })
		local edge = f:FindFirstChildOfClass("UIStroke") :: UIStroke
		edge.Color, edge.Transparency = Color3.fromHex("#84ff94"), 0.5
	end
	local l = Blocky.list(f, 12, true)
	l.VerticalAlignment = Enum.VerticalAlignment.Center
	local left = Instance.new("Frame")
	left.Name = "Defi"
	left.BackgroundTransparency = 1
	left.Size = UDim2.new(0, 0, 0, 0)
	left.AutomaticSize = Enum.AutomaticSize.Y
	left.LayoutOrder = 1
	local grow = Instance.new("UIFlexItem")
	grow.FlexMode = Enum.UIFlexMode.Fill
	grow.Parent = left
	Blocky.list(left, 5)
	-- c.text est le texte du web, nombre déjà placé ; la traduction garde « N » à remplacer
	local text = if Lang.has("chx_" .. c.id) then (string.gsub(Lang.t("chx_" .. c.id), "N", tostring(c.goal), 1)) else c.text
	Blocky.text(left, { text = text, px = 15, xa = Enum.TextXAlignment.Left, size = UDim2.new(1, 0, 0, 16), order = 1 })
	Parts.xpbar(left, 8, 2)(c.n / c.goal, c.done)
	left.Parent = f
	local right = Instance.new("Frame")
	right.Name = "Avancement"
	right.BackgroundTransparency = 1
	right.Size = UDim2.fromOffset(0, 0)
	right.AutomaticSize = Enum.AutomaticSize.XY
	right.LayoutOrder = 2
	local min = Instance.new("UISizeConstraint")
	min.MinSize = Vector2.new(70, 0)
	min.Parent = right
	local rl = Blocky.list(right, 0, false, Enum.HorizontalAlignment.Right)
	rl.VerticalAlignment = Enum.VerticalAlignment.Center
	Blocky.text(right, { text = if c.done then "✓" else string.format("%d/%d", math.floor(c.n), c.goal), px = 18, kind = "display", color = if c.done then OK else C.txt, xa = Enum.TextXAlignment.Right, size = UDim2.fromOffset(0, 20), auto = Enum.AutomaticSize.X, order = 1 })
	Blocky.text(right, { text = reward(c), rich = true, px = 11, color = C.gold, xa = Enum.TextXAlignment.Right, size = UDim2.fromOffset(0, 13), auto = Enum.AutomaticSize.X, order = 2 })
	right.Parent = f
	f.Parent = parent
	return f
end

-- case de stat (.stats3 div) : grand chiffre contouré, libellé gris
function Parts.stat(parent: Instance, value: string, label: string, cw: number, order: number, px: number)
	local f = Sheet.box(cw, order, 12, 12)
	Blocky.list(f, 2)
	Blocky.text(f, { text = value, px = px, kind = "display", stroke = if px > 24 then 3 else 2, shadow = if px > 24 then 3 else 2, xa = Enum.TextXAlignment.Left, size = UDim2.new(1, 0, 0, math.ceil(px * 1.15)), order = 1 })
	Blocky.text(f, { text = label, px = 13, color = C.muted, xa = Enum.TextXAlignment.Left, size = UDim2.new(1, 0, 0, 16), order = 2 })
	f.Parent = parent
	return f
end

-- case de maîtrise (.ms) : arme, palier atteint (à sa couleur), éliminations et palier suivant
function Parts.mastery(parent: Instance, name: string, n: number, t: any, nextT: any, cw: number, order: number)
	local f = Sheet.box(cw, order, 8, 10)
	Blocky.list(f, 1)
	Blocky.text(f, { text = name, px = 15, xa = Enum.TextXAlignment.Left, size = UDim2.new(1, 0, 0, 19), order = 1 })
	local tierName = if t then tr("mst_" .. t[2], t[2]) else "—"
	Blocky.text(f, { text = tierName, px = 15, kind = "display", color = if t then Color3.fromHex(t[3]) else Color3.fromHex("#8a84a3"), xa = Enum.TextXAlignment.Left, size = UDim2.new(1, 0, 0, 18), order = 2 })
	local small = Lang.t("pf_kills", n)
	if nextT then
		small ..= Lang.t("pf_next_m", tr("mst_" .. nextT[2], nextT[2]), nextT[1])
	end
	Blocky.text(f, { text = small, px = 11, color = C.muted, xa = Enum.TextXAlignment.Left, size = UDim2.new(1, 0, 0, 14), order = 3 })
	f.Parent = parent
	return f
end

-- barème des gains ELO (.elo-rules)
function Parts.eloRules(parent: Instance, order: number): Frame
	local G = RankedData.ELO_GAIN
	local f = Instance.new("Frame")
	f.Name = "BaremeElo"
	f.BackgroundColor3 = Color3.new(0, 0, 0)
	f.BackgroundTransparency = 0.78
	f.Size = UDim2.new(1, 0, 0, 0)
	f.AutomaticSize = Enum.AutomaticSize.Y
	f.LayoutOrder = order
	Blocky.corner(f, 12)
	Blocky.border(f, 2, C.gold, 0.75)
	local p = Instance.new("UIPadding")
	p.PaddingTop, p.PaddingBottom = UDim.new(0, 10), UDim.new(0, 10)
	p.PaddingLeft, p.PaddingRight = UDim.new(0, 14), UDim.new(0, 14)
	p.Parent = f
	Blocky.list(f, 3)
	Blocky.text(f, { text = Lang.t("elo_how"), px = 16, kind = "display", color = C.gold, shadow = 2, xa = Enum.TextXAlignment.Left, size = UDim2.new(1, 0, 0, 22), order = 1 })
	local rows = {
		{ Lang.t("elo_alive"), Lang.t("elo_alive_v", G.survive, G.surviveMax) },
		{ Lang.t("elo_kills"), Lang.t("elo_kills_v", G.kill, G.killMax) },
	}
	for i = #G.top, 1, -1 do
		local t = G.top[i]
		table.insert(rows, { (if t[3] == "Top 1" then "👑 " else "🏅 ") .. t[3], "+" .. t[2] })
	end
	table.insert(rows, { Lang.t("elo_fee"), Lang.t("elo_fee_v", Ranked.fee(1000, 1000)), true })
	for i, r in rows do
		local row = Blocky.box(f, UDim2.new(1, 0, 0, 16), i + 1, "Ligne")
		Blocky.text(row, { text = r[1], px = 13, xa = Enum.TextXAlignment.Left, size = UDim2.fromScale(0.35, 1) })
		local v = Blocky.text(row, { text = r[2], px = if r[3] then 12 else 13, color = if r[3] then Color3.fromHex("#ffb0bd") else Color3.fromHex("#5dff9a"), xa = Enum.TextXAlignment.Right, size = UDim2.fromScale(0.65, 1), pos = UDim2.fromScale(0.35, 0) })
		v.TextTruncate = Enum.TextTruncate.AtEnd
	end
	local note = Blocky.text(f, { text = Lang.t("elo_team"), px = 13, color = C.muted, wrap = true, xa = Enum.TextXAlignment.Left, size = UDim2.new(1, 0, 0, 0), auto = Enum.AutomaticSize.Y, order = 20 })
	note.LayoutOrder = 20
	f.Parent = parent
	return f
end

return Parts

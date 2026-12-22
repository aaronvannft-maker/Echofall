--!strict
-- Carte de rang classé (.rk du web) : emblème, rang et division, cote ELO, barre vers le rang suivant,
-- saison. Couleurs du rang (TIERS). Utilisée au salon (classé) et dans le profil.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Ranked = require(ReplicatedStorage.Shared.Logic.Ranked) :: any
local RankedData = require(ReplicatedStorage.Shared.Data.Ranked) :: any
local Lang = require(ReplicatedStorage.Shared.Lang)
local Blocky = require(script.Parent.Blocky)

local RankCard = {}
local ICO = { [0] = "◇", [1] = "⛉", [2] = "⛊", [3] = "◆", [4] = "✦" }

export type Card = { frame: Frame, set: (any) -> () }

function RankCard.new(parent: Instance, small: boolean?, order: number?): Card
	local h = if small then 58 else 112
	local f = Instance.new("Frame")
	f.Name = "Rang"
	f.BackgroundColor3 = Color3.new(1, 1, 1)
	f.BorderSizePixel = 0
	f.Size = UDim2.new(1, 0, 0, h)
	f.LayoutOrder = order or 0
	Blocky.corner(f, 16)
	local grad = Instance.new("UIGradient")
	grad.Rotation = 45
	grad.Parent = f
	local edge = Blocky.border(f, 3, Color3.new(1, 1, 1), 1)
	local ico = Instance.new("Frame")
	ico.Name = "Embleme"
	ico.BackgroundColor3 = Color3.new(0, 0, 0)
	ico.BackgroundTransparency = 0.65
	ico.AnchorPoint = Vector2.new(0, 0.5)
	ico.Position = UDim2.new(0, 12, 0.5, 0)
	ico.Size = UDim2.fromOffset(if small then 40 else 52, if small then 40 else 52)
	Blocky.corner(ico, 14)
	ico.Parent = f
	local icoText = Blocky.text(ico, { text = "", px = if small then 22 else 30, shadow = 2, size = UDim2.fromScale(1, 1) })
	local x0 = 12 + (if small then 40 else 52) + 12
	local col = Blocky.box(f, UDim2.new(1, -x0 - 12, 1, -16), 0, "Texte")
	col.Position = UDim2.fromOffset(x0, 8)
	local l = Blocky.list(col, 2)
	l.VerticalAlignment = Enum.VerticalAlignment.Center
	l.Padding = UDim.new(0, 3)
	Blocky.text(col, { text = Lang.t("rk_your"), px = 11, color = Blocky.C.muted, xa = Enum.TextXAlignment.Left, size = UDim2.new(1, 0, 0, 13), order = 1 })
	-- rang (couleur du rang, contour) et pastille de la cote (.rk-elo)
	local head = Blocky.box(col, UDim2.new(1, 0, 0, if small then 20 else 25), 2, "Tete")
	Blocky.list(head, 8, true).VerticalAlignment = Enum.VerticalAlignment.Center
	local name = Blocky.text(head, { text = "", px = if small then 17 else 21, kind = "display", stroke = 3, shadow = 2, xa = Enum.TextXAlignment.Left, size = UDim2.fromScale(0, 1), auto = Enum.AutomaticSize.X, order = 1 })
	local pill = Instance.new("Frame")
	pill.Name = "Cote"
	pill.BackgroundColor3 = Color3.new(0, 0, 0)
	pill.BackgroundTransparency = 0.65
	pill.Size = UDim2.fromOffset(0, if small then 18 else 22)
	pill.AutomaticSize = Enum.AutomaticSize.X
	pill.LayoutOrder = 2
	Blocky.corner(pill, 11)
	local pillEdge = Blocky.border(pill, 2, Color3.new(1, 1, 1), 1)
	local pp = Instance.new("UIPadding")
	pp.PaddingLeft, pp.PaddingRight = UDim.new(0, if small then 6 else 8), UDim.new(0, if small then 6 else 8)
	pp.Parent = pill
	local eloText = Blocky.text(pill, { text = "", px = if small then 11 else 12, size = UDim2.fromScale(0, 1), auto = Enum.AutomaticSize.X })
	pill.Parent = head
	local bar = Instance.new("Frame")
	bar.Name = "Barre"
	bar.BorderSizePixel = 0
	bar.BackgroundColor3 = Color3.new(0, 0, 0)
	bar.BackgroundTransparency = 0.6
	bar.Size = UDim2.new(1, 0, 0, 8)
	bar.LayoutOrder = 3
	Blocky.corner(bar, 6)
	bar.Parent = col
	local fill = Instance.new("Frame")
	fill.BorderSizePixel = 0
	fill.BackgroundColor3 = Color3.new(1, 1, 1)
	fill.Size = UDim2.fromScale(0, 1)
	Blocky.corner(fill, 6)
	local fg = Instance.new("UIGradient")
	fg.Parent = fill
	fill.Parent = bar
	local info = Blocky.text(col, { text = "", px = 11, color = Blocky.C.muted, xa = Enum.TextXAlignment.Left, size = UDim2.new(1, 0, 0, 13), order = 4 })
	local season = if small then nil else Blocky.text(col, { text = "", px = 11, color = Blocky.C.muted, xa = Enum.TextXAlignment.Left, size = UDim2.new(1, 0, 0, 15), order = 5 })
	if season then
		season.TextTransparency = 0.3
		season.TextYAlignment = Enum.TextYAlignment.Bottom
	end
	f.Parent = parent

	local function set(r: any)
		r = r or Ranked.blank()
		local t = Ranked.tierOf(r)
		local tc, tg = Color3.fromHex(t.color), Color3.fromHex(t.glow)
		grad.Color = ColorSequence.new(tg, Blocky.C.deep)
		grad.Transparency = NumberSequence.new(0.45, 0.45)
		edge.Color = tc
		icoText.Text = ICO[t.id] or "◇"
		Blocky.setColor(icoText, tc)
		local label = Ranked.rankLabel(r)
		name.Text = label
		Blocky.face(name).Text = label
		Blocky.setColor(name, tc)
		eloText.Text = string.format("%d ELO", r.elo)
		pillEdge.Color = tc
		pillEdge.Transparency = 0
		local pr = Ranked.tierProgress(r)
		fill.Size = UDim2.fromScale(pr.k, 1)
		fg.Color = ColorSequence.new(tg, tc)
		if t.id == 4 then
			info.Text = Lang.t("rk_max", r.peak or r.elo)
		else
			local nxt = RankedData.TIERS[t.id + 2]
			info.Text = Lang.t("rk_left", pr.left, if nxt then nxt.name else "")
		end
		if season then
			local sn = Ranked.seasonNow()
			season.Text = Lang.t("rk_season", sn.n, sn.daysLeft)
		end
	end
	return { frame = f, set = set }
end

return RankCard

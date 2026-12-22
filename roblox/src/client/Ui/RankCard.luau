--!strict
-- Carte de rang classé (.rk du web) : emblème, rang et division, cote ELO, barre vers le rang suivant,
-- saison. Couleurs du rang (TIERS). Utilisée au salon (classé) et dans le profil.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Ranked = require(ReplicatedStorage.Shared.Logic.Ranked) :: any
local RankedData = require(ReplicatedStorage.Shared.Data.Ranked) :: any
local Blocky = require(script.Parent.Blocky)

local RankCard = {}
local ICO = { [0] = "◇", [1] = "⛉", [2] = "⛊", [3] = "◆", [4] = "✦" }

export type Card = { frame: Frame, set: (any) -> () }

function RankCard.new(parent: Instance, small: boolean?, order: number?): Card
	local h = if small then 58 else 82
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
	Blocky.text(col, { text = "Ton rang", px = 11, color = Blocky.C.muted, xa = Enum.TextXAlignment.Left, size = UDim2.new(1, 0, 0, 13), order = 1 })
	local name = Blocky.text(col, { text = "", px = if small then 17 else 21, kind = "display", stroke = 3, shadow = 2, xa = Enum.TextXAlignment.Left, rich = true, size = UDim2.new(1, 0, 0, if small then 20 else 25), order = 2 })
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
		local rich = string.format('%s <font size="%d" color="#ffffff">%d ELO</font>', label, Blocky.ts(if small then 12 else 14), r.elo)
		name.Text = (string.gsub(rich, "<[^>]+>", ""))
		Blocky.face(name).Text = rich
		Blocky.setColor(name, tc)
		local pr = Ranked.tierProgress(r)
		fill.Size = UDim2.fromScale(pr.k, 1)
		fg.Color = ColorSequence.new(tg, tc)
		if t.id == 4 then
			info.Text = string.format("Rang maximum · record %d", r.peak or r.elo)
		else
			local nxt = RankedData.TIERS[t.id + 2]
			info.Text = string.format("encore %d ELO avant %s", pr.left, if nxt then nxt.name else "")
		end
	end
	return { frame = f, set = set }
end

return RankCard

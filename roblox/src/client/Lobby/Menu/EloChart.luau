--!nonstrict
-- Courbe ELO du profil (.elo-graph de eloSection, src/ui.js) et dernières parties classées (.elo-hist) :
-- 15 dernières cotes reliées en cyan, lignes pointillées aux seuils des rangs, points blancs.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RankedData = require(ReplicatedStorage.Shared.Data.Ranked) :: any
local Lang = require(ReplicatedStorage.Shared.Lang)
local Blocky = require(script.Parent.Parent.Parent.Ui.Blocky)

local C = Blocky.C
local EloChart = {}

local VW, VH, H = 300, 70, 90
local LINE = Color3.fromHex("#7af0ff")

-- trait entre deux points (cadre tourné)
local function segment(parent: Instance, a: Vector2, b: Vector2, th: number, color: Color3, alpha: number?)
	local d = b - a
	local f = Instance.new("Frame")
	f.BorderSizePixel = 0
	f.BackgroundColor3 = color
	f.BackgroundTransparency = alpha or 0
	f.AnchorPoint = Vector2.new(0.5, 0.5)
	f.Position = UDim2.fromOffset((a.X + b.X) / 2, (a.Y + b.Y) / 2)
	f.Size = UDim2.fromOffset(d.Magnitude + 1, th)
	f.Rotation = math.deg(math.atan2(d.Y, d.X))
	f.Parent = parent
end

-- courbe des cotes, de la plus ancienne à la plus récente (hist : historique du profil, récent d'abord)
function EloChart.chart(history: { any }, width: number): Frame
	local hist = {}
	for i = math.min(15, #history), 1, -1 do
		table.insert(hist, history[i])
	end
	local vals = { hist[1].elo - hist[1].d }
	for _, h in hist do
		table.insert(vals, h.elo)
	end
	local lo, hi = math.huge, -math.huge
	for _, v in vals do
		lo, hi = math.min(lo, v), math.max(hi, v)
	end
	lo, hi = lo - 10, hi + 10
	local f = Instance.new("Frame")
	f.Name = "CourbeElo"
	f.BackgroundColor3 = Color3.new(0, 0, 0)
	f.BackgroundTransparency = 0.78
	f.Size = UDim2.new(1, 0, 0, H)
	f.ClipsDescendants = true
	Blocky.corner(f, 12)
	Blocky.border(f, 2, Color3.new(1, 1, 1), 0.08)
	-- repère du web : viewBox -4 -4 308 78, étiré sur tout le cadre
	local sx, sy = width / (VW + 8), H / (VH + 8)
	local function at(i: number, v: number): Vector2
		return Vector2.new(((i - 1) / (#vals - 1) * VW + 4) * sx, (VH - (v - lo) / (hi - lo) * VH + 4) * sy)
	end
	for _, t in RankedData.TIERS do
		if t.elo > lo and t.elo < hi then
			local y = (VH - (t.elo - lo) / (hi - lo) * VH + 4) * sy
			local col = Color3.fromHex(t.color)
			local x = 0
			while x < width do
				segment(f, Vector2.new(x, y), Vector2.new(math.min(width, x + 4 * sx), y), 1, col, 0.3)
				x += 8 * sx
			end
			Blocky.text(f, { text = t.name, px = 9, color = col, xa = Enum.TextXAlignment.Left, pos = UDim2.fromOffset(8 * sx, y - 14), size = UDim2.fromOffset(120, 12) })
		end
	end
	for i = 1, #vals - 1 do
		segment(f, at(i, vals[i]), at(i + 1, vals[i + 1]), 2.5, LINE)
	end
	for i, v in vals do
		local p = at(i, v)
		local dot = Instance.new("Frame")
		dot.BorderSizePixel = 0
		dot.BackgroundColor3 = Color3.new(1, 1, 1)
		dot.AnchorPoint = Vector2.new(0.5, 0.5)
		dot.Position = UDim2.fromOffset(p.X, p.Y)
		dot.Size = UDim2.fromOffset(5, 5)
		Blocky.corner(dot, 3)
		dot.Parent = f
	end
	return f
end

local function fmtTime(sec: number): string
	return string.format("%d:%02d", sec // 60, sec % 60)
end

-- cinq dernières parties classées : place, éliminations et durée, adversaires, gain
function EloChart.rows(history: { any }): Frame
	local f = Instance.new("Frame")
	f.Name = "HistoriqueElo"
	f.BackgroundTransparency = 1
	f.Size = UDim2.new(1, 0, 0, 0)
	f.AutomaticSize = Enum.AutomaticSize.Y
	Blocky.list(f, 4)
	for i = 1, math.min(5, #history) do
		local h = history[i]
		local row = Instance.new("Frame")
		row.Name = "Partie"
		row.BackgroundColor3 = Color3.new(0, 0, 0)
		row.BackgroundTransparency = 0.8
		row.Size = UDim2.new(1, 0, 0, 26)
		row.LayoutOrder = i
		Blocky.corner(row, 10)
		local inner = Blocky.box(row, UDim2.new(1, -20, 1, 0), 0, "Colonnes")
		inner.Position = UDim2.fromOffset(10, 0)
		local place = string.format('#%d<font size="%d" color="#b9b0d8">/%d</font>', h.place, Blocky.ts(11), h.total)
		Blocky.text(inner, { text = place, rich = true, px = 13, kind = "display", xa = Enum.TextXAlignment.Left, size = UDim2.new(0, 70, 1, 0) })
		local info = Lang.t("pf_kills", h.kills) .. (if h.sec then " · " .. fmtTime(h.sec) else "")
		Blocky.text(inner, { text = info, px = 13, xa = Enum.TextXAlignment.Left, pos = UDim2.fromOffset(76, 0), size = UDim2.new(0.5, -104, 1, 0) })
		local who = if h.top and h.top ~= "" then h.top else Lang.t("pf_elo_adv", tostring(h.avg or "?"))
		Blocky.text(inner, { text = who, px = 13, color = C.muted, xa = Enum.TextXAlignment.Left, pos = UDim2.new(0.5, -22, 0, 0), size = UDim2.new(0.5, -44, 1, 0) })
		local up = h.d >= 0
		Blocky.text(inner, { text = (if up then "+" else "") .. tostring(h.d), px = 13, kind = "display", color = if up then Color3.fromHex("#5dff9a") else Color3.fromHex("#ff6b81"), xa = Enum.TextXAlignment.Right, anchor = Vector2.new(1, 0), pos = UDim2.fromScale(1, 0), size = UDim2.new(0, 60, 1, 0) })
		row.Parent = f
	end
	return f
end

return EloChart

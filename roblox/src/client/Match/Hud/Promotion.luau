--!nonstrict
-- Cérémonie de promotion (classé), comme showPromotion du web : rayons qui tournent, emblème du rang
-- forgé (six éclats qui arrivent du dehors et se soudent), gerbe d'étincelles, « PROMOTION », nom du rang
-- à sa couleur, saison ; puis le skin exclusif du rang, à équiper tout de suite (ou Continuer).
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local TweenService = game:GetService("TweenService")
local RunService = game:GetService("RunService")
local Lang = require(ReplicatedStorage.Shared.Lang)
local RankedData = require(ReplicatedStorage.Shared.Data.Ranked) :: any
local Ranked = require(ReplicatedStorage.Shared.Logic.Ranked)
local SkinsData = require(ReplicatedStorage.Shared.Data.Skins) :: any
local Style = require(script.Parent.Parent.Parent.Ui.Style)
local Sfx = require(script.Parent.Parent.Parent.Sfx)
local Net = require(script.Parent.Parent.Net)

local Promotion = {}
local ICO = { [0] = "◇", "⛉", "⛊", "◆", "✦" }
local host: ScreenGui

local function tween(o: Instance, t: number, props, style: Enum.EasingStyle?, delay: number?)
	local tw = TweenService:Create(o, TweenInfo.new(t, style or Enum.EasingStyle.Quad, Enum.EasingDirection.Out, 0, false, delay or 0), props)
	tw:Play()
	return tw
end

function Promotion.build(gui: ScreenGui)
	host = gui
end

function Promotion.show(tierId: number)
	local T = RankedData.TIERS[tierId + 1]
	if not host or not T or tierId <= 0 then
		return
	end
	local tc, tg = Color3.fromHex(T.color), Color3.fromHex(T.glow)
	local skins = {}
	for _, sk in SkinsData.SKINS do
		if sk.rank == tierId then
			table.insert(skins, sk)
		end
	end
	local root = Instance.new("Frame")
	root.Name = "Promotion"
	root.Size = UDim2.fromScale(1, 1)
	root.BackgroundColor3 = Color3.fromRGB(10, 5, 26)
	root.BackgroundTransparency = 1
	root.ZIndex = 60
	root.Parent = host
	tween(root, 0.4, { BackgroundTransparency = 0.25 })
	-- rayons qui tournent derrière l'emblème
	local rays = Instance.new("Frame")
	rays.AnchorPoint = Vector2.new(0.5, 0.5)
	rays.Position = UDim2.fromScale(0.5, 0.36)
	rays.Size = UDim2.fromOffset(900, 900)
	rays.BackgroundTransparency = 1
	rays.ZIndex = 60
	rays.Parent = root
	for i = 0, 11 do
		local r = Instance.new("Frame")
		r.AnchorPoint = Vector2.new(0.5, 0.5)
		r.Position = UDim2.fromScale(0.5, 0.5)
		r.Size = UDim2.fromOffset(34, 900)
		r.Rotation = i * 15
		r.BackgroundColor3 = tc
		r.BackgroundTransparency = 1
		r.BorderSizePixel = 0
		r.ZIndex = 60
		r.Parent = rays
		local g = Instance.new("UIGradient")
		g.Rotation = 90
		g.Transparency = NumberSequence.new({ NumberSequenceKeypoint.new(0, 1), NumberSequenceKeypoint.new(0.5, 0.55), NumberSequenceKeypoint.new(1, 1) })
		g.Parent = r
		tween(r, 0.8, { BackgroundTransparency = 0 }, nil, 0.9)
	end
	local spin = RunService.Heartbeat:Connect(function(dt)
		rays.Rotation += dt * 12
	end)
	-- emblème : six éclats (losanges) qui se soudent autour du symbole
	local emb = Instance.new("Frame")
	emb.AnchorPoint = Vector2.new(0.5, 0.5)
	emb.Position = UDim2.fromScale(0.5, 0.36)
	emb.Size = UDim2.fromOffset(200, 200)
	emb.BackgroundTransparency = 1
	emb.ZIndex = 61
	emb.Parent = root
	for k = 0, 5 do
		local a = (k + 0.5) / 6 * math.pi * 2 - math.pi / 2
		local sh = Instance.new("Frame")
		sh.AnchorPoint = Vector2.new(0.5, 0.5)
		sh.Size = UDim2.fromOffset(74, 74)
		sh.Rotation = math.deg(a) + 45
		sh.BackgroundColor3 = tc
		sh.ZIndex = 61
		sh.Position = UDim2.new(0.5, math.cos(a) * 320, 0.5, math.sin(a) * 320)
		sh.BackgroundTransparency = 1
		sh.Parent = emb
		Style.corner(sh, 8)
		Style.stroke(sh, Style.C.ink, 3)
		local g = Instance.new("UIGradient")
		g.Color = ColorSequence.new({ ColorSequenceKeypoint.new(0, Color3.new(1, 1, 1)), ColorSequenceKeypoint.new(0.4, tc), ColorSequenceKeypoint.new(1, tg) })
		g.Rotation = 90
		g.Parent = sh
		local d = 0.15 + k * 0.12
		tween(sh, 0.55, { Position = UDim2.new(0.5, math.cos(a) * 44, 0.5, math.sin(a) * 44), BackgroundTransparency = 0 }, Enum.EasingStyle.Back, d)
	end
	local ico = Style.text(emb, ICO[tierId] or "✦", 64, Color3.new(1, 1, 1))
	ico.AnchorPoint = Vector2.new(0.5, 0.5)
	ico.Position = UDim2.fromScale(0.5, 0.5)
	ico.Size = UDim2.fromOffset(120, 80)
	ico.ZIndex = 63
	ico.TextTransparency = 1
	tween(ico, 0.3, { TextTransparency = 0 }, nil, 1.15)
	-- gerbe d'étincelles quand l'emblème est forgé
	task.delay(1.2, function()
		local flash = Instance.new("Frame")
		flash.AnchorPoint = Vector2.new(0.5, 0.5)
		flash.Position = UDim2.fromScale(0.5, 0.5)
		flash.Size = UDim2.fromOffset(60, 60)
		flash.BackgroundColor3 = Color3.new(1, 1, 1)
		flash.ZIndex = 62
		flash.Parent = emb
		Style.corner(flash, 30)
		tween(flash, 0.5, { Size = UDim2.fromOffset(320, 320), BackgroundTransparency = 1 })
		for i = 0, 17 do
			local a = math.rad(i * 20)
			local dist = 110 + (i * 37) % 70
			local s = Instance.new("Frame")
			s.AnchorPoint = Vector2.new(0.5, 0.5)
			s.Position = UDim2.fromScale(0.5, 0.5)
			s.Size = UDim2.fromOffset(8, 8)
			s.Rotation = 45
			s.BackgroundColor3 = if i % 2 == 0 then tc else Color3.new(1, 1, 1)
			s.ZIndex = 62
			s.Parent = emb
			tween(s, 0.7, { Position = UDim2.new(0.5, math.cos(a) * dist, 0.5, math.sin(a) * dist), BackgroundTransparency = 1, Size = UDim2.fromOffset(3, 3) })
		end
		tween(emb, 0.12, { Size = UDim2.fromOffset(230, 230) }).Completed:Connect(function()
			tween(emb, 0.3, { Size = UDim2.fromOffset(200, 200) }, Enum.EasingStyle.Back)
		end)
	end)
	-- textes
	local function line(text: string, size: number, color: Color3, y: number, delay: number): TextLabel
		local l = Style.text(root, text, size, color)
		l.AnchorPoint = Vector2.new(0.5, 0.5)
		l.Position = UDim2.fromScale(0.5, y + 0.03)
		l.Size = UDim2.new(1, 0, 0, size + 8)
		l.ZIndex = 63
		l.TextTransparency = 1
		l.TextStrokeTransparency = 1
		tween(l, 0.4, { TextTransparency = 0, TextStrokeTransparency = 0.35, Position = UDim2.fromScale(0.5, y) }, Enum.EasingStyle.Back, delay)
		return l
	end
	line(Lang.t("pr_kick"), 22, Style.C.gold, 0.56, 1.3)
	line(Lang.has("tier_" .. tierId) and Lang.t("tier_" .. tierId) or T.name, 54, tc, 0.63, 1.45)
	line(Lang.t("pr_sub", Ranked.seasonNow().n), 16, Style.C.muted, 0.7, 1.6)
	-- skin exclusif et boutons
	local names = {}
	for _, sk in skins do
		table.insert(names, sk.name)
	end
	if #names > 0 then
		line(Lang.t(if #names > 1 then "pr_skins" else "pr_skin", table.concat(names, " + ")), 18, Color3.new(1, 1, 1), 0.76, 1.8)
	end
	local row = Instance.new("Frame")
	row.AnchorPoint = Vector2.new(0.5, 0)
	row.Position = UDim2.fromScale(0.5, 0.81)
	row.Size = UDim2.fromOffset(420, 54)
	row.BackgroundTransparency = 1
	row.ZIndex = 63
	row.Visible = false
	row.Parent = root
	local layout = Instance.new("UIListLayout")
	layout.FillDirection = Enum.FillDirection.Horizontal
	layout.HorizontalAlignment = Enum.HorizontalAlignment.Center
	layout.Padding = UDim.new(0, 14)
	layout.Parent = row
	local function close()
		spin:Disconnect()
		tween(root, 0.35, { BackgroundTransparency = 1 })
		for _, d in root:GetDescendants() do
			if d:IsA("GuiObject") then
				d.Visible = false
			end
		end
		task.delay(0.4, function()
			root:Destroy()
		end)
	end
	if skins[1] then
		local eq = Style.button(row, Lang.t("pr_equip"), "primary", UDim2.fromOffset(190, 50), 22)
		eq.ZIndex = 64
		eq.Modal = true
		eq.Activated:Connect(function()
			Sfx.play("ui")
			Net.event("PromoEquip"):FireServer(skins[1].id)
			close()
		end)
	end
	local ok = Style.button(row, Lang.t("pr_ok"), "base", UDim2.fromOffset(170, 50), 22)
	ok.ZIndex = 64
	ok.Modal = true
	ok.Activated:Connect(function()
		Sfx.play("uiback")
		close()
	end)
	task.delay(2, function()
		if row.Parent then
			row.Visible = true
		end
	end)
	Sfx.play("forge")
	task.delay(1.25, function()
		Sfx.play("fusion")
	end)
end

return Promotion

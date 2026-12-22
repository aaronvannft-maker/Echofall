--!strict
-- Menu principal (écran « main » du web, src/ui.js) : logo ECHOFALL, carte de niveau, nom, couleur du
-- joueur ; créer ou rejoindre un salon ; casier, boutique, profil et défis, paramètres, aide, arsenal,
-- compte, caisses. Mesures relevées sur le web, téléphone couché (compact) et ordinateur (normal).
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local UserInputService = game:GetService("UserInputService")
local TextService = game:GetService("TextService")
local Lang = require(ReplicatedStorage.Shared.Lang)
local Config = require(ReplicatedStorage.Shared.Data.Config) :: any
local SettingsLogic = require(ReplicatedStorage.Shared.Logic.Settings) :: any
local Settings = require(script.Parent.Parent.Parent.Settings) :: any
local Locker = require(script.Parent.Parent.Locker) :: any
local Blocky = require(script.Parent.Parent.Parent.Ui.Blocky)
local Button = require(script.Parent.Parent.Parent.Ui.BlockyButton)
local Form = require(script.Parent.Parent.Parent.Ui.BlockyForm)

type Ctx = any
local C = Blocky.C
local Main = {}

-- mesures (px CSS) : téléphone couché 844×390 et ordinateur 1280×720
local METRICS = {
	compact = {
		pad = 10, logoTop = 6, logoPx = 34, logoStroke = 3, logoShadow = 3, logoH = 44, tagPx = 9, tagY = 42, tagTrack = 2,
		gridTop = 59, w1 = 310, w2 = 402, gap = 8, radius = 16, padY = 8, padX = 10,
		card = { h = 62, padX = 8, lv = { 40, 36 }, lvPx = 11, titlePx = 11, smallPx = 11, ys = { 8, 24, 40 }, hs = { 12, 12, 14 } },
		labelPx = 10, labelH = 12, inputH = 35, inputPx = 16, inputPadX = 9, swSize = 22, swGap = 4,
		ys = { label1 = 70, input = 82, label2 = 127, sw = 139 },
		big = { 47, 53 }, bigGap = 6, bigTitle = 16, bigSub = 10, bigPad = { 7, 12 }, bigR = 13,
		row = { px = 10, padY = 6, gap = 5, r = 11, cols = 4 },
		footPx = 10, footY = 277,
	},
	normal = {
		pad = 20, logoTop = 34, logoPx = 128, logoStroke = 6, logoShadow = 7, logoH = 155, tagPx = 15, tagY = 134, tagTrack = 3,
		gridTop = nil, w1 = 300, w2 = 420, gap = 18, radius = 22, padY = 20, padX = 20,
		card = { h = 80, padX = 12, lv = { 50, 46 }, lvPx = 24, titlePx = 17, smallPx = 11, ys = { 13, 37, 53 }, hs = { 20, 12, 14 } },
		labelPx = 12, labelH = 15, inputH = 52, inputPx = 18, inputPadX = 14, swSize = 36, swGap = 8,
		ys = { label1 = 92, input = 115, label2 = 185, sw = 208 },
		big = { 71, 77 }, bigGap = 10, bigTitle = 23, bigSub = 13, bigPad = { 13, 18 }, bigR = 15,
		row = { px = 11.5, padY = 9, gap = 8, r = 15, cols = 4 },
		footPx = 12, footY = nil,
	},
}

local function inputName(): string
	if UserInputService.TouchEnabled and not UserInputService.KeyboardEnabled then
		return Lang.t("lb_input_touch")
	elseif UserInputService.GamepadEnabled and not UserInputService.KeyboardEnabled then
		return Lang.t("lb_input_pad")
	end
	return Lang.t("lb_input_kb")
end

-- hauteur d'un texte replié dans une largeur donnée (lignes du texte de bouton)
local function textHeight(s: string, px: number, width: number): number
	local ok, v = pcall(TextService.GetTextSize, TextService, s, Blocky.ts(px), Enum.Font.FredokaOne, Vector2.new(width, 1000))
	return if ok then (v :: Vector2).Y else Blocky.ts(px)
end

-- carte de niveau (.lvl-card) : badge doré, titre, barre d'XP, XP et défis ; ouvre le profil
local function levelCard(parent: Instance, M: any, y: number, width: number, onClick: () -> ())
	local K = M.card
	local holder = Blocky.box(parent, UDim2.fromOffset(width, K.h), 0, "Niveau")
	holder.Position = UDim2.fromOffset(0, y)
	local slab = Instance.new("Frame")
	slab.Name = "Tranche"
	slab.BorderSizePixel = 0
	slab.BackgroundColor3 = C.slab
	slab.BackgroundTransparency = 0.45
	slab.Size = UDim2.fromScale(1, 1)
	slab.Position = UDim2.fromOffset(0, 5)
	Blocky.corner(slab, 18)
	slab.Parent = holder
	local face = Instance.new("TextButton")
	face.Name = "Face"
	face.Text = ""
	face.AutoButtonColor = false
	face.BorderSizePixel = 0
	face.BackgroundColor3 = Color3.new(1, 1, 1)
	face.Size = UDim2.fromScale(1, 1)
	Blocky.corner(face, 18)
	Blocky.vgrad(face, { { 0, Color3.fromHex("#ff92ea"), 0.35 }, { 1, Color3.fromHex("#6fdcff"), 0.22 } })
	local edge = Blocky.border(face, 3, Color3.new(1, 1, 1), 0.35)
	Blocky.inset(face, 3, 18)
	face.Parent = holder
	face.MouseEnter:Connect(function()
		edge.Transparency = 0.6
	end)
	face.MouseLeave:Connect(function()
		edge.Transparency = 0.65
	end)
	face.Activated:Connect(function()
		onClick()
	end)

	-- badge du niveau (.lv)
	local lvH = Instance.new("Frame")
	lvH.Name = "Badge"
	lvH.BackgroundTransparency = 1
	lvH.AnchorPoint = Vector2.new(0, 0.5)
	lvH.Position = UDim2.new(0, 3 + K.padX, 0.5, -2)
	lvH.Size = UDim2.fromOffset(K.lv[1], K.lv[2])
	lvH.ZIndex = 2
	lvH.Parent = face
	local lvSlab = Instance.new("Frame")
	lvSlab.BorderSizePixel = 0
	lvSlab.BackgroundColor3 = Color3.fromHex("#9a4f00")
	lvSlab.Size = UDim2.fromScale(1, 1)
	lvSlab.Position = UDim2.fromOffset(0, 4)
	Blocky.corner(lvSlab, 14)
	lvSlab.Parent = lvH
	local lv = Instance.new("Frame")
	lv.BorderSizePixel = 0
	lv.BackgroundColor3 = Color3.new(1, 1, 1)
	lv.Size = UDim2.fromScale(1, 1)
	Blocky.corner(lv, 14)
	Blocky.vgrad(lv, { { 0, Color3.fromHex("#ffe56b"), 1 }, { 1, Color3.fromHex("#ffad14"), 1 } })
	Blocky.border(lv, 3, Color3.new(1, 1, 1), 1)
	Blocky.inset(lv, 3, 14)
	lv.Parent = lvH
	local lvText = Blocky.text(lv, { text = "1", px = K.lvPx, kind = "display", color = Color3.fromHex("#3b1c00"), shadow = 2, shadowColor = Color3.new(1, 1, 1), shadowAlpha = 0.5, size = UDim2.fromScale(1, 1), z = 2 })

	-- titre, barre d'XP, détail
	local x0 = 3 + K.padX + K.lv[1] + 12
	local lt = Blocky.box(face, UDim2.new(1, -x0 - 3 - K.padX, 1, 0), 0, "Texte")
	lt.Position = UDim2.fromOffset(x0, 0)
	lt.ZIndex = 2
	local title = Blocky.text(lt, { text = "", px = K.titlePx, kind = "display", shadow = 2, xa = Enum.TextXAlignment.Left, pos = UDim2.fromOffset(0, K.ys[1] - 3), size = UDim2.new(1, 0, 0, K.hs[1]), z = 2 })
	local bar = Instance.new("Frame")
	bar.Name = "Barre"
	bar.BorderSizePixel = 0
	bar.BackgroundColor3 = C.deep
	bar.BackgroundTransparency = 0.3
	bar.Position = UDim2.fromOffset(0, K.ys[2] - 3)
	bar.Size = UDim2.new(1, 0, 0, K.hs[2])
	bar.ZIndex = 2
	Blocky.corner(bar, 8)
	Blocky.border(bar, 2, C.slab, 0.8)
	bar.Parent = lt
	local fill = Instance.new("Frame")
	fill.Name = "XP"
	fill.BorderSizePixel = 0
	fill.BackgroundColor3 = Color3.new(1, 1, 1)
	fill.Position = UDim2.fromOffset(2, 2)
	fill.Size = UDim2.new(0, 0, 1, -4)
	fill.ZIndex = 3
	Blocky.corner(fill, 6)
	local g = Blocky.vgrad(fill, { { 0, Color3.fromHex("#9ff8ff"), 1 }, { 0.449, Color3.fromHex("#9ff8ff"), 1 }, { 0.45, Color3.fromHex("#22c3e6"), 1 }, { 1, Color3.fromHex("#22c3e6"), 1 } })
	local _ = g
	fill.Parent = bar
	local small = Blocky.text(lt, { text = "", px = K.smallPx, alpha = 0.85, xa = Enum.TextXAlignment.Left, pos = UDim2.fromOffset(0, K.ys[3] - 3), size = UDim2.new(1, 0, 0, K.hs[3]), z = 2 })

	return function(prof: any)
		if not prof then
			return
		end
		local i = prof:info()
		local ch = prof:challenges()
		local done = 0
		for _, c in ch do
			if c.done then
				done += 1
			end
		end
		lvText.Text = tostring(i.level)
		Blocky.face(title).Text = prof:titleName()
		title.Text = prof:titleName()
		local frac = if i.need > 0 then math.clamp(i.into / i.need, 0, 1) else 1
		fill.Size = UDim2.new(frac, -4 * frac, 1, -4)
		fill.Visible = frac > 0
		small.Text = Lang.t("lb_xp", tostring(i.into), tostring(i.need), done, #ch)
	end
end

function Main.build(ctx: Ctx, root: Frame): any
	local M = if ctx.compact then METRICS.compact else METRICS.normal
	local vs = workspace.CurrentCamera.ViewportSize
	local frame = Instance.new("Frame")
	frame.Name = "Principal"
	frame.BackgroundTransparency = 1
	frame.Size = UDim2.fromScale(1, 1)
	frame.Parent = root

	-- voile du web : radial-gradient(at 50% 40%, violet .05, encre .55)
	local veil = Instance.new("Frame")
	veil.Name = "Voile"
	veil.BorderSizePixel = 0
	veil.BackgroundColor3 = C.ink
	veil.Size = UDim2.fromScale(1, 1)
	veil.ZIndex = 0
	local vg = Instance.new("UIGradient")
	vg.Transparency = NumberSequence.new({ NumberSequenceKeypoint.new(0, 0.95), NumberSequenceKeypoint.new(1, 0.45) })
	pcall(function()
		(vg :: any).Type = Enum.GradientType.Elliptical
	end)
	vg.Offset = Vector2.new(0, -0.1)
	vg.Parent = veil
	veil.Parent = frame

	-- ---------- logo ----------
	local logo = Blocky.box(frame, UDim2.new(1, 0, 0, M.logoH + M.tagPx * 2), 1, "Logo")
	logo.Position = UDim2.fromOffset(0, M.logoTop)
	local h1 = Blocky.text(logo, {
		text = 'ECHO<font color="#ffcf3d">FALL</font>',
		rich = true,
		px = M.logoPx,
		kind = "display",
		stroke = M.logoStroke,
		shadow = M.logoShadow,
		size = UDim2.new(1, 0, 0, M.logoH),
	})
	h1.Rotation = -2.6
	Blocky.text(logo, {
		text = Blocky.track(Blocky.upper(Lang.t("lb_tagline")), M.tagTrack),
		px = M.tagPx,
		shadow = 2,
		pos = UDim2.fromOffset(0, M.tagY),
		size = UDim2.new(1, 0, 0, math.ceil(M.tagPx * 1.25)),
	})

	-- ---------- grille : profil et actions ----------
	local P = Settings.get("pcolor")
	local colors: { Color3 } = {}
	local pIdx = 1
	for i, hx in SettingsLogic.CHOICE.pcolor do
		table.insert(colors, Color3.fromHex(hx))
		if hx == P then
			pIdx = i
		end
	end
	local swPerRow = if ctx.compact then math.floor((M.w1 - 2 * M.padX - 6 + M.swGap) / (M.swSize + M.swGap)) else 6
	local swRows = math.ceil(#colors / swPerRow)
	local swGap = if ctx.compact then M.swGap else math.floor((M.w1 - 2 * M.padX - 6 - 6 * M.swSize) / 5)
	local profH = M.ys.sw + swRows * M.swSize + (swRows - 1) * (if ctx.compact then M.swGap else 7)

	-- boutons de la rangée : hauteur des lignes selon le texte replié
	local R = M.row
	local innerW = math.floor((M.w2 - 2 * M.padX - 6 - (R.cols - 1) * R.gap) / R.cols)
	local rowItems = {
		{ "lb_locker", "hl", "locker" },
		{ "lb_shop", "gold", "shop" },
		{ "lb_profile", "blue", "profile" },
		{ "lb_settings", "base", "settings" },
		{ "lb_howto", "base", "howto" },
		{ "lb_arsenal", "base", "arsenal" },
		{ "lb_account", "base", "account" },
		{ "lb_cases", "base", "cases" },
	}
	local rowH: { number } = {}
	for i, it in rowItems do
		local r = (i - 1) // R.cols + 1
		local h = textHeight(Blocky.upper(Lang.t(it[1])), R.px, innerW - 6 - 6) + 2 * R.padY + 6
		rowH[r] = math.max(rowH[r] or 0, h)
	end
	local rowsH = 0
	for i, h in rowH do
		rowsH += h + (if i > 1 then R.gap else 0)
	end
	local actH = M.big[1] + M.bigGap + M.big[2] + M.bigGap + rowsH
	local panelH = math.max(profH, actH) + 2 * M.padY + 6

	local gridW = M.w1 + M.gap + M.w2
	local footY = M.footY or (vs.Y - 39)
	local logoBottom = M.logoTop + M.tagY + math.ceil(M.tagPx * 1.25)
	local gridTop = M.gridTop or math.floor(logoBottom + (footY - logoBottom - panelH) / 2)
	local grid = Blocky.box(frame, UDim2.fromOffset(gridW, panelH), 2, "Grille")
	grid.AnchorPoint = Vector2.new(0.5, 0)
	grid.Position = UDim2.new(0.5, 0, 0, gridTop)

	-- panneau du profil
	local prof, _ = Blocky.panel(grid, { size = UDim2.fromOffset(M.w1, panelH), radius = M.radius, pad = { M.padY, M.padX, M.padY, M.padX }, name = "Profil" })
	local refreshCard = levelCard(prof, M, 0, M.w1 - 2 * M.padX - 6, function()
		ctx.open("profile")
	end)
	local l1 = Blocky.label(prof, Lang.t("lb_name"), M.labelPx)
	l1.Position = UDim2.fromOffset(0, M.ys.label1)
	-- le nom est celui du compte Roblox (affiché, pas modifiable)
	local nameBox = Instance.new("Frame")
	nameBox.Name = "Nom"
	nameBox.Position = UDim2.fromOffset(0, M.ys.input)
	nameBox.Size = UDim2.new(1, 0, 0, M.inputH)
	Form.well(nameBox, 0.55, 14)
	Blocky.border(nameBox, 3, Color3.new(1, 1, 1), 0.25)
	local nm = Blocky.text(nameBox, { text = Players.LocalPlayer.DisplayName, px = M.inputPx, xa = Enum.TextXAlignment.Left, size = UDim2.new(1, -2 * (M.inputPadX + 3), 1, 0), pos = UDim2.fromOffset(M.inputPadX + 3, 0) })
	nm.TextTruncate = Enum.TextTruncate.AtEnd
	nameBox.Parent = prof
	local l2 = Blocky.label(prof, Lang.t("lb_color"), M.labelPx)
	l2.Position = UDim2.fromOffset(0, M.ys.label2)
	local sw = Form.swatches(prof, colors, pIdx, M.swSize, swGap, function(i: number)
		Settings.set("pcolor", SettingsLogic.CHOICE.pcolor[i])
	end)
	sw.frame.Position = UDim2.fromOffset(0, M.ys.sw)

	-- panneau des actions
	local act, actHolder = Blocky.panel(grid, { size = UDim2.fromOffset(M.w2, panelH), radius = M.radius, pad = { M.padY, M.padX, M.padY, M.padX }, name = "Actions" })
	actHolder.Position = UDim2.fromOffset(M.w1 + M.gap, 0)
	local bigM: Button.Metrics = { px = M.bigTitle, padX = M.bigPad[2], padY = M.bigPad[1], radius = M.bigR, border = 3, slab = 5 }
	Button.new(act, {
		variant = "primary",
		m = bigM,
		title = Lang.t("lb_host"),
		sub = Lang.t("lb_host_sub"),
		titlePx = M.bigTitle,
		subPx = M.bigSub,
		size = UDim2.new(1, 0, 0, M.big[1]),
		name = "Creer",
		onClick = function()
			ctx.go("salon")
		end,
	})
	local joinB = Button.new(act, {
		variant = "pink",
		m = bigM,
		title = Lang.t("lb_join"),
		sub = Lang.t("lb_join_sub"),
		titlePx = M.bigTitle,
		subPx = M.bigSub,
		size = UDim2.new(1, 0, 0, M.big[2]),
		name = "Rejoindre",
		onClick = function()
			ctx.go("join")
		end,
	})
	joinB.holder.Position = UDim2.fromOffset(0, M.big[1] + M.bigGap)
	local rowM: Button.Metrics = { px = R.px, padX = 3, padY = R.padY, radius = R.r, border = 3, slab = 5 }
	local badges = {}
	local y = M.big[1] + M.bigGap + M.big[2] + M.bigGap
	for i, it in rowItems do
		local r = (i - 1) // R.cols + 1
		local c = (i - 1) % R.cols
		local ry = y
		for k = 1, r - 1 do
			ry += rowH[k] + R.gap
		end
		local b = Button.new(act, {
			text = Lang.t(it[1]),
			variant = it[2],
			m = rowM,
			wrap = true,
			size = UDim2.fromOffset(innerW, rowH[r]),
			pos = UDim2.fromOffset(c * (innerW + R.gap), ry),
			name = it[3],
			onClick = function()
				ctx.open(it[3])
			end,
		})
		if it[3] == "shop" or it[3] == "cases" then
			table.insert(badges, b)
		end
	end

	-- pied de page : version et commandes
	local foot = Blocky.text(frame, {
		text = Lang.t("lb_foot", Config.VERSION, inputName()),
		px = M.footPx,
		shadow = 2,
		pos = UDim2.fromOffset(0, footY),
		size = UDim2.new(1, 0, 0, math.ceil(M.footPx * 1.25)),
	})
	foot.ZIndex = 1

	-- entrée : le logo et la grille surgissent (popIn du web)
	local function refreshProfile(p: any)
		refreshCard(p)
		local n = if p then #p.p.cases else 0
		for _, b in badges do
			b.badge(n)
		end
	end
	refreshProfile(Locker.profile())
	local conn = Locker.changed:Connect(refreshProfile)
	frame.Destroying:Connect(function()
		conn:Disconnect()
	end)
	local setConn = Settings.changed:Connect(function(k: string)
		if k == "pcolor" or k == "*" then
			for i, hx in SettingsLogic.CHOICE.pcolor do
				if hx == Settings.get("pcolor") then
					sw.set(i)
				end
			end
		end
	end)
	frame.Destroying:Connect(function()
		setConn:Disconnect()
	end)

	return {
		frame = frame,
		refresh = function(_s: any) end,
		shown = function()
			refreshProfile(Locker.profile())
		end,
	}
end

return Main

--!nonstrict
-- Ouverture de caisse, comme le web (src/caseReveal.js) : une bande d'objets défile puis ralentit sur
-- l'objet tiré ; plus il est rare, plus la révélation va loin.
-- Palier : 0 commun, 1 rare, 2 épique, 3 légendaire, 4 mythique, 5 couteau ★, 6 couteau ultra.
--  - pendant le ralenti (paliers 3+) : l'écran se teinte de la couleur de la rareté, le repère bat ;
--  - à l'arrêt : flash, ondes, rayons, étincelles, secousse, titre qui claque, l'objet en 3D qui tourne,
--    et « 1 chance sur X caisses » qui défile de 1 à X ; couteaux : noir total, fissures de lumière,
--    tourbillon aspiré puis expulsé ; ultra : titre arc-en-ciel.
-- Un clic passe à la fin.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local TweenService = game:GetService("TweenService")
local RunService = game:GetService("RunService")
local Cases = require(ReplicatedStorage.Shared.Logic.Cases)
local Cosmetics = require(ReplicatedStorage.Shared.Data.Cosmetics)
local Lang = require(ReplicatedStorage.Shared.Lang)
local Style = require(script.Parent.Parent.Parent.Ui.Style)
local Showcase = require(script.Parent.Parent.Parent.Ui.Showcase)
local Catalog = require(script.Parent.Catalog)
local Cinematic = require(script.Parent.Cinematic)
local Sfx = require(script.Parent.Parent.Parent.Sfx)

local Reveal = {}

local TIER = {
	[0] = { flash = 0.15, rings = 0, sparks = 0 },
	{ flash = 0.35, rings = 1, sparks = 18, title = "t_rare" },
	{ flash = 0.55, rings = 2, sparks = 30, shake = 6, rays = 1, title = "t_epic" },
	{ flash = 0.85, rings = 3, sparks = 44, shake = 10, rays = 2, title = "t_legend", tense = true },
	{ flash = 1, rings = 4, sparks = 56, shake = 14, rays = 2, title = "t_mythic", tense = true, black = 0.5 },
	{ flash = 1, rings = 5, sparks = 64, shake = 16, rays = 3, title = "t_knife", tense = true, black = 0.65, cracks = 1.4, vortex = 1.2 },
	{ flash = 1, rings = 7, sparks = 72, shake = 20, rays = 3, title = "t_ultra", tense = true, black = 0.7, cracks = 1.6, vortex = 1.4, rainbow = true },
	-- couteau « Légende » : la cinématique 3D a déjà tout dit, révélation maximale
	{ flash = 1, rings = 9, sparks = 90, shake = 24, rays = 4, title = "t_legend_knife", tense = true, black = 0.8, rainbow = true },
}
local CARD_W, CARD_GAP, N_CARDS, WIN_AT = 150, 10, 44, 38

-- palier d'un objet tiré (comme le web : couteau ultra 6, couteau 5, sinon le rang de la rareté)
function Reveal.tier(r): number
	if r.legend then
		return 7
	end
	if r.kind == "knife" then
		return if r.grade == "ultra" then 6 else 5
	end
	local R = Cosmetics.COS_RAR[r.rar]
	return if R then R.n else 0
end

local function rarColor(item): Color3
	local key = if item.kind == "knife" then (if item.grade == "ultra" then "ultra" else "couteau") else item.rar
	local R = Cosmetics.COS_RAR[key] or Cosmetics.COS_RAR.commun
	return Color3.fromHex(R.color)
end

local function sep(n: number): string
	local s = tostring(n)
	local out = s:reverse():gsub("(%d%d%d)", "%1 "):reverse()
	return (out:gsub("^ ", ""))
end

-- « 1 chance sur X caisses »
function Reveal.oddsText(p: number): string
	local x = math.max(1, math.floor(1 / p + 0.5))
	return Lang.t(if x > 1 then "odds_n" else "odds_1", sep(x))
end

local function tween(o: Instance, t: number, props, style: Enum.EasingStyle?, dir: Enum.EasingDirection?): Tween
	local tw = TweenService:Create(o, TweenInfo.new(t, style or Enum.EasingStyle.Quad, dir or Enum.EasingDirection.Out), props)
	tw:Play()
	return tw
end

local function frame(parent: Instance, color: Color3, transparency: number, z: number): Frame
	local f = Instance.new("Frame")
	f.BorderSizePixel = 0
	f.BackgroundColor3 = color
	f.BackgroundTransparency = transparency
	f.Size = UDim2.fromScale(1, 1)
	f.ZIndex = z
	f.Parent = parent
	return f
end

-- carte de la bande : bandeau de la couleur de la rareté, nom de l'objet
local function card(parent: Instance, item, x: number): Frame
	local col = rarColor(item)
	local c = Instance.new("Frame")
	c.Size = UDim2.fromOffset(CARD_W, 170)
	c.Position = UDim2.fromOffset(x, 0)
	c.BackgroundColor3 = Color3.fromHex("#1d1240")
	c.ZIndex = 12
	Style.corner(c, 12)
	Style.stroke(c, col, 3)
	local g = Instance.new("UIGradient")
	g.Color = ColorSequence.new(Color3.fromHex("#2a1a5c"), col:Lerp(Color3.fromHex("#1d1240"), 0.55))
	g.Rotation = 90
	g.Parent = c
	local name = Style.text(c, Catalog.nameOf(item), 15)
	name.Size = UDim2.new(1, -12, 0, 44)
	name.Position = UDim2.new(0, 6, 1, -50)
	name.TextWrapped = true
	name.ZIndex = 13
	local band = Instance.new("Frame")
	band.Size = UDim2.new(1, 0, 0, 8)
	band.Position = UDim2.new(0, 0, 1, -8)
	band.BackgroundColor3 = col
	band.BorderSizePixel = 0
	band.ZIndex = 13
	band.Parent = c
	c.Parent = parent
	return c
end

local function sparks(parent: Instance, n: number, color: Color3, inward: boolean?)
	for _ = 1, n do
		local s = Instance.new("Frame")
		local size = math.random(5, 12)
		s.Size = UDim2.fromOffset(size, size)
		s.AnchorPoint = Vector2.new(0.5, 0.5)
		s.BackgroundColor3 = if math.random() < 0.3 then Color3.new(1, 1, 1) else color
		s.BorderSizePixel = 0
		s.Rotation = math.random(0, 90)
		s.ZIndex = 30
		local a, d = math.random() * math.pi * 2, math.random(220, 620)
		local far = UDim2.new(0.5, math.cos(a) * d, 0.5, math.sin(a) * d)
		s.Position = if inward then far else UDim2.fromScale(0.5, 0.5)
		s.Parent = parent
		local t = math.random(50, 120) / 100
		tween(s, t, { Position = if inward then UDim2.fromScale(0.5, 0.5) else far, BackgroundTransparency = 1, Rotation = s.Rotation + 180 }, if inward then Enum.EasingStyle.Quad else Enum.EasingStyle.Quart, if inward then Enum.EasingDirection.In else Enum.EasingDirection.Out)
		task.delay(t, s.Destroy, s)
	end
end

local function ring(parent: Instance, color: Color3, delay: number)
	task.delay(delay, function()
		local r = Instance.new("Frame")
		r.AnchorPoint = Vector2.new(0.5, 0.5)
		r.Position = UDim2.fromScale(0.5, 0.5)
		r.Size = UDim2.fromOffset(40, 40)
		r.BackgroundTransparency = 1
		r.ZIndex = 25
		Style.corner(r, 999)
		local st = Instance.new("UIStroke")
		st.Color = color
		st.Thickness = 8
		st.Parent = r
		r.Parent = parent
		tween(r, 0.9, { Size = UDim2.fromOffset(1400, 1400) })
		tween(st, 0.9, { Transparency = 1, Thickness = 1 })
		task.delay(0.9, r.Destroy, r)
	end)
end

-- rayons qui tournent derrière l'objet
local function rays(parent: Instance, color: Color3, n: number): Frame
	local holder = Instance.new("Frame")
	holder.AnchorPoint = Vector2.new(0.5, 0.5)
	holder.Position = UDim2.fromScale(0.5, 0.45)
	holder.Size = UDim2.fromOffset(10, 10)
	holder.BackgroundTransparency = 1
	holder.ZIndex = 14
	holder.Parent = parent
	for i = 1, 6 * n do
		local ray = Instance.new("Frame")
		ray.AnchorPoint = Vector2.new(0.5, 0.5)
		ray.Size = UDim2.fromOffset(40 + n * 12, 1400)
		ray.Position = UDim2.fromScale(0.5, 0.5)
		ray.Rotation = i * 180 / (6 * n)
		ray.BackgroundColor3 = color
		ray.BackgroundTransparency = 0.82
		ray.BorderSizePixel = 0
		ray.ZIndex = 14
		local g = Instance.new("UIGradient")
		g.Transparency = NumberSequence.new({ NumberSequenceKeypoint.new(0, 1), NumberSequenceKeypoint.new(0.5, 0.2), NumberSequenceKeypoint.new(1, 1) })
		g.Rotation = 90
		g.Parent = ray
		ray.Parent = holder
	end
	return holder
end

-- fissures de lumière sur la carte gagnante (couteaux)
local function cracks(c: Frame, color: Color3, t: number)
	for i = 1, 9 do
		local l = Instance.new("Frame")
		l.AnchorPoint = Vector2.new(0, 0.5)
		l.Position = UDim2.fromScale(0.5, 0.5)
		l.Size = UDim2.fromOffset(0, 3)
		l.Rotation = i * 40 + math.random(-12, 12)
		l.BackgroundColor3 = color:Lerp(Color3.new(1, 1, 1), 0.6)
		l.BorderSizePixel = 0
		l.ZIndex = 20
		l.Parent = c
		task.delay((i - 1) * t / 12, function()
			tween(l, t / 2, { Size = UDim2.fromOffset(math.random(60, 130), 3) }, Enum.EasingStyle.Quart)
		end)
	end
end

-- ouvre une caisse : r = résultat du serveur ({ kind, id, rar, grade, name, cat, one, dupe, refund, caseKind })
function Reveal.play(gui: ScreenGui, r, done: (() -> ())?)
	local T = TIER[Reveal.tier(r)]
	local col = rarColor(r)
	local skip = false
	local root = frame(gui, Color3.fromHex("#08041a"), 1, 10)
	root.Name = "Ouverture"
	root.Active = true
	tween(root, 0.25, { BackgroundTransparency = 0.08 })
	local tint = frame(root, col, 1, 11)
	local stage = Instance.new("Frame")
	stage.BackgroundTransparency = 1
	stage.Size = UDim2.fromScale(1, 1)
	stage.ZIndex = 11
	stage.Parent = root
	local click = Instance.new("TextButton")
	click.BackgroundTransparency = 1
	click.Text = ""
	click.Size = UDim2.fromScale(1, 1)
	click.ZIndex = 60
	click.Parent = root
	click.Activated:Connect(function()
		skip = true
	end)
	local function wait(t: number)
		local t0 = os.clock()
		while not skip and os.clock() - t0 < t do
			RunService.RenderStepped:Wait()
		end
	end

	-- couteau « Légende » ou ultra : la bande défile, puis l'écran plonge dans la cinématique 3D
	local legend = Cinematic.has(r)
	-- 1. la bande : objets au hasard de la caisse, l'objet tiré à la place WIN_AT
	local pool = Cases.pool(r.caseKind)
	local strip = Instance.new("Frame")
	strip.BackgroundTransparency = 1
	strip.Size = UDim2.fromOffset(N_CARDS * (CARD_W + CARD_GAP), 170)
	strip.AnchorPoint = Vector2.new(0, 0.5)
	strip.ZIndex = 12
	local view = Instance.new("Frame")
	view.ClipsDescendants = true
	view.BackgroundColor3 = Color3.fromHex("#120a2c")
	view.BackgroundTransparency = 0.2
	view.AnchorPoint = Vector2.new(0.5, 0.5)
	view.Position = UDim2.fromScale(0.5, 0.45)
	view.Size = UDim2.new(1, 0, 0, 200)
	view.ZIndex = 12
	view.Parent = stage
	strip.Parent = view
	local winCard
	for i = 1, N_CARDS do
		local item = if i == WIN_AT then r else (pool[math.random(1, #pool)] or r)
		local c = card(strip, item, (i - 1) * (CARD_W + CARD_GAP))
		if i == WIN_AT then
			winCard = c
		end
	end
	local marker = frame(view, Style.C.gold, 0, 16)
	marker.AnchorPoint = Vector2.new(0.5, 0.5)
	marker.Position = UDim2.fromScale(0.5, 0.5)
	marker.Size = UDim2.new(0, 4, 1, 0)
	-- arrivée : le centre de la carte gagnante sous le repère, avec un petit décalage au hasard
	local function stripX(): number
		return view.AbsoluteSize.X / 2 - ((WIN_AT - 1) * (CARD_W + CARD_GAP) + CARD_W / 2) + math.random(-CARD_W * 0.35, CARD_W * 0.35)
	end
	strip.Position = UDim2.new(0, view.AbsoluteSize.X / 2, 0.5, 0)
	local spin = if T.tense then 6.2 else 5
	local roll = tween(strip, spin, { Position = UDim2.new(0, stripX(), 0.5, 0) }, Enum.EasingStyle.Quint)
	-- tic à chaque carte qui passe sous le repère, de plus en plus espacés
	task.spawn(function()
		local x0 = strip.Position.X.Offset
		local passed = 0
		while not skip and roll.PlaybackState == Enum.PlaybackState.Playing do
			local n = math.floor((x0 - strip.Position.X.Offset) / (CARD_W + CARD_GAP))
			if n > passed then
				passed = n
				Sfx.play("tick")
			end
			task.wait()
		end
	end)
	if T.tense then
		-- tension : la couleur trahit déjà ce qui arrive, le repère bat de plus en plus vite
		task.delay(spin * 0.55, function()
			tween(tint, spin * 0.45, { BackgroundTransparency = 0.75 })
			local gap = if Reveal.tier(r) >= 5 then 0.5 else 0.7
			Sfx.play("riser")
			while not skip and roll.PlaybackState == Enum.PlaybackState.Playing do
				Sfx.play("heartbeat")
				marker.Size = UDim2.new(0, 12, 1, 0)
				tween(marker, gap * 0.8, { Size = UDim2.new(0, 4, 1, 0) })
				task.wait(gap)
				gap = math.max(0.22, gap * 0.85)
			end
		end)
	end
	wait(spin)
	roll:Cancel()
	strip.Position = UDim2.new(0, stripX(), 0.5, 0)

	-- 2. couteaux : la carte se fissure, noir total, tourbillon aspiré
	if T.cracks and winCard and not skip then
		Sfx.play("shieldbreak")
		cracks(winCard, col, T.cracks)
		wait(T.cracks)
	end
	if T.black and not skip then
		local black = frame(root, Color3.new(0, 0, 0), 1, 40)
		tween(black, 0.12, { BackgroundTransparency = 0 })
		if T.vortex then
			Sfx.play("riser")
			sparks(black, T.sparks, col, true)
		end
		wait(T.vortex or T.black)
		tween(black, 0.3, { BackgroundTransparency = 1 })
		task.delay(0.3, black.Destroy, black)
	end
	view.Visible = false
	if legend then
		root.Visible = false
		Cinematic.play(gui, r)
		root.Visible = true
		skip = false
	end

	-- 3. révélation
	Sfx.play(if Reveal.tier(r) >= 3 then "reveal" else "pickup")
	if Reveal.tier(r) >= 2 then
		task.delay(0.35, Sfx.play, "sparkle")
	end
	local flash = frame(root, Color3.new(1, 1, 1), 1 - T.flash, 45)
	tween(flash, 0.6, { BackgroundTransparency = 1 })
	task.delay(0.6, flash.Destroy, flash)
	tween(tint, 0.8, { BackgroundTransparency = if Reveal.tier(r) >= 3 then 0.8 else 0.92 })
	for i = 1, T.rings do
		ring(stage, col, (i - 1) * 0.12)
	end
	sparks(stage, T.sparks, col)
	local rayHolder = if T.rays then rays(stage, col, T.rays) else nil
	if T.shake then
		task.spawn(function()
			for i = 1, 12 do
				local k = T.shake * (1 - i / 12)
				stage.Position = UDim2.fromOffset(math.random(-k, k), math.random(-k, k))
				task.wait(0.03)
			end
			stage.Position = UDim2.fromOffset(0, 0)
		end)
	end
	-- l'objet en 3D
	local itemBox = Instance.new("Frame")
	itemBox.BackgroundTransparency = 1
	itemBox.AnchorPoint = Vector2.new(0.5, 0.5)
	itemBox.Position = UDim2.fromScale(0.5, 0.42)
	itemBox.Size = UDim2.fromOffset(360, 300)
	itemBox.ZIndex = 20
	itemBox.Parent = stage
	local vp = Showcase.view(itemBox, r, if Reveal.tier(r) >= 5 then 0.45 else 0.22)
	vp.ZIndex = 20
	local scale = Instance.new("UIScale")
	scale.Scale = 0.2
	scale.Parent = itemBox
	tween(scale, 0.6, { Scale = 1 }, Enum.EasingStyle.Back)
	-- titre qui claque
	local R = Cosmetics.COS_RAR[if r.kind == "knife" then (if r.grade == "ultra" then "ultra" else "couteau") else r.rar]
	local title = Style.text(stage, Lang.t(T.title or "t_common"), if Reveal.tier(r) >= 3 then 64 else 44, col)
	title.AnchorPoint = Vector2.new(0.5, 0.5)
	title.Position = UDim2.fromScale(0.5, 0.12)
	title.Size = UDim2.new(1, 0, 0, 80)
	title.ZIndex = 26
	local ts = Instance.new("UIScale")
	ts.Scale = 3
	ts.Parent = title
	tween(ts, 0.35, { Scale = 1 }, Enum.EasingStyle.Back)
	if T.rainbow then
		local g = Instance.new("UIGradient")
		g.Color = ColorSequence.new({
			ColorSequenceKeypoint.new(0, Color3.fromHex("#ff3df0")),
			ColorSequenceKeypoint.new(0.33, Color3.fromHex("#3dd6ff")),
			ColorSequenceKeypoint.new(0.66, Color3.fromHex("#ffe23d")),
			ColorSequenceKeypoint.new(1, Color3.fromHex("#ff3df0")),
		})
		g.Parent = title
		title.TextColor3 = Color3.new(1, 1, 1)
		task.spawn(function()
			while title.Parent do
				g.Offset = Vector2.new(math.sin(os.clock() * 2) * 0.5, 0)
				RunService.RenderStepped:Wait()
			end
		end)
	end
	local label = Style.text(stage, if R then R.label else "", 18, col)
	label.AnchorPoint = Vector2.new(0.5, 0)
	label.Position = UDim2.fromScale(0.5, 0.66)
	label.Size = UDim2.new(1, 0, 0, 22)
	label.ZIndex = 26
	local name = Style.text(stage, Catalog.nameOf(r), 34)
	name.AnchorPoint = Vector2.new(0.5, 0)
	name.Position = UDim2.new(0.5, 0, 0.66, 24)
	name.Size = UDim2.new(1, 0, 0, 40)
	name.ZIndex = 26
	-- « 1 chance sur X caisses » : X défile de 1 à sa valeur
	local odds = Style.text(stage, "", 26, Style.C.gold)
	odds.AnchorPoint = Vector2.new(0.5, 0)
	odds.Position = UDim2.new(0.5, 0, 0.66, 70)
	odds.Size = UDim2.new(1, 0, 0, 30)
	odds.ZIndex = 26
	local one = Style.text(stage, "", 16, Style.C.muted)
	one.AnchorPoint = Vector2.new(0.5, 0)
	one.Position = UDim2.new(0.5, 0, 0.66, 102)
	one.Size = UDim2.new(1, 0, 0, 20)
	one.ZIndex = 26
	local dupe = Style.text(stage, if r.dupe then Lang.t("dupe", r.refund or 0) else Lang.t("new_item"), 18, if r.dupe then Style.C.muted else Color3.fromHex("#84ff94"))
	dupe.AnchorPoint = Vector2.new(0.5, 0)
	dupe.Position = UDim2.new(0.5, 0, 0.66, 126)
	dupe.Size = UDim2.new(1, 0, 0, 22)
	dupe.ZIndex = 26
	if r.cat then
		local target = math.max(1, math.floor(1 / r.cat + 0.5))
		local count = if Reveal.tier(r) >= 3 then 1.3 else 0.4
		task.spawn(function()
			local t0 = os.clock()
			while not skip and os.clock() - t0 < count do
				local k = (os.clock() - t0) / count
				local x = math.max(1, math.floor(target ^ (1 - (1 - k) ^ 3)))
				odds.Text = Lang.t(if x > 1 then "odds_n" else "odds_1", sep(x))
				RunService.RenderStepped:Wait()
			end
			odds.Text = Reveal.oddsText(r.cat)
			if r.one and r.one < r.cat * 0.99 then
				one.Text = Lang.t("odds_item", sep(math.max(1, math.floor(1 / r.one + 0.5))))
			end
		end)
	end
	-- fermeture : bouton « Super ! »
	local ok, holder = Style.button(stage, Lang.t("great"), "primary", UDim2.fromOffset(220, 56), 24)
	holder.AnchorPoint = Vector2.new(0.5, 1)
	holder.Position = UDim2.new(0.5, 0, 1, -18)
	holder.ZIndex = 61
	for _, d in holder:GetDescendants() do
		if d:IsA("GuiObject") then
			d.ZIndex = 62
		end
	end
	holder.Visible = false
	task.delay(if skip then 0.2 else 1.2, function()
		holder.Visible = true
	end)
	ok.Activated:Connect(function()
		skip = true
		tween(root, 0.2, { BackgroundTransparency = 1 })
		if rayHolder then
			rayHolder:Destroy()
		end
		task.delay(0.15, root.Destroy, root)
		if done then
			done()
		end
	end)
	-- rayons qui tournent tant que l'écran est ouvert
	if rayHolder then
		task.spawn(function()
			while rayHolder.Parent do
				rayHolder.Rotation += 0.4
				RunService.RenderStepped:Wait()
			end
		end)
	end
end

return Reveal

--!nonstrict
-- Minicarte (en haut à droite, nord en haut, centrée sur le joueur, 130 m de rayon) et grande carte
-- (touche M, bouton tactile) comme drawHexMap du web : secteurs aux couleurs du biome, alerte qui pulse en
-- rouge, secteurs tombés effacés, secteur final en doré après la première chute, trajet et position du
-- vaisseau, coéquipiers, éclats d'Écho, flèche du joueur. Grande carte : noms des secteurs, compte à rebours
-- des alertes et liste des chutes. Données publiées par le serveur (attributs MapInfo, Schedule).
local CollectionService = game:GetService("CollectionService")
local HttpService = game:GetService("HttpService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Lang = require(ReplicatedStorage.Shared.Lang)
local Config = require(ReplicatedStorage.Shared.Data.Config)
local Style = require(script.Parent.Parent.Parent.Ui.Style)

local Map = {}
local S = 3 -- studs par mètre
local UserInputService = game:GetService("UserInputService")
local MINI = if UserInputService.TouchEnabled and not UserInputService.KeyboardEnabled then 150 else 200 -- minicarte (px)
local MINI_R = 130 -- rayon visible (m)
local BIG = 640
local SQ3 = math.sqrt(3)

local info = nil
local mini, big
local open = false
local events = {}
local dark = 0
local bounty = nil
local relics = {}
local beaconAt = nil
local zoneR = nil -- arène : rayon de la zone de prolongation (mètres), nil sans zone
local EV = (require(ReplicatedStorage.Shared.Gen.config) :: any).SECTOR_EVENTS

local function hexShape(parent: Instance, R: number, color: Color3, alpha: number): Frame
	-- hexagone « pointe en haut » : trois rectangles √3R × R tournés de 0, 60 et 120°
	local host = Instance.new("Frame")
	host.BackgroundTransparency = 1
	host.AnchorPoint = Vector2.new(0.5, 0.5)
	host.Size = UDim2.fromOffset(2 * R, 2 * R)
	for k = 0, 2 do
		local f = Instance.new("Frame")
		f.AnchorPoint = Vector2.new(0.5, 0.5)
		f.Position = UDim2.fromScale(0.5, 0.5)
		f.Size = UDim2.fromOffset(SQ3 * R, R)
		f.Rotation = k * 60
		f.BorderSizePixel = 0
		f.BackgroundColor3 = color
		f.BackgroundTransparency = alpha
		f.Parent = host
	end
	host.Parent = parent
	return host
end

local function setHex(host: Frame, color: Color3, alpha: number)
	for _, f in host:GetChildren() do
		f.BackgroundColor3 = color
		f.BackgroundTransparency = alpha
	end
end

local function dot(parent: Instance, color: Color3, r: number, text: string?): GuiObject
	local d
	if text then
		d = Style.text(parent, text, r * 2.4, color)
		d.Size = UDim2.fromOffset(r * 3, r * 3)
	else
		d = Instance.new("Frame")
		d.BackgroundColor3 = color
		d.Size = UDim2.fromOffset(r * 2, r * 2)
		local c = Instance.new("UICorner")
		c.CornerRadius = UDim.new(1, 0)
		c.Parent = d
		Style.stroke(d, Style.C.ink, 1.5)
	end
	d.AnchorPoint = Vector2.new(0.5, 0.5)
	d.ZIndex = 5
	d.Parent = parent
	return d
end

-- une carte : fenêtre (CanvasGroup, qui découpe aussi les formes tournées) + plan à l'échelle s px/m
local function makeView(parent: Instance, size: number, s: number, isBig: boolean)
	local v = { s = s, size = size, big = isBig, hexes = {}, labels = {}, dots = {} }
	local win = Instance.new("CanvasGroup")
	win.Size = UDim2.fromOffset(size, size)
	win.BackgroundColor3 = Color3.fromRGB(25, 14, 48)
	win.BackgroundTransparency = 0.18
	Style.corner(win, if isBig then 18 else 100)
	win.Parent = parent
	v.win = win
	local plane = Instance.new("Frame")
	plane.BackgroundTransparency = 1
	plane.Size = UDim2.fromOffset(0, 0)
	plane.Parent = win
	v.plane = plane
	for _, h in info.hexes do
		local hx = hexShape(plane, (info.R - 0.8) * s, Color3.fromHex(h.c), 0.45)
		hx.Position = UDim2.fromOffset(h.x * s, h.z * s)
		v.hexes[h.i] = hx
		if isBig then
			local l = Style.text(plane, h.n or "", 14)
			l.AnchorPoint = Vector2.new(0.5, 0.5)
			l.Position = UDim2.fromOffset(h.x * s, h.z * s)
			l.Size = UDim2.fromOffset(info.R * s * 1.6, 36)
			l.TextWrapped = true
			l.ZIndex = 3
			v.labels[h.i] = l
		end
	end
	-- trajet du vaisseau (trait) et vaisseau
	local line = Instance.new("Frame")
	line.AnchorPoint = Vector2.new(0.5, 0.5)
	line.BackgroundColor3 = Color3.new(1, 1, 1)
	line.BackgroundTransparency = 0.4
	line.BorderSizePixel = 0
	line.ZIndex = 4
	line.Visible = false
	line.Parent = plane
	v.line = line
	v.ship = dot(plane, Color3.fromHex("#ff7ae0"), 5)
	v.ship.Visible = false
	-- icônes des événements de secteur (réutilisées)
	v.evIcons = {}
	-- panne de courant : carte brouillée
	local lost = Instance.new("Frame")
	lost.Size = UDim2.fromScale(1, 1)
	lost.BackgroundColor3 = Color3.fromRGB(8, 5, 22)
	lost.BackgroundTransparency = 1
	lost.ZIndex = 20
	lost.Parent = win
	local lostText = Style.text(lost, Lang.t("map_lost"), if isBig then 26 else 14, Color3.fromHex("#ffd36a"))
	lostText.Size = UDim2.fromScale(1, 0.3)
	lostText.Position = UDim2.fromScale(0, 0.55)
	lostText.ZIndex = 21
	lostText.Visible = false
	v.lost, v.lostText = lost, lostText
	-- arène : cercle de la zone qui se referme (centre de la carte)
	local zone = Instance.new("Frame")
	zone.AnchorPoint = Vector2.new(0.5, 0.5)
	zone.BackgroundTransparency = 1
	zone.ZIndex = 6
	zone.Visible = false
	zone.Parent = plane
	Style.corner(zone, 10000)
	local zs = Instance.new("UIStroke")
	zs.Color = Color3.fromHex("#c77dff")
	zs.Thickness = if isBig then 3 else 2
	zs.Parent = zone
	v.zone = zone
	-- joueur : flèche (triangle en texte) qui tourne avec la caméra
	local me = Style.text(win, "▲", if isBig then 26 else 18, Color3.new(1, 1, 1))
	me.AnchorPoint = Vector2.new(0.5, 0.5)
	me.Size = UDim2.fromOffset(30, 30)
	me.ZIndex = 8
	v.me = me
	return v
end

local function build(gui: ScreenGui)
	local raw = ReplicatedStorage:GetAttribute("MapInfo")
	if type(raw) ~= "string" then
		return false
	end
	info = HttpService:JSONDecode(raw)
	-- minicarte
	local holder = Instance.new("Frame")
	holder.BackgroundTransparency = 1
	holder.AnchorPoint = Vector2.new(1, 0)
	holder.Position = UDim2.new(1, -20, 0, 82)
	holder.Size = UDim2.fromOffset(MINI, MINI)
	holder.Parent = gui
	mini = makeView(holder, MINI, MINI / (2 * MINI_R), false)
	Style.stroke(mini.win, Style.C.ink, 3)
	-- toucher ou cliquer la minicarte ouvre la grande carte ; toucher la grande carte la ferme
	local tapMini = Instance.new("TextButton")
	tapMini.BackgroundTransparency = 1
	tapMini.Text = ""
	tapMini.Size = UDim2.fromScale(1, 1)
	tapMini.ZIndex = 10
	tapMini.Parent = holder
	tapMini.Activated:Connect(function()
		Map.toggle()
	end)
	-- grande carte
	local b = info.b
	local span = math.max(b.maxX - b.minX, b.maxZ - b.minZ) + 20
	local bigHost = Instance.new("Frame")
	bigHost.AnchorPoint = Vector2.new(0.5, 0.5)
	bigHost.Position = UDim2.fromScale(0.5, 0.5)
	bigHost.Size = UDim2.fromOffset(BIG + 300, BIG)
	bigHost.BackgroundTransparency = 1
	bigHost.Visible = false
	bigHost.ZIndex = 60
	bigHost.Parent = gui
	big = makeView(bigHost, BIG, BIG / span, true)
	Style.stroke(big.win, Style.C.ink, 4)
	big.plane.Position = UDim2.fromOffset(BIG / 2 - (b.minX + b.maxX) / 2 * big.s, BIG / 2 - (b.minZ + b.maxZ) / 2 * big.s)
	local side = Instance.new("Frame")
	side.Position = UDim2.fromOffset(BIG + 16, 0)
	side.Size = UDim2.fromOffset(284, BIG)
	side.BackgroundColor3 = Style.C.p3
	Style.corner(side, 14)
	Style.stroke(side, Style.C.ink, 3)
	side.Parent = bigHost
	local sched = Style.text(side, "", 17)
	sched.Position = UDim2.fromOffset(14, 12)
	sched.Size = UDim2.new(1, -28, 1, -24)
	sched.TextXAlignment = Enum.TextXAlignment.Left
	sched.TextYAlignment = Enum.TextYAlignment.Top
	sched.TextWrapped = true
	sched.RichText = true
	big.sched = sched
	big.host = bigHost
	local tapBig = Instance.new("TextButton")
	tapBig.BackgroundTransparency = 1
	tapBig.Text = ""
	tapBig.Size = UDim2.fromOffset(BIG, BIG)
	tapBig.ZIndex = 10
	tapBig.Parent = bigHost
	tapBig.Activated:Connect(function()
		Map.toggle(false)
	end)
	return true
end

local function fmt(t: number): string
	t = math.max(0, t)
	return string.format("%d:%02d", math.floor(t / 60), math.floor(t % 60))
end

local function shipPath()
	local x0 = ReplicatedStorage:GetAttribute("ShipX0")
	if not x0 then
		return nil
	end
	return {
		x0 = x0,
		z0 = ReplicatedStorage:GetAttribute("ShipZ0"),
		dx = ReplicatedStorage:GetAttribute("ShipDX"),
		dz = ReplicatedStorage:GetAttribute("ShipDZ"),
		len = ReplicatedStorage:GetAttribute("ShipLen"),
		start = ReplicatedStorage:GetAttribute("ShipStart"),
	}
end

-- repère accroché au bord de la minicarte quand il sort du cadre
local function clampEdge(v, e)
	if v.big or not e.edge then
		return e.x, e.z
	end
	local c = v.size / 2
	local R = c - 14
	local px = v.plane.Position.X.Offset + e.x * v.s - c
	local py = v.plane.Position.Y.Offset + e.z * v.s - c
	local d = math.sqrt(px * px + py * py)
	if d > R then
		px, py = px * R / d, py * R / d
	end
	return (c + px - v.plane.Position.X.Offset) / v.s, (c + py - v.plane.Position.Y.Offset) / v.s
end

local function dotsFor(v, list)
	-- réutilise les points d'une image à l'autre
	for i, d in v.dots do
		d.Visible = list[i] ~= nil
	end
	for i, e in list do
		local d = v.dots[i]
		if not d or d:GetAttribute("Sym") ~= (e.sym or "") then
			if d then
				d:Destroy()
			end
			d = dot(v.plane, e.color, if v.big then e.r * 1.4 else e.r, e.sym)
			d:SetAttribute("Sym", e.sym or "")
			v.dots[i] = d
		end
		local x, z = clampEdge(v, e)
		d.Position = UDim2.fromOffset(x * v.s, z * v.s)
		d.Visible = true
	end
end

local function update(v, t: number, me: Vector3?, yaw: number, marks)
	local now = os.clock()
	local finalKnown = false
	for _, h in info.hexes do
		if h.f >= 0 and t >= h.f then
			finalKnown = true
			break
		end
	end
	for _, h in info.hexes do
		local hx = v.hexes[h.i]
		local gone = h.f >= 0 and t >= h.f
		local warn = not gone and h.w >= 0 and t >= h.w
		hx.Visible = not gone
		if warn then
			setHex(hx, Color3.fromHex(h.c):Lerp(Style.C.danger, 0.45 + 0.3 * math.sin(now * 5)), 0.3)
		elseif finalKnown and h.i == info.final then
			setHex(hx, Color3.fromHex(h.c):Lerp(Style.C.gold, 0.35), 0.3)
		else
			setHex(hx, Color3.fromHex(h.c), 0.45)
		end
		local l = v.labels[h.i]
		if l then
			l.Visible = not gone
			l.Text = (h.n or "") .. (if warn then "\n⚠ " .. fmt(h.f - t) else "")
			l.TextColor3 = if warn then Color3.new(1, 1, 1) else Color3.fromRGB(235, 235, 245)
		end
	end
	v.zone.Visible = zoneR ~= nil
	if zoneR then
		v.zone.Size = UDim2.fromOffset(zoneR * 2 * v.s, zoneR * 2 * v.s)
	end
	-- événements de secteur : secteur teinté d'orange et icône qui pulse
	for _, ic in v.evIcons do
		ic.Visible = false
	end
	for n, e in events do
		local h = info.hexes[e.hex + 1]
		if t > e.t1 or not h or (h.f >= 0 and t >= h.f) then
			continue
		end
		local on = t >= e.t0
		local hx = v.hexes[e.hex]
		if hx and on then
			setHex(hx, Color3.fromHex(h.c):Lerp(Color3.fromHex("#ff8a3a"), 0.5), 0.3)
		end
		local ic = v.evIcons[n]
		if not ic then
			ic = Style.text(v.plane, "", if v.big then 30 else 16)
			ic.AnchorPoint = Vector2.new(0.5, 0.5)
			ic.Size = UDim2.fromOffset(40, 40)
			ic.ZIndex = 6
			v.evIcons[n] = ic
		end
		ic.Text = EV[e.k] and EV[e.k].ico or "!"
		ic.Position = UDim2.fromOffset(h.x * v.s, h.z * v.s + (if v.big then 30 else 0))
		ic.TextTransparency = if on then 0.25 - 0.25 * math.sin(now * 6) else 0.2
		ic.Visible = true
	end
	-- brouillage
	v.lost.BackgroundTransparency = 1 - 0.55 * dark
	v.lostText.Visible = dark > 0.45
	-- vaisseau
	local p = shipPath()
	local flying = p and p.len and workspace:GetServerTimeNow() - p.start < p.len / Config.SHIP.speed
	v.line.Visible = flying == true
	v.ship.Visible = flying == true
	if flying then
		local a = Vector2.new(p.x0, p.z0) * v.s
		local b = Vector2.new(p.x0 + p.dx * p.len, p.z0 + p.dz * p.len) * v.s
		v.line.Position = UDim2.fromOffset((a.X + b.X) / 2, (a.Y + b.Y) / 2)
		v.line.Size = UDim2.fromOffset((b - a).Magnitude, 2)
		v.line.Rotation = math.deg(math.atan2(b.Y - a.Y, b.X - a.X))
		local d = math.clamp((workspace:GetServerTimeNow() - p.start) * Config.SHIP.speed, 0, p.len)
		v.ship.Position = UDim2.fromOffset((p.x0 + p.dx * d) * v.s, (p.z0 + p.dz * d) * v.s)
	end
	dotsFor(v, marks)
	-- le joueur
	if me then
		local mx, mz = me.X / S, me.Z / S
		if not v.big then
			v.plane.Position = UDim2.fromOffset(v.size / 2 - mx * v.s, v.size / 2 - mz * v.s)
			v.me.Position = UDim2.fromScale(0.5, 0.5)
		else
			v.me.Position = UDim2.fromOffset(v.plane.Position.X.Offset + mx * v.s, v.plane.Position.Y.Offset + mz * v.s)
		end
		v.me.Rotation = math.deg(-yaw)
		v.me.Visible = true
	else
		v.me.Visible = false
	end
end

local function scheduleText(t: number): string
	local raw = ReplicatedStorage:GetAttribute("Schedule")
	if type(raw) ~= "string" then
		return ""
	end
	local sc = HttpService:JSONDecode(raw)
	local lines = { "<b>" .. Lang.t("map_falls") .. "</b>" }
	for i, ph in sc.phases do
		local state = if t > ph.fall then Lang.t("map_fallen") elseif t > ph.warn then Lang.t("map_in", fmt(ph.fall - t)) else Lang.t("map_warn_in", fmt(ph.warn - t))
		local col = if t > ph.fall then "#8a86a0" elseif t > ph.warn then "#ff8a5a" else "#ffffff"
		table.insert(lines, string.format('<font color="%s">%s %d · %s</font>', col, Lang.t("map_fall"), i, state))
	end
	return table.concat(lines, "\n")
end

function Map.build(gui: ScreenGui)
	task.spawn(function()
		while not build(gui) do
			ReplicatedStorage:GetAttributeChangedSignal("MapInfo"):Wait()
		end
	end)
end

function Map.setEvents(list)
	events = list or {}
end

function Map.setDark(k: number)
	dark = k
end

function Map.setBounty(b)
	bounty = b
end

function Map.addRelic(r)
	relics[r.id] = r
end

function Map.setBeacon(b)
	beaconAt = b
end

function Map.setZone(r: number?)
	zoneR = r
end

function Map.toggle(on: boolean?)
	if not big then
		return
	end
	open = if on == nil then not open else on
	big.host.Visible = open
end

function Map.isOpen(): boolean
	return open
end

function Map.update()
	if not info then
		return
	end
	local start = ReplicatedStorage:GetAttribute("MatchStart") or workspace:GetServerTimeNow()
	local t = workspace:GetServerTimeNow() - start
	local lp = Players.LocalPlayer
	local char = lp and lp.Character
	local root = char and char:FindFirstChild("HumanoidRootPart")
	local cam = workspace.CurrentCamera
	local look = cam.CFrame.LookVector
	local yaw = math.atan2(-look.X, -look.Z)
	-- repères : coéquipiers, éclats d'Écho du joueur
	local marks = {}
	local myTeam = char and char:GetAttribute("Team")
	if myTeam then
		for _, p in Players:GetPlayers() do
			local c = p.Character
			local r = c and c:FindFirstChild("HumanoidRootPart")
			if p ~= lp and r and c:GetAttribute("Team") == myTeam and not c:GetAttribute("Dead") then
				table.insert(marks, { x = r.Position.X / S, z = r.Position.Z / S, color = Color3.fromHex("#5ef2a0"), r = 4 })
			end
		end
	end
	local myId = char and char:GetAttribute("Actor")
	for _, sh in CollectionService:GetTagged("Shard") do
		if sh:IsA("BasePart") and sh:GetAttribute("Owner") == myId then
			table.insert(marks, { x = sh.Position.X / S, z = sh.Position.Z / S, color = Color3.fromHex("#9ff6ff"), r = 5, sym = "✧" })
		end
	end
	-- reliquaires : en approche puis posés et pas encore ouverts
	for id, r in relics do
		if workspace:GetServerTimeNow() > r.landAt + 1 then
			relics[id] = nil
		else
			table.insert(marks, { x = r.x, z = r.z, color = Color3.fromHex("#ffc24a"), r = 6, sym = "✦" })
		end
	end
	for _, cr in CollectionService:GetTagged("Crate") do
		if cr:GetAttribute("Relic") and not cr:GetAttribute("Opened") then
			table.insert(marks, { x = (cr:GetAttribute("X") or 0) / S, z = (cr:GetAttribute("Z") or 0) / S, color = Color3.fromHex("#ffc24a"), r = 6, sym = "✦" })
		end
	end
	-- balise du contrat d'éclaireur (accrochée au bord de la minicarte)
	if beaconAt then
		table.insert(marks, { x = beaconAt.x, z = beaconAt.z, color = Color3.fromHex("#7fffd0"), r = 6, sym = "📡", edge = true })
	end
	-- prime adverse (accrochée au bord de la minicarte)
	if bounty and bounty.team ~= myTeam then
		table.insert(marks, { x = bounty.x, z = bounty.z, color = Color3.fromHex("#ff5a6e"), r = 6, sym = "🎯", edge = true })
	end
	-- véhicules libres (à moins de 260 m sur la minicarte, tous sur la grande carte)
	local nearMarks = table.clone(marks)
	for _, vm in CollectionService:GetTagged("Vehicle") do
		if vm:GetAttribute("Driver") ~= 0 then
			continue
		end
		local p = vm:GetPivot().Position / S
		local k = vm:GetAttribute("K")
		local e = { x = p.X, z = p.Z, color = Color3.fromHex("#e9f4ff"), r = 5, sym = if k == "heli" then "✈" elseif k == "boat" then "⛵" else "▰" }
		table.insert(marks, e)
		if root and (Vector2.new(p.X, p.Z) - Vector2.new(root.Position.X, root.Position.Z) / S).Magnitude < 260 then
			table.insert(nearMarks, e)
		end
	end
	update(mini, t, if root then root.Position else nil, yaw, nearMarks)
	if open then
		update(big, t, if root then root.Position else nil, yaw, marks)
		big.sched.Text = scheduleText(t)
	end
end

return Map

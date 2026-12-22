--!nonstrict
-- Contrat en cours chez le joueur : carte sous la minicarte (icône, nom, objectif, barre de progression,
-- temps restant), balise de l'éclaireur (colonne de lumière, anneau au sol, distance), annonces
-- (nouveau contrat, expiré, réussi avec la rareté de la récompense).
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local UserInputService = game:GetService("UserInputService")
local TweenService = game:GetService("TweenService")
local Config = require(ReplicatedStorage.Shared.Gen.config) :: any
local Lang = require(ReplicatedStorage.Shared.Lang)
local Style = require(script.Parent.Parent.Parent.Ui.Style)
local Net = require(script.Parent.Parent.Net)
local Sfx = require(script.Parent.Parent.Parent.Sfx)
local Feed = require(script.Parent.Feed)
local Map = require(script.Parent.Map)

local Contract = {}
local S = 3
local DEFS = Config.CONTRACTS
local RAR = { "#7fd8ff", "#c78cff", "#ffcf3d" } -- rare, épique, légendaire
local MINI = if UserInputService.TouchEnabled and not UserInputService.KeyboardEnabled then 150 else 200
local card: Frame
local title: TextLabel
local goal: TextLabel
local timer: TextLabel
local fill: Frame
local cur = nil
local beacon: Model? = nil

local function goalText(c): string
	local n = c.n
	if c.k == "route" then
		return Lang.t("ctr_route", math.floor(c.p), n)
	elseif c.k == "degats" then
		return Lang.t("ctr_degats", math.floor(c.p), n)
	elseif c.k == "balise" then
		return Lang.t("ctr_balise")
	end
	return Lang.t("ctr_" .. c.k, math.floor(c.p), n)
end

local function clearBeacon()
	if beacon then
		beacon:Destroy()
		beacon = nil
	end
	Map.setBeacon(nil)
end

local function neon(m: Model, shape: Enum.PartType, size: Vector3, cf: CFrame, color: Color3, tr: number): Part
	local p = Instance.new("Part")
	p.Anchored = true
	p.CanCollide = false
	p.CanQuery = false
	p.CanTouch = false
	p.CastShadow = false
	p.Material = Enum.Material.Neon
	p.Shape = shape
	p.Size = size
	p.CFrame = cf
	p.Color = color
	p.Transparency = tr
	p.Parent = m
	return p
end

-- balise : colonne visible de loin, anneau de 7 m au sol, étiquette avec la distance
local function makeBeacon(c)
	clearBeacon()
	local m = Instance.new("Model")
	m.Name = "Beacon"
	local at = Vector3.new(c.x, c.y, c.z) * S
	local col = Color3.fromHex("#7fffd0")
	neon(m, Enum.PartType.Cylinder, Vector3.new(400, 2, 2), CFrame.new(at + Vector3.new(0, 200, 0)) * CFrame.Angles(0, 0, math.pi / 2), col, 0.5)
	local ring = neon(m, Enum.PartType.Cylinder, Vector3.new(0.3, Config.CONTRACT.beaconR * 2 * S, Config.CONTRACT.beaconR * 2 * S), CFrame.new(at + Vector3.new(0, 0.2, 0)) * CFrame.Angles(0, 0, math.pi / 2), col, 0.75)
	local core = neon(m, Enum.PartType.Block, Vector3.new(1.2, 3, 1.2) * S, CFrame.new(at + Vector3.new(0, 1.5 * S, 0)), col, 0)
	m.PrimaryPart = core
	local bb = Instance.new("BillboardGui")
	bb.Size = UDim2.fromOffset(160, 40)
	bb.AlwaysOnTop = true
	bb.StudsOffset = Vector3.new(0, 7 * S, 0)
	bb.Parent = core
	local lbl = Style.text(bb, "📡", 20, col)
	lbl.Size = UDim2.fromScale(1, 1)
	m:SetAttribute("Ring", true)
	m.Parent = workspace
	beacon = m
	Map.setBeacon({ x = c.x, z = c.z })
	return ring, lbl
end

local function set(c, expired: boolean?)
	cur = c
	if not c then
		clearBeacon()
		card.Visible = false
		if expired then
			Feed.toast(Lang.t("ctr_expired"), Color3.fromHex("#ff9a8a"))
		end
		return
	end
	local D = DEFS[c.k]
	title.Text = D.ico .. " " .. Lang.t("ctr_name_" .. c.k)
	goal.Text = goalText(c)
	fill.Size = UDim2.fromScale(0, 1)
	card.Visible = true
	card.Position = UDim2.new(1, 260, 0, 82 + MINI + 34)
	TweenService:Create(card, TweenInfo.new(0.35, Enum.EasingStyle.Back), { Position = UDim2.new(1, -20, 0, 82 + MINI + 34) }):Play()
	if c.k == "balise" and c.x then
		c.ring, c.lbl = makeBeacon(c)
	end
	Feed.toast(Lang.t("ctr_new", D.ico, Lang.t("ctr_name_" .. c.k)), Color3.fromHex("#7fffd0"))
	Sfx.play("ui")
end

function Contract.build(gui: ScreenGui)
	local f = Instance.new("Frame")
	f.AnchorPoint = Vector2.new(1, 0)
	f.Size = UDim2.fromOffset(MINI + 40, 70)
	f.BackgroundColor3 = Style.C.ink
	f.BackgroundTransparency = 0.25
	f.Visible = false
	f.Parent = gui
	Style.corner(f, 12)
	Style.stroke(f, Color3.fromHex("#7fffd0"), 2, 0.3)
	title = Style.text(f, "", 17, Color3.fromHex("#7fffd0"))
	title.Position = UDim2.fromOffset(10, 4)
	title.Size = UDim2.new(1, -70, 0, 22)
	title.TextXAlignment = Enum.TextXAlignment.Left
	timer = Style.text(f, "", 15, Style.C.muted)
	timer.AnchorPoint = Vector2.new(1, 0)
	timer.Position = UDim2.new(1, -10, 0, 5)
	timer.Size = UDim2.fromOffset(60, 20)
	timer.TextXAlignment = Enum.TextXAlignment.Right
	goal = Style.text(f, "", 15)
	goal.Position = UDim2.fromOffset(10, 27)
	goal.Size = UDim2.new(1, -20, 0, 20)
	goal.TextXAlignment = Enum.TextXAlignment.Left
	local bar = Instance.new("Frame")
	bar.Position = UDim2.new(0, 10, 1, -14)
	bar.Size = UDim2.new(1, -20, 0, 7)
	bar.BackgroundColor3 = Color3.fromRGB(40, 28, 80)
	bar.Parent = f
	Style.corner(bar, 4)
	fill = Instance.new("Frame")
	fill.BackgroundColor3 = Color3.fromHex("#7fffd0")
	fill.Size = UDim2.fromScale(0, 1)
	fill.Parent = bar
	Style.corner(fill, 4)
	card = f
	Net.event("Ctr").OnClientEvent:Connect(function(kind, d, extra)
		if kind == "ctr" then
			set(if type(d) == "table" then d else nil, extra == true)
		elseif kind == "ctrp" and cur and type(d) == "number" then
			cur.p = d
			goal.Text = goalText(cur)
			TweenService:Create(fill, TweenInfo.new(0.25), { Size = UDim2.fromScale(math.clamp(d / cur.n, 0, 1), 1) }):Play()
		elseif kind == "ctrok" and type(d) == "table" then
			set(nil)
			local col = Color3.fromHex(RAR[math.clamp(d.tier or 1, 1, 3)])
			Feed.toast(Lang.t("ctr_done", DEFS[d.k] and DEFS[d.k].ico or "✔", Lang.rarity(d.tier or 1)), col)
			Sfx.play("reveal")
		end
	end)
end

function Contract.update()
	if not cur then
		return
	end
	local left = math.max(0, cur.untilT - workspace:GetServerTimeNow())
	timer.Text = string.format("%d:%02d", left // 60, left % 60)
	timer.TextColor3 = if left < 20 then Style.C.danger else Style.C.muted
	if cur.lbl and cur.x then
		local cam = workspace.CurrentCamera.CFrame.Position / S
		local d = math.sqrt((cam.X - cur.x) ^ 2 + (cam.Z - cur.z) ^ 2)
		cur.lbl.Text = string.format("📡 %d m", d)
		cur.ring.Transparency = 0.6 + 0.25 * math.sin(os.clock() * 4)
	end
end

return Contract

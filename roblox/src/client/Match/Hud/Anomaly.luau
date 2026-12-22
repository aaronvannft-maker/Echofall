--!nonstrict
-- Anomalie de la partie chez le joueur : pastille sous le minuteur (icône + nom), annonce au départ,
-- messages (nouvelle prime, prime abattue, reliquaire en approche, festin), colonne de lumière là où
-- tombe le reliquaire, prime et reliquaires sur les cartes.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Debris = game:GetService("Debris")
local TweenService = game:GetService("TweenService")
local Config = require(ReplicatedStorage.Shared.Gen.config) :: any
local Lang = require(ReplicatedStorage.Shared.Lang)
local Style = require(script.Parent.Parent.Parent.Ui.Style)
local Net = require(script.Parent.Parent.Net)
local Sfx = require(script.Parent.Parent.Parent.Sfx)
local Feed = require(script.Parent.Feed)
local Banner = require(script.Parent.Banner)
local Map = require(script.Parent.Map)

local Anomaly = {}
local S = 3
local chip: TextLabel? = nil
local announced = false

local function show(key: string?)
	if not chip then
		return
	end
	local A = key and Config.ANOMALIES[key]
	chip.Visible = A ~= nil
	if A then
		chip.Text = A.ico .. " " .. Lang.t("an_" .. key)
		chip.TextColor3 = Color3.fromHex(A.color)
	end
end

-- colonne de lumière et caisse qui descend du ciel jusqu'à l'atterrissage
local function relicFx(d)
	local at = Vector3.new(d.x, d.y, d.z) * S
	local left = math.max(0.5, d.landAt - workspace:GetServerTimeNow())
	local beam = Instance.new("Part")
	beam.Anchored = true
	beam.CanCollide = false
	beam.CanQuery = false
	beam.CanTouch = false
	beam.Material = Enum.Material.Neon
	beam.Color = Color3.fromHex("#ffb547")
	beam.Transparency = 0.55
	beam.Shape = Enum.PartType.Cylinder
	beam.Size = Vector3.new(600, 6, 6)
	beam.CFrame = CFrame.new(at + Vector3.new(0, 300, 0)) * CFrame.Angles(0, 0, math.pi / 2)
	beam.Parent = workspace
	local pod = beam:Clone()
	pod.Shape = Enum.PartType.Block
	pod.Size = Vector3.new(4, 3, 3) * S
	pod.Transparency = 0
	pod.Color = Color3.fromHex("#ffcf3d")
	pod.CFrame = CFrame.new(at + Vector3.new(0, 500, 0))
	pod.Parent = workspace
	local fire = Instance.new("Fire")
	fire.Color = Color3.fromHex("#ffb547")
	fire.Size = 10
	fire.Parent = pod
	TweenService:Create(pod, TweenInfo.new(left, Enum.EasingStyle.Quad, Enum.EasingDirection.In), { CFrame = CFrame.new(at + Vector3.new(0, 1.5 * S, 0)) }):Play()
	task.delay(left, function()
		Sfx.play("land", at)
		pod:Destroy()
		TweenService:Create(beam, TweenInfo.new(3), { Transparency = 1 }):Play()
		Debris:AddItem(beam, 3.2)
	end)
end

function Anomaly.build(gui: ScreenGui)
	local c = Style.text(gui, "", 18)
	c.AnchorPoint = Vector2.new(0.5, 0)
	c.Position = UDim2.new(0.5, 0, 0, 74)
	c.Size = UDim2.fromOffset(0, 28)
	c.AutomaticSize = Enum.AutomaticSize.X
	c.BackgroundColor3 = Style.C.ink
	c.BackgroundTransparency = 0.3
	Style.corner(c, 14)
	local pad = Instance.new("UIPadding")
	pad.PaddingLeft = UDim.new(0, 12)
	pad.PaddingRight = UDim.new(0, 12)
	pad.Parent = c
	c.Visible = false
	chip = c
	show(ReplicatedStorage:GetAttribute("Anomaly"))
	ReplicatedStorage:GetAttributeChangedSignal("Anomaly"):Connect(function()
		show(ReplicatedStorage:GetAttribute("Anomaly"))
	end)
	Net.event("Anom").OnClientEvent:Connect(function(kind, d)
		if kind == "bounty" and type(d) == "table" then
			Map.setBounty(if d.id ~= 0 then d else nil)
			if d.nw and d.id ~= 0 then
				Feed.toast(Lang.t("an_bounty_new", d.name or "?", d.k or 0), Color3.fromHex("#ff5a6e"))
				Sfx.play("warn")
			end
		elseif kind == "bountyk" and type(d) == "table" then
			Map.setBounty(nil)
			Feed.toast(if d.k then Lang.t("an_bounty_by", d.v or "?", d.k) else Lang.t("an_bounty_end", d.v or "?"), Color3.fromHex("#ffd24a"))
		elseif kind == "relic" and type(d) == "table" then
			Map.addRelic(d)
			Feed.toast(Lang.t("an_relic"), Color3.fromHex("#ffb547"))
			Sfx.play("relic")
			relicFx(d)
		elseif kind == "feast" then
			Feed.toast(Lang.t("an_feast"), Color3.fromHex("#ff9a5c"))
			Sfx.play("heal")
		end
	end)
end

-- annonce au départ (une fois, quand la partie commence)
function Anomaly.update()
	if announced or ReplicatedStorage:GetAttribute("Phase") ~= "playing" then
		return
	end
	local key = ReplicatedStorage:GetAttribute("Anomaly")
	local A = key and Config.ANOMALIES[key]
	if not A then
		return
	end
	announced = true
	Banner.flash(A.ico .. " " .. string.upper(Lang.t("an_" .. key)), Lang.t("an_" .. key .. "_d"), 6)
end

return Anomaly

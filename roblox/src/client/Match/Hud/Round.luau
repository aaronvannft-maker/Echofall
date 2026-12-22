--!nonstrict
-- Arène côté joueur, comme le web (src/game.js : onRound, timerInfo, mur de prolongation) :
-- en haut au centre « Manche 2/5 · règle » et le score (mon équipe d'abord) ; bandeaux de début et de fin
-- de manche ; compte à rebours du gel (3, 2, 1, GO !) ; en prolongation, mur violet animé qui se referme
-- vers le centre, cercle sur les cartes ; vue d'ensemble de l'arène tant qu'on n'a pas de corps.
local HttpService = game:GetService("HttpService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local TweenService = game:GetService("TweenService")
local Lang = require(ReplicatedStorage.Shared.Lang)
local Config = require(ReplicatedStorage.Shared.Gen.config)
local W = require(ReplicatedStorage.Shared.Gen.world)
local Scale = require(ReplicatedStorage.Shared.World.Scale)
local Style = require(script.Parent.Parent.Parent.Ui.Style)
local Sfx = require(script.Parent.Parent.Parent.Sfx)
local Net = require(script.Parent.Parent.Net)
local Banner = require(script.Parent.Banner)
local Map = require(script.Parent.Map)

local S = Scale.S
local OT = Config.ARENA_OT
local SEGMENTS = 48 -- pans du mur de prolongation
local WALL_H = 60 -- hauteur du mur (mètres)
local WALL_COLORS = { Color3.fromHex("#9e4dff"), Color3.fromHex("#ff73e6") }
local Round = {}
local player = Players.LocalPlayer
local host, label, value, big
local wall: { BasePart } = {}
local cache = { raw = nil, r = nil }
local otWarned = 0 -- manche pour laquelle la prolongation a été annoncée
local lastCount = -1

local function info()
	local raw = ReplicatedStorage:GetAttribute("Round")
	if raw ~= cache.raw then
		cache.raw = raw
		cache.r = if type(raw) == "string" then HttpService:JSONDecode(raw) else nil
	end
	return cache.r
end

local function myTeam(): number
	local char = player.Character
	local t = char and char:GetAttribute("Team")
	return if t == 2 then 2 else 1
end

-- (mon score, score adverse)
local function scores(r): (number, number)
	local me = myTeam()
	return r.score[me] or 0, r.score[3 - me] or 0
end

local function ruleText(rule: string?): string
	return if rule and rule ~= "normal" then Lang.t("rule_" .. rule) else ""
end

local function onRound(m)
	if type(m) ~= "table" or type(m.score) ~= "table" then
		return
	end
	local my, oth = scores(m)
	if m.done then
		local won = m.win == myTeam()
		local t = if m.win == 0 then Lang.t("ar_tie") elseif won then Lang.t("ar_won") else Lang.t("ar_lost")
		Banner.flash(t, Lang.t(if m.over then "ar_over" else "ar_next", my, oth), 4)
		Sfx.play(if won then "win" else "warn")
	elseif m.start then
		local rule = m.rule or "normal"
		local sub = if rule ~= "normal" then Lang.t("rule_" .. rule) .. " : " .. string.lower(Lang.t("rule_" .. rule .. "_d")) .. " · " else ""
		Banner.flash(Lang.t("ar_round", m.n or 1), sub .. string.format("%d – %d", my, oth), 3.2)
		Sfx.play("warn")
	end
end

local function buildWall()
	local folder = Instance.new("Folder")
	folder.Name = "ArenaZone"
	for i = 1, SEGMENTS do
		local p = Instance.new("Part")
		p.Anchored = true
		p.CanCollide = false
		p.CanQuery = false
		p.CanTouch = false
		p.CastShadow = false
		p.Material = Enum.Material.ForceField
		p.Color = WALL_COLORS[i % 2 + 1]
		p.Transparency = 0.15
		p.Size = Vector3.new(1, WALL_H * S, 0.4)
		p.Parent = folder
		wall[i] = p
	end
	folder.Parent = workspace
end

-- mur au rayon R (mètres), nil : caché
local function placeWall(R: number?)
	if not R then
		if wall[1] and wall[1].Parent and wall[1].Position.Y > -5000 then
			for _, p in wall do
				p.CFrame = CFrame.new(0, -10000, 0)
			end
		end
		return
	end
	local parts, cfs = {}, {}
	local width = 2 * math.pi * R * S / SEGMENTS * 1.04
	for i, p in wall do
		local a = (i - 0.5) / SEGMENTS * math.pi * 2
		local x, z = math.cos(a) * R * S, math.sin(a) * R * S
		p.Size = Vector3.new(width, WALL_H * S, 0.4)
		table.insert(parts, p)
		table.insert(cfs, CFrame.lookAt(Vector3.new(x, WALL_H * S / 2 - 10, z), Vector3.new(0, WALL_H * S / 2 - 10, 0)))
	end
	workspace:BulkMoveTo(parts, cfs, Enum.BulkMoveMode.FireCFrameChanged)
end

function Round.build(gui: ScreenGui)
	host = Instance.new("Frame")
	host.AnchorPoint = Vector2.new(0.5, 0)
	host.Position = UDim2.new(0.5, 0, 0, 12)
	host.Size = UDim2.fromOffset(260, 58)
	host.BackgroundColor3 = Style.C.ink
	host.BackgroundTransparency = 0.3
	host.Visible = false
	Style.corner(host, 10)
	Style.stroke(host, Style.C.ink, 2)
	host.Parent = gui
	label = Style.text(host, "", 15)
	label.Size = UDim2.new(1, 0, 0, 20)
	label.Position = UDim2.fromOffset(0, 4)
	value = Style.text(host, "", 28)
	value.Size = UDim2.new(1, 0, 0, 30)
	value.Position = UDim2.fromOffset(0, 24)
	-- compte à rebours du gel, au centre
	big = Style.text(gui, "", 120, Style.C.gold)
	big.AnchorPoint = Vector2.new(0.5, 0.5)
	big.Position = UDim2.fromScale(0.5, 0.42)
	big.Size = UDim2.fromOffset(400, 140)
	big.Visible = false
	big.ZIndex = 40
	buildWall()
	Net.event("Round").OnClientEvent:Connect(onRound)
end

-- vue d'ensemble de l'arène (pas encore de corps : avant la première manche ou pendant un retour)
local function overview()
	if player.Character then
		return
	end
	local a = os.clock() * 0.12
	local eye = Vector3.new(math.cos(a) * 95, 70, math.sin(a) * 95) * S
	workspace.CurrentCamera.CFrame = CFrame.lookAt(eye, Vector3.new(0, 6 * S, 0))
end

function Round.update()
	local arena = ReplicatedStorage:GetAttribute("Mode") == "arena"
	host.Visible = arena and ReplicatedStorage:GetAttribute("Phase") == "playing" and info() ~= nil
	if not arena then
		return
	end
	if ReplicatedStorage:GetAttribute("Phase") ~= "ending" then
		overview()
	end
	local r = info()
	if not r then
		return
	end
	local now = workspace:GetServerTimeNow()
	local R = W.otRadius(r.ot, now, OT)
	local inOt = R < math.huge
	local rl = ruleText(r.rule)
	label.Text = Lang.t("ar_round_of", r.n or 1, r.max or 1) .. (if inOt then " · " .. Lang.t("ar_ot") elseif rl ~= "" then " · " .. rl else "")
	local my, oth = scores(r)
	value.Text = string.format("%d – %d", my, oth)
	local frozen = now < (r.live or 0)
	local c = if inOt then Color3.fromHex("#c77dff") elseif frozen then Color3.fromHex("#ff9a3d") else Color3.new(1, 1, 1)
	value.TextColor3, label.TextColor3 = c, c
	-- gel : 3, 2, 1, GO !
	local left = (r.live or 0) - now
	local count = if left > 0 then math.ceil(left) elseif left > -0.8 then 0 else -1
	if count ~= lastCount then
		lastCount = count
		big.Visible = count >= 0
		if count >= 0 then
			big.Text = if count == 0 then Lang.t("ar_go") else tostring(count)
			big.TextSize = 170
			TweenService:Create(big, TweenInfo.new(0.35, Enum.EasingStyle.Back), { TextSize = 120 }):Play()
			Sfx.play(if count == 0 then "warn" else "tick")
		end
	end
	-- prolongation : annonce une fois par manche, mur et cercle sur les cartes
	if inOt and otWarned ~= r.n then
		otWarned = r.n
		Banner.flash(Lang.t("ar_ot"), Lang.t("ar_ot_sub"), 3.5)
		Sfx.play("warn")
	end
	placeWall(if inOt then R else nil)
	Map.setZone(if inOt then R else nil)
end

return Round

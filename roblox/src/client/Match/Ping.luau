--!nonstrict
-- Marquage (ping), comme le web (src/game.js : doPing, onPing) : clic molette, la croix gauche ou le bouton ◆
-- marque ce qu'on vise : un ennemi (« Ennemi repéré ! »), un objet au sol (« Butin ici ») ou un endroit
-- (« Allons ici ») jusqu'à 400 m. Les coéquipiers voient la marque à travers les murs avec sa distance,
-- 9 secondes ; un nouveau ping du même joueur remplace le précédent.
local CollectionService = game:GetService("CollectionService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Scale = require(ReplicatedStorage.Shared.World.Scale)
local Lang = require(ReplicatedStorage.Shared.Lang)
local Style = require(script.Parent.Parent.Ui.Style)
local Controls = require(script.Parent.Controls)
local Net = require(script.Parent.Net)
local Sfx = require(script.Parent.Parent.Sfx)

local S = Scale.S
local RANGE = 400 -- mètres
local LOOT_RANGE = 60
local LIFE = 9
local ICONS = { enemy = "⚠", loot = "✦", go = "◆" }
local COLORS = { enemy = Color3.fromHex("#ff4d6d"), loot = Color3.fromHex("#ffcf3d"), go = Color3.fromHex("#7ae7ff") }
local Ping = {}
local player = Players.LocalPlayer
local marks: { [number]: { part: Part, dist: TextLabel, endT: number } } = {}

local function actorModel(inst: Instance): Model?
	local m = inst:FindFirstAncestorOfClass("Model")
	while m and not m:GetAttribute("Actor") do
		m = m.Parent and m.Parent:FindFirstAncestorOfClass("Model")
	end
	return m
end

-- ce que vise la caméra : (genre, position en studs) ou nil
local function aim(): (string?, Vector3?)
	local cam = workspace.CurrentCamera
	local o, f = cam.CFrame.Position, cam.CFrame.LookVector
	local rp = RaycastParams.new()
	rp.FilterType = Enum.RaycastFilterType.Exclude
	rp.FilterDescendantsInstances = { player.Character, cam }
	local res = workspace:Raycast(o, f * RANGE * S, rp)
	local dist = if res then res.Distance else RANGE * S
	if res then
		local m = actorModel(res.Instance)
		local root = m and m:FindFirstChild("HumanoidRootPart") :: BasePart?
		if m and root and m:GetAttribute("Team") ~= (player.Character and player.Character:GetAttribute("Team")) then
			return "enemy", root.Position + Vector3.new(0, 1 * S, 0)
		end
	end
	for _, l in CollectionService:GetTagged("Loot") do
		local p = if l:IsA("Model") then l:GetPivot().Position elseif l:IsA("BasePart") then l.Position else nil
		if p then
			local tc = (p - o):Dot(f)
			if tc > 0 and tc < LOOT_RANGE * S and tc < dist + S and ((o + f * tc) - p).Magnitude < 0.84 * S then
				return "loot", p
			end
		end
	end
	return if res then "go" else nil, if res then res.Position else nil
end

local function show(m)
	local old = marks[m.a]
	if old then
		old.part:Destroy()
	end
	local part = Instance.new("Part")
	part.Anchored, part.CanCollide, part.CanQuery, part.CanTouch = true, false, false, false
	part.Transparency = 1
	part.Size = Vector3.one * 0.2
	part.Position = m.at + Vector3.new(0, 0.8 * S, 0)
	part.Parent = workspace
	local bb = Instance.new("BillboardGui")
	bb.AlwaysOnTop = true
	bb.Size = UDim2.fromOffset(70, 56)
	bb.LightInfluence = 0
	bb.Parent = part
	local color = COLORS[m.k] or Color3.new(1, 1, 1)
	local icon = Style.text(bb, ICONS[m.k] or "◆", 30, color)
	icon.Size = UDim2.new(1, 0, 0, 34)
	local dist = Style.text(bb, "", 14, Color3.new(1, 1, 1))
	dist.Size = UDim2.new(1, 0, 0, 18)
	dist.Position = UDim2.fromOffset(0, 36)
	marks[m.a] = { part = part, dist = dist, endT = os.clock() + LIFE }
end

-- allow() : on peut marquer ; feed(texte, couleur) : ligne dans le fil
function Ping.init(allow: () -> boolean, feed: (string, Color3?) -> ())
	Controls.on("ping", function(down)
		if not down or not allow() then
			return
		end
		local k, at = aim()
		if k and at then
			Net.event("Ping"):FireServer(k, at)
		end
	end)
	Net.event("Ping").OnClientEvent:Connect(function(m)
		if type(m) ~= "table" or typeof(m.at) ~= "Vector3" or not ICONS[m.k] then
			return
		end
		show(m)
		Sfx.play("ui")
		if m.a ~= (player.Character and player.Character:GetAttribute("Actor")) then
			feed(Lang.t("ping_" .. m.k, tostring(m.name)), COLORS[m.k])
		end
	end)
end

function Ping.update()
	local now = os.clock()
	local root = player.Character and player.Character:FindFirstChild("HumanoidRootPart") :: BasePart?
	for id, mk in marks do
		if now > mk.endT then
			mk.part:Destroy()
			marks[id] = nil
		elseif root then
			mk.dist.Text = string.format("%d m", math.floor((mk.part.Position - root.Position).Magnitude / S))
		end
	end
end

return Ping

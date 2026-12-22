--!nonstrict
-- L'Écho côté joueur : quand son personnage devient un Écho (attribut « Echo » = heure de fin), il vole
-- (saut pour monter, accroupi pour descendre), ses éclats sont signalés à travers les murs, et le bandeau
-- affiche le temps restant et les éclats ramassés.
local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local CollectionService = game:GetService("CollectionService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Scale = require(ReplicatedStorage.Shared.World.Scale)
local Controls = require(script.Parent.Controls)
local Sfx = require(script.Parent.Parent.Sfx)
local shardsSeen = 0 -- éclats déjà comptés (son à chaque nouvel éclat)

local S = Scale.S
local SPEED, CLIMB = 13, 9 -- m/s
local EchoClient = {}
local player = Players.LocalPlayer
local lv: LinearVelocity? = nil
local markers: { [Instance]: BillboardGui } = {}

function EchoClient.active(): boolean
	local char = player.Character
	return char ~= nil and char:GetAttribute("Echo") ~= nil
end

-- secondes restantes et éclats ramassés
function EchoClient.status(): (number, number)
	local char = player.Character
	local untilT = char and char:GetAttribute("Echo") or 0
	return math.max(0, untilT - workspace:GetServerTimeNow()), char and char:GetAttribute("Shards") or 0
end

local function stop()
	if lv then
		lv.Attachment0:Destroy()
		lv:Destroy()
		lv = nil
	end
end

local function start(root: BasePart)
	stop()
	Sfx.play("echo")
	local att = Instance.new("Attachment")
	att.Parent = root
	local c = Instance.new("LinearVelocity")
	c.Attachment0 = att
	c.RelativeTo = Enum.ActuatorRelativeTo.World
	c.VelocityConstraintMode = Enum.VelocityConstraintMode.Vector
	c.MaxForce = 1e7
	c.Parent = root
	lv = c
end

local function mark(shard: Instance)
	local char = player.Character
	if not char or shard:GetAttribute("Owner") ~= char:GetAttribute("Actor") or markers[shard] then
		return
	end
	local bb = Instance.new("BillboardGui")
	bb.AlwaysOnTop = true
	bb.Size = UDim2.fromOffset(36, 36)
	bb.LightInfluence = 0
	local t = Instance.new("TextLabel")
	t.BackgroundTransparency = 1
	t.Size = UDim2.fromScale(1, 1)
	t.Text = "◆"
	t.TextScaled = true
	t.TextColor3 = Color3.fromHex("#c06cff")
	t.TextStrokeTransparency = 0.3
	t.Parent = bb
	bb.Adornee = shard :: BasePart
	bb.Parent = shard
	markers[shard] = bb
end

function EchoClient.init()
	CollectionService:GetInstanceAddedSignal("Shard"):Connect(function(s)
		task.wait() -- attributs posés juste après le tag
		mark(s)
	end)
	CollectionService:GetInstanceRemovedSignal("Shard"):Connect(function(s)
		markers[s] = nil
	end)
	RunService.Heartbeat:Connect(function()
		local char = player.Character
		local root = char and char:FindFirstChild("HumanoidRootPart") :: BasePart?
		local hum = char and char:FindFirstChildOfClass("Humanoid")
		if not EchoClient.active() or not root or not hum then
			stop()
			shardsSeen = 0
			return
		end
		local got = char:GetAttribute("Shards") or 0
		if got > shardsSeen then
			Sfx.play("shard")
		end
		shardsSeen = got
		if not lv then
			start(root)
			for _, s in CollectionService:GetTagged("Shard") do
				mark(s)
			end
		end
		local v = hum.MoveDirection * SPEED
		local up = (if Controls.held("jump") then CLIMB else 0) - (if Controls.held("crouch") then CLIMB else 0)
		lv.VectorVelocity = Vector3.new(v.X, up, v.Z) * S
	end)
end

return EchoClient

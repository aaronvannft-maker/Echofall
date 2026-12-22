--!nonstrict
-- Émotes chez le joueur : joue la pose (articulations R15) sur tout personnage qui en lance une, la
-- sienne comprise ; caméra face à son personnage pendant l'émote (comme le web), arrêt dès qu'on bouge,
-- saute ou meurt. Pose de victoire : le gagnant enchaîne les émotes, caméra de face, perso à gauche.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local EmoteData = require(ReplicatedStorage.Shared.Logic.Emotes)
local Net = require(script.Parent.Net)

local Emotes = {}
local S = 3
local player = Players.LocalPlayer
-- articulation animable : Motor6D (avatars classiques) ou AnimationConstraint (personnages R15 récents),
-- toutes deux avec un Transform que l'animateur réécrit à chaque image
type Joint = any
-- base : valeur de l'animation sous la pose ; wrote : ce qu'on a écrit à l'image précédente
local playing: { [Model]: { k: string, t0: number, joints: { [string]: Joint }, base: { [Joint]: CFrame }, wrote: { [Joint]: CFrame } } } = {}
local lastSent = 0
local victory: { t0: number, n: number, yaw: number }? = nil
local ownYaw = 0

-- articulations du web → articulations R15
local JOINTS = {
	["arm-left"] = { "LeftUpperArm", "LeftShoulder" },
	["arm-right"] = { "RightUpperArm", "RightShoulder" },
	["leg-left"] = { "LeftUpperLeg", "LeftHip" },
	["leg-right"] = { "RightUpperLeg", "RightHip" },
	head = { "Head", "Neck" },
	root = { "LowerTorso", "Root" },
}

local function joints(m: Model): { [string]: Joint }
	local out = {}
	for name, path in JOINTS do
		local part = m:FindFirstChild(path[1])
		local j = part and part:FindFirstChild(path[2])
		if j and (j:IsA("Motor6D") or j:IsA("AnimationConstraint")) then
			out[name] = j
		end
	end
	return out
end

-- joue l'émote k sur le personnage m (le sien ou celui d'un autre)
local function start(m: Model, k: string)
	if not EmoteData.valid(k) then
		return
	end
	local prev = playing[m]
	if prev then
		-- enchaînement : on garde la base sous la pose précédente
		playing[m] = { k = k, t0 = os.clock(), joints = prev.joints, base = prev.base, wrote = prev.wrote }
		return
	end
	playing[m] = { k = k, t0 = os.clock(), joints = joints(m), base = {}, wrote = {} }
end

-- valeur de l'animation sous la pose : si personne n'a réécrit l'articulation depuis notre dernière
-- écriture, c'est la base mémorisée (sinon la pose s'ajouterait à elle-même image après image)
local function baseOf(e, j: Joint): CFrame
	local cur = j.Transform
	local w = e.wrote[j]
	if w and cur == w then
		return e.base[j] or CFrame.identity
	end
	e.base[j] = cur
	return cur
end

local function write(e, j: Joint, cf: CFrame)
	j.Transform = cf
	e.wrote[j] = j.Transform
end

local function stop(m: Model)
	local e = playing[m]
	playing[m] = nil
	if e then
		for j, w in e.wrote do
			if j.Parent and j.Transform == w then
				j.Transform = e.base[j] or CFrame.identity
			end
		end
	end
end

-- s'arrête si le personnage bouge, saute, meurt, ou à la fin de l'émote
local function shouldStop(m: Model, e): boolean
	local root = m:FindFirstChild("HumanoidRootPart") :: BasePart?
	local hum = m:FindFirstChildOfClass("Humanoid")
	if not root or not hum or hum.Health <= 0 or m:GetAttribute("Dead") or not m.Parent then
		return true
	end
	if victory and m == player.Character then
		return os.clock() - e.t0 > EmoteData.DEFS[e.k].dur
	end
	local v = root.AssemblyLinearVelocity
	if Vector2.new(v.X, v.Z).Magnitude > 1.2 * S or v.Y > 2 * S then
		return true
	end
	return os.clock() - e.t0 > EmoteData.DEFS[e.k].dur
end

-- après les animations de Roblox (qui réécrivent les articulations avant PreSimulation), avant la
-- physique : la pose remplace (en partie) l'animation
function Emotes.step()
	for m, e in playing do
		if shouldStop(m, e) then
			stop(m)
			continue
		end
		local t = os.clock() - e.t0
		local p = EmoteData.pose(e.k, t, EmoteData.weight(e.k, t))
		for name, a in p.joints do
			local j = e.joints[name]
			if j then
				-- repère du web (personnage tourné d'un demi-tour) → repère R15 : x et z changent de signe
				write(e, j, baseOf(e, j):Lerp(CFrame.Angles(-a[1], a[2], -a[3]), a[4]))
			end
		end
		local root = e.joints.root
		if root then
			write(e, root, CFrame.new(0, p.lift * S, 0) * CFrame.Angles(0, p.ry, -p.rz) * baseOf(e, root))
		end
	end
end
RunService.PreSimulation:Connect(Emotes.step)

Emotes.start = start

-- personnage en train de jouer une émote (clé) ou nil
function Emotes.of(m: Model): string?
	local e = playing[m]
	return e and e.k
end

function Emotes.init()
	Net.event("Emote").OnClientEvent:Connect(function(m, k)
		if typeof(m) == "Instance" and m:IsA("Model") and m ~= player.Character then
			start(m, k)
		end
	end)
end

-- lance une émote pour soi (ok : le joueur peut en faire une maintenant)
function Emotes.play(k: string, ok: boolean)
	local char = player.Character
	if not ok or not char or not EmoteData.valid(k) or os.clock() - lastSent < 1.05 then
		return
	end
	lastSent = os.clock()
	local root = char:FindFirstChild("HumanoidRootPart") :: BasePart?
	if root then
		local look = root.CFrame.LookVector
		ownYaw = math.atan2(-look.X, -look.Z)
	end
	start(char, k)
	Net.event("Emote"):FireServer(k)
end

-- son personnage joue une émote (ou la pose de victoire)
function Emotes.active(): boolean
	local char = player.Character
	return victory ~= nil or (char ~= nil and playing[char] ~= nil)
end

function Emotes.victory()
	local char = player.Character
	local root = char and char:FindFirstChild("HumanoidRootPart") :: BasePart?
	if not root or victory then
		return
	end
	local look = root.CFrame.LookVector
	victory = { t0 = os.clock(), n = 0, yaw = math.atan2(-look.X, -look.Z) }
end

function Emotes.reset()
	victory = nil
	local char = player.Character
	if char then
		stop(char)
	end
end

-- à chaque image, après la caméra de Roblox : caméra face à son personnage, personnage visible pour soi
function Emotes.update()
	local char = player.Character
	local root = char and char:FindFirstChild("HumanoidRootPart") :: BasePart?
	if not root or not Emotes.active() then
		return
	end
	local cam = workspace.CurrentCamera
	local b = root.Position - Vector3.new(0, 1 * S, 0) -- pieds (environ)
	local yaw, dist, height, off
	if victory then
		if not playing[char] then
			victory.n += 1
			start(char, EmoteData.VICTORY[(victory.n - 1) % #EmoteData.VICTORY + 1])
		end
		local tt = os.clock() - victory.t0
		local e = 1 - (1 - math.min(1, tt / 1.6)) ^ 3
		yaw = victory.yaw + math.sin(tt * 0.35) * 0.4
		dist = 8 + (5.4 - 8) * e
		height = 3.2 + (1.7 - 3.2) * e
		off = if cam.ViewportSize.X > cam.ViewportSize.Y then 1.5 else 0
	else
		local e = playing[char]
		local tt = if e then os.clock() - e.t0 else 0
		yaw = ownYaw + math.sin(tt * 0.5) * 0.25
		dist, height, off = 5.2, 1.6, 0
	end
	local front = Vector3.new(-math.sin(yaw), 0, -math.cos(yaw))
	local right = Vector3.new(math.cos(yaw), 0, -math.sin(yaw))
	cam.CFrame = CFrame.lookAt(b + front * dist * S + Vector3.new(0, height * S, 0), b + right * off * S + Vector3.new(0, 1.05 * S, 0))
	for _, d in char:GetDescendants() do
		if d:IsA("BasePart") or d:IsA("Decal") then
			d.LocalTransparencyModifier = if d.Name == "HumanoidRootPart" then 1 else 0
		end
	end
end

return Emotes

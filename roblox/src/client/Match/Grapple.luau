--!nonstrict
-- Ancre (grappin), comme le web (src/game.js et src/physics.js : startGrapple, mode « grapple ») : [F], LB
-- ou le bouton ⚓ lance l'ancre vers la surface visée (60 m au plus) ; on est tiré vers elle à 30 m/s, en
-- montant un peu, jusqu'à 2,2 m du point, 1,8 s au plus, ou un saut (petit rebond) ; un nouvel appui lâche.
-- 2 charges, une revient toutes les 9 s (illimitées avec la règle d'arène « Ancre seulement »).
-- La corde est dessinée pour tout le monde d'après l'attribut « Gp » du personnage (posé par le serveur).
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local HttpService = game:GetService("HttpService")
local Config = require(ReplicatedStorage.Shared.Data.Config)
local Scale = require(ReplicatedStorage.Shared.World.Scale)
local Lang = require(ReplicatedStorage.Shared.Lang)
local Controls = require(script.Parent.Controls)
local Net = require(script.Parent.Net)
local Sfx = require(script.Parent.Parent.Sfx)

local S = Scale.S
local G = Config.GRAPPLE
local ROPE_COLOR = Color3.fromHex("#9ff6ff")
local Grapple = {}
local player = Players.LocalPlayer
local charges = G.charges
local rech = 0
local hook: Vector3? = nil -- point d'ancrage (studs)
local hookT = 0
local vel = Vector3.zero -- m/s
local lv: LinearVelocity? = nil
local ropes: { [Model]: { beam: Beam, a0: Attachment, a1: Attachment, anchor: Part } } = {}
local allowed: () -> boolean = function()
	return false
end
local toast: (string) -> () = function() end

local function unlimited(): boolean
	local raw = ReplicatedStorage:GetAttribute("Round")
	if ReplicatedStorage:GetAttribute("Mode") ~= "arena" or type(raw) ~= "string" then
		return false
	end
	local ok, r = pcall(HttpService.JSONDecode, HttpService, raw)
	return ok and type(r) == "table" and r.rule == "anchor"
end

local function myRoot(): BasePart?
	local char = player.Character
	return char and char:FindFirstChild("HumanoidRootPart") :: BasePart?
end

local function release(jump: boolean)
	if not hook then
		return
	end
	hook = nil
	if lv then
		lv.Attachment0:Destroy()
		lv:Destroy()
		lv = nil
	end
	local root = myRoot()
	if root then
		local vy = if jump then math.max(vel.Y, 0) + 5 else math.min(vel.Y, 6)
		root.AssemblyLinearVelocity = Vector3.new(vel.X, vy, vel.Z) * S
	end
	Net.event("Grapple"):FireServer(nil)
end

local function fire()
	local root = myRoot()
	local cam = workspace.CurrentCamera
	if not root then
		return
	end
	local rp = RaycastParams.new()
	rp.FilterType = Enum.RaycastFilterType.Exclude
	rp.FilterDescendantsInstances = { player.Character, cam }
	rp.IgnoreWater = true
	local res = workspace:Raycast(cam.CFrame.Position, cam.CFrame.LookVector * G.range * S, rp)
	if not res then
		toast(Lang.t("gr_none", G.range))
		return
	end
	if not unlimited() then
		charges -= 1
	end
	hook, hookT = res.Position, 0
	vel = root.AssemblyLinearVelocity / S
	local hum = player.Character:FindFirstChildOfClass("Humanoid")
	if hum then
		hum:ChangeState(Enum.HumanoidStateType.Freefall)
	end
	local att = Instance.new("Attachment")
	att.Parent = root
	local c = Instance.new("LinearVelocity")
	c.Attachment0 = att
	c.RelativeTo = Enum.ActuatorRelativeTo.World
	c.VelocityConstraintMode = Enum.VelocityConstraintMode.Vector
	c.MaxForce = 1e7
	c.VectorVelocity = vel * S
	c.Parent = root
	lv = c
	Sfx.play("grapple")
	Net.event("Grapple"):FireServer(hook)
end

-- état pour l'affichage : charges, recharge (0 à 1), illimitée
function Grapple.status(): (number, number, boolean)
	return charges, rech / G.recharge, unlimited()
end

function Grapple.active(): boolean
	return hook ~= nil
end

-- allow() : l'ancre est utilisable (à pied, en vie) ; say(texte) : petite notification
function Grapple.init(allow: () -> boolean, say: (string) -> ())
	allowed, toast = allow, say
	Controls.on("grapple", function(down)
		if not down then
			return
		end
		if hook then
			release(false)
		elseif allowed() then
			if charges > 0 or unlimited() then
				fire()
			end
		end
	end)
	Controls.on("jump", function(down)
		if down and hook and hookT > 0.15 then
			release(true)
		end
	end)
	player.CharacterAdded:Connect(function()
		hook, lv = nil, nil
		charges, rech = G.charges, 0
	end)
end

-- cordes de tous les personnages (attribut « Gp » : point d'ancrage en studs)
local function drawRopes()
	for _, m in workspace:GetChildren() do
		if not m:IsA("Model") or not m:GetAttribute("Actor") then
			continue
		end
		local gp = m:GetAttribute("Gp")
		local r = ropes[m]
		if m == player.Character and hook then
			gp = hook -- le mien : tout de suite, sans attendre le serveur
		end
		if typeof(gp) == "Vector3" and not m:GetAttribute("Dead") then
			if not r then
				local hand = m:FindFirstChild("RightHand") or m:FindFirstChild("HumanoidRootPart")
				if not hand then
					continue
				end
				local anchor = Instance.new("Part")
				anchor.Anchored, anchor.CanCollide, anchor.CanQuery, anchor.CanTouch = true, false, false, false
				anchor.Transparency = 1
				anchor.Size = Vector3.one * 0.2
				anchor.Parent = workspace
				local a0, a1 = Instance.new("Attachment"), Instance.new("Attachment")
				a0.Parent, a1.Parent = hand, anchor
				local beam = Instance.new("Beam")
				beam.Attachment0, beam.Attachment1 = a0, a1
				beam.Color = ColorSequence.new(ROPE_COLOR)
				beam.Width0, beam.Width1 = 0.18, 0.12
				beam.LightEmission = 0.8
				beam.FaceCamera = true
				beam.Segments = 1
				beam.Parent = anchor
				r = { beam = beam, a0 = a0, a1 = a1, anchor = anchor }
				ropes[m] = r
			end
			r.anchor.Position = gp
		elseif r then
			r.anchor:Destroy()
			r.a0:Destroy()
			ropes[m] = nil
		end
	end
	for m, r in ropes do
		if not m.Parent then
			r.anchor:Destroy()
			ropes[m] = nil
		end
	end
end

function Grapple.update(dt: number)
	if charges < G.charges then
		rech += dt
		if rech >= G.recharge then
			rech = 0
			charges += 1
		end
	end
	if unlimited() then
		charges, rech = G.charges, 0
	end
	if hook then
		local root = myRoot()
		hookT += dt
		if not root or not allowed() then
			release(false)
		else
			local d = (hook - root.Position) / S -- centre du corps ≈ pieds + 1 m, comme le web
			local dist = d.Magnitude
			if dist < 2.2 or hookT > G.maxTime then
				release(false)
			else
				local k = math.min(1, 9 * dt)
				local want = d / dist * G.speed + Vector3.new(0, 2, 0)
				vel += (want - vel) * k
				if lv then
					lv.VectorVelocity = vel * S
				end
			end
		end
	end
	drawRopes()
end

return Grapple

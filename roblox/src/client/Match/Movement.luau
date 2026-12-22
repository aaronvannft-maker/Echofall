--!nonstrict
-- Déplacements à pied du joueur, comme le web (src/physics.js : stepBody) : marche 5,4 m/s, sprint 8,2 m/s
-- vers l'avant ([MAJ], L3, ou automatique au doigt en poussant loin vers l'avant), accroupi 2,9 m/s
-- ([C], [CTRL], B : caméra plus basse), glissade en s'accroupissant lancé (au moins 11,5 m/s, freinée peu
-- à peu, finie sous 4 m/s ou après 0,95 s). Vitesse × l'arme en main, × 0,62 en visée, × 0,5 pendant un soin,
-- × l'attribut SpeedK du personnage (adrénaline).
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local UserInputService = game:GetService("UserInputService")
local Config = require(ReplicatedStorage.Shared.Data.Config)
local Scale = require(ReplicatedStorage.Shared.World.Scale)
local Controls = require(script.Parent.Controls)
local Sfx = require(script.Parent.Parent.Sfx)
local Settings = require(script.Parent.Parent.Settings)

local S = Scale.S
local P = Config.P
local SLIDE_MIN = 6.5 -- m/s pour lancer une glissade
local Movement = {}
local player = Players.LocalPlayer
local crouch = false
local slide = 0 -- secondes de glissade restantes
local slideVel = Vector3.zero -- m/s, horizontale
local lv: LinearVelocity? = nil
local touchOnly = UserInputService.TouchEnabled and not UserInputService.KeyboardEnabled
-- accroupi et course « en bascule » (paramètres) : un appui allume, le suivant éteint
local latch = { crouch = false, sprint = false }
for _, action in { "crouch", "sprint" } do
	Controls.on(action, function(down)
		if down and Settings.get(action .. "Toggle") then
			latch[action] = not latch[action]
		end
	end)
end

local function wants(action: string): boolean
	return if Settings.get(action .. "Toggle") then latch[action] else Controls.held(action)
end

local function stopSlide()
	slide = 0
	if lv then
		lv.Attachment0:Destroy()
		lv:Destroy()
		lv = nil
	end
end

local function startSlide(root: BasePart, v: Vector3)
	local hs = v.Magnitude
	slide = P.slideTime
	slideVel = v * (math.max(P.slideBoost, hs) / hs)
	local att = Instance.new("Attachment")
	att.Parent = root
	local c = Instance.new("LinearVelocity")
	c.Attachment0 = att
	c.RelativeTo = Enum.ActuatorRelativeTo.World
	c.VelocityConstraintMode = Enum.VelocityConstraintMode.Plane
	c.PrimaryTangentAxis = Vector3.xAxis
	c.SecondaryTangentAxis = Vector3.zAxis
	c.MaxForce = 1e6
	c.PlaneVelocity = Vector2.new(slideVel.X, slideVel.Z) * S
	c.Parent = root
	lv = c
	Sfx.play("slide")
end

function Movement.crouching(): boolean
	return crouch
end

-- ctx : { on (le joueur marche et contrôle son personnage), ads, using, move (facteur de l'arme) }
function Movement.update(dt: number, ctx)
	local char = player.Character
	local hum = char and char:FindFirstChildOfClass("Humanoid")
	local root = char and char:FindFirstChild("HumanoidRootPart") :: BasePart?
	if not hum or not root then
		return
	end
	if not ctx.on then
		latch.crouch, latch.sprint = false, false
		if crouch or slide > 0 then
			crouch = false
			stopSlide()
			hum.CameraOffset = Vector3.zero
		end
		return
	end
	local mv = hum.MoveDirection
	local look = workspace.CurrentCamera.CFrame.LookVector
	local flat = Vector3.new(look.X, 0, look.Z)
	local fwd = if flat.Magnitude > 0.01 and mv.Magnitude > 0.01 then mv.Unit:Dot(flat.Unit) * mv.Magnitude else 0
	local onGround = hum.FloorMaterial ~= Enum.Material.Air
	local v = root.AssemblyLinearVelocity / S
	local hv = Vector3.new(v.X, 0, v.Z)
	local wantCrouch = wants("crouch")
	-- glissade : s'accroupir en courant vite au sol
	if wantCrouch and not crouch and onGround and hv.Magnitude > SLIDE_MIN and slide <= 0 then
		startSlide(root, hv)
	end
	crouch = wantCrouch
	if slide > 0 then
		slide -= dt
		slideVel *= math.exp(-1.1 * dt)
		slideVel += Vector3.new(mv.X, 0, mv.Z) * 3 * dt
		if not crouch or slideVel.Magnitude < 4 or slide <= 0 then
			stopSlide()
		elseif lv then
			lv.PlaneVelocity = Vector2.new(slideVel.X, slideVel.Z) * S
		end
	end
	if fwd <= 0.2 then
		latch.sprint = false -- la course en bascule s'arrête avec le joueur
	end
	local sprint = (wants("sprint") or ((touchOnly or Settings.get("autoSprint")) and fwd > 0.7)) and fwd > 0.2 and not ctx.ads
	local speed = if crouch then P.crouch elseif sprint then P.sprint else P.walk
	speed *= (ctx.move or 1) * (if ctx.ads then 0.62 else 1) * (if ctx.using then 0.5 else 1) * (char:GetAttribute("SpeedK") or 1)
	hum.WalkSpeed = speed * S
	-- caméra : à hauteur des yeux accroupi (1,0 m au lieu de 1,62 m)
	local want = if crouch then Vector3.new(0, (P.crouchEye - P.eye) * S, 0) else Vector3.zero
	hum.CameraOffset = hum.CameraOffset:Lerp(want, math.min(1, dt * 12))
end

return Movement

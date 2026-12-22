--!nonstrict
-- Conduite de son propre véhicule, comme updateDriving du web : entrées (déplacement, saut / accroupi pour
-- l'hélicoptère, la vue oriente l'hélicoptère), physique du web (stepVehicle) dans le monde du conducteur,
-- plaques turbo, chocs et atterrissages, dérapages, renversement des adversaires, personnage assis à sa place,
-- caméra de poursuite, position envoyée au serveur 20 fois par seconde.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local V = require(ReplicatedStorage.Shared.Gen.vehicles)
local Controls = require(script.Parent.Parent.Controls)
local Net = require(script.Parent.Parent.Net)
local Sfx = require(script.Parent.Parent.Parent.Sfx)
local Fx = require(script.Parent.Parent.Fx)

local Drive = {}
local S = 3
local SEND = 1 / 20
local player = Players.LocalPlayer
local controls = nil
local focus: BasePart? = nil
local sendT = 0
local ramT: { [number]: number } = {}
local ramScan = 0
local skidT = 0
local lastPad = nil
local prev = nil

local function moveVector(): Vector3
	if not controls then
		local ok, pm = pcall(function()
			return require(player:WaitForChild("PlayerScripts"):WaitForChild("PlayerModule"))
		end)
		if ok and pm then
			controls = pm:GetControls()
		end
	end
	return controls and controls:GetMoveVector() or Vector3.zero
end

local function humanoid(): (Humanoid?, BasePart?)
	local char = player.Character
	return char and char:FindFirstChildOfClass("Humanoid"), char and char:FindFirstChild("HumanoidRootPart")
end

local function padAt(pads, vw, x: number, z: number)
	for _, p in pads do
		local h = vw.hexes[p.hex + 1]
		if h and h.state == "gone" then
			continue
		end
		local dx, dz = x - p.x, z - p.z
		local c, s = math.cos(p.ry), math.sin(p.ry)
		local lx, lz = dx * c - dz * s, dx * s + dz * c
		if math.abs(lx) < 2.2 and math.abs(lz) < 3.8 then
			return p
		end
	end
	return nil
end

-- le personnage passe en « conducteur » : assis (debout sur le bateau), sans saut, sans collisions
local function seatCharacter(v, on: boolean)
	local hum = humanoid()
	local char = player.Character
	if not hum or not char then
		return
	end
	hum:SetStateEnabled(Enum.HumanoidStateType.Jumping, not on)
	hum.AutoRotate = not on
	if on then
		hum.Sit = V.VEH[v.k].sit
		hum.PlatformStand = not V.VEH[v.k].sit
	else
		hum.Sit = false
		hum.PlatformStand = false
	end
	for _, d in char:GetDescendants() do
		if d:IsA("BasePart") then
			d.CollisionGroup = if on then "Driving" else "Default"
		end
	end
end

function Drive.begin(v)
	v.spd, v.vx, v.vy, v.vz = 0, 0, 0, 0
	v.air = false
	v.boost = 0
	v.rotor = v.rotor or 0
	prev = nil
	lastPad = nil
	seatCharacter(v, true)
	if not focus then
		local f = Instance.new("Part")
		f.Name = "VehCam"
		f.Transparency = 1
		f.Anchored = true
		f.CanCollide = false
		f.CanQuery = false
		f.CanTouch = false
		f.Size = Vector3.new(0.2, 0.2, 0.2)
		f.Parent = workspace
		focus = f
	end
	local cam = workspace.CurrentCamera
	local d = V.VEH[v.k].cam * S
	player.CameraMinZoomDistance = d * 0.6
	player.CameraMaxZoomDistance = d * 1.6
	cam.CameraSubject = focus
	Sfx.play("ui")
end

-- sortie : à côté du véhicule (exitPos du web) ; send = prévenir le serveur et garer le véhicule
function Drive.finish(v, vw, send: boolean)
	seatCharacter(v, false)
	local hum, root = humanoid()
	if root and vw then
		local p = V.exitPos(vw, v)
		root.CFrame = CFrame.new(p.x * S, p.y * S + 3, p.z * S) * CFrame.Angles(0, v.yaw, 0)
		root.AssemblyLinearVelocity = Vector3.new(-math.sin(v.yaw), 0, -math.cos(v.yaw)) * (v.spd or 0) * 0.3 * S
	end
	if hum then
		workspace.CurrentCamera.CameraSubject = hum
	end
	if send and vw then
		local ry: number? = V.restY(vw, v)
		local y = if ry ~= nil and ry > -math.huge then math.min(v.y, ry :: number) else v.y
		Net.event("VehReq"):FireServer("exit", v.id, v.x, y, v.z, v.yaw)
		v.y = y
	end
	v.spd = 0
	v.pitch, v.roll = 0, 0
end

-- renverser un adversaire (comme le web : au-delà de 9 m/s, une fois par seconde au plus par cible)
local function ramCheck(v, me: number?)
	local spd = math.abs(v.spd)
	if spd <= 9 or v.k == "heli" then
		return
	end
	local myTeam = player.Character and player.Character:GetAttribute("Team")
	local now = os.clock()
	for _, m in workspace:GetChildren() do
		local id = m:IsA("Model") and m:GetAttribute("Actor")
		if not id or id == me or m:GetAttribute("Dead") or m:GetAttribute("Veh") or m:GetAttribute("Team") == myTeam then
			continue
		end
		local r = m:FindFirstChild("HumanoidRootPart")
		if not r then
			continue
		end
		local p = r.Position / S
		if math.sqrt((p.X - v.x) ^ 2 + (p.Z - v.z) ^ 2) < V.VEH[v.k].r + 1.1 and math.abs(p.Y - 1 - v.y) < 2.2 and now - (ramT[id] or -9) > 0.9 then
			ramT[id] = now
			Net.event("VehReq"):FireServer("ram", id, math.floor(spd + 0.5))
			v.spd *= 0.75
			Sfx.play("hit")
		end
	end
end

-- une image de conduite ; block = menus ouverts (pas d'entrée)
function Drive.step(v, vw, pads, dt: number, block: boolean)
	dt = math.min(dt, 0.05)
	local mv = if block then Vector3.zero else moveVector()
	local hum, root = humanoid()
	local cam = workspace.CurrentCamera
	local look = cam.CFrame.LookVector
	local inp = {
		thr = -mv.Z,
		steer = mv.X,
		up = not block and (Controls.held("jump") or (hum ~= nil and hum.Jump)),
		down = not block and Controls.held("crouch"),
		aimYaw = if block then v.yaw else math.atan2(-look.X, -look.Z),
		piloted = true,
	}
	if hum and hum.Jump then
		hum.Jump = false
	end
	-- plaque turbo
	if v.k == "car" and not v.air and not (v.boost > 0.3) then
		local pad = padAt(pads, vw, v.x, v.z)
		if pad and pad ~= lastPad then
			v.boost = 1.6
			v.spd = math.max(v.spd, 18)
			Sfx.play("boost")
			Fx.shake = math.max(Fx.shake, 0.4)
		end
		lastPad = pad
	elseif v.k == "car" then
		lastPad = padAt(pads, vw, v.x, v.z)
	end
	local px, pz, pyaw = v.x, v.z, v.yaw
	local ev = V.stepVehicle(vw, v, inp, dt)
	local at = Vector3.new(v.x, v.y, v.z) * S
	if ev.hit and ev.hit > 7 then
		Sfx.play("land", at)
		Fx.shake = math.min(0.6, Fx.shake + ev.hit * 0.02)
	end
	if ev.land and ev.land > 8 then
		Sfx.play("land", at)
	end
	if ev.splash and ev.splash > 4 then
		Sfx.play("land", at, 0.6)
	end
	-- dérapage : virage serré, freinage fort ou turbo
	if v.k == "car" and dt > 0 then
		local fx, fz = -math.sin(v.yaw), -math.cos(v.yaw)
		local sp = ((v.x - px) * fx + (v.z - pz) * fz) / dt
		local yr = (v.yaw - pyaw) / dt
		local acc = if prev then (math.abs(sp) - math.abs(prev)) / dt else 0
		prev = sp
		local skid = not v.air and math.abs(sp) > 6 and (math.abs(yr * sp) > 16 or acc < -16 or v.boost > 1.2)
		skidT -= dt
		if skid and skidT <= 0 then
			skidT = 0.22
			Sfx.play("skid", at)
		end
	end
	-- le personnage à sa place
	if root then
		local sp = V.seatPos(v)
		root.CFrame = CFrame.new(sp.x * S, sp.y * S + 2.2, sp.z * S) * CFrame.fromEulerAnglesYXZ(v.pitch or 0, v.yaw, v.roll or 0)
		root.AssemblyLinearVelocity = Vector3.new(v.x - px, 0, v.z - pz) * (S / math.max(dt, 1e-3))
		root.AssemblyAngularVelocity = Vector3.zero
		if hum and V.VEH[v.k].sit and not hum.Sit then
			hum.Sit = true
		end
	end
	if focus then
		focus.CFrame = CFrame.new((Vector3.new(v.x, v.y + V.VEH[v.k].camY, v.z)) * S)
	end
	-- renversements (dix fois par seconde)
	ramScan -= dt
	if ramScan <= 0 then
		ramScan = 0.1
		ramCheck(v, player.Character and player.Character:GetAttribute("Actor"))
	end
	sendT -= dt
	if sendT <= 0 then
		sendT = SEND
		Net.event("VehState"):FireServer(v.id, v.x, v.y, v.z, v.yaw, v.pitch or 0, v.roll or 0)
	end
end

return Drive

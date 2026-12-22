--!nonstrict
-- Largage côté joueur, avec la physique du web (src/physics.js) :
-- vaisseau qui traverse la carte (copie locale), caméra de poursuite à bord, saut ([ESPACE], A ou bouton) ;
-- chute libre (vitesse verticale vers -42 m/s, 20 m/s à l'horizontale), planeur à 55 m du sol ou sur
-- un nouveau saut (descente -4,5 m/s, 13 m/s + 3 vers l'avant, piqué à -16 m/s accroupi), puis atterrissage.
-- Les planeurs des autres sont dessinés d'après l'attribut « Drop » de leur personnage.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local Config = require(ReplicatedStorage.Shared.Data.Config)
local Scale = require(ReplicatedStorage.Shared.World.Scale)
local Lang = require(ReplicatedStorage.Shared.Lang)
local Style = require(script.Parent.Parent.Ui.Style)
local Net = require(script.Parent.Net)
local Controls = require(script.Parent.Controls)
local Sfx = require(script.Parent.Parent.Sfx)

local S = Scale.S
local FALL_VY, FALL_ACC, FALL_H = -42, 30, 20
local GLIDE_VY, DIVE_VY, GLIDE_H, GLIDE_FWD, GLIDE_AT = -4.5, -16, 13, 3, 55
local DropClient = {}
local player = Players.LocalPlayer
local ship: Model? = nil
local jumpButton: GuiObject? = nil
local mode: string? = nil -- nil | "ship" | "fall" | "glide"
local modeT = 0
local lv: LinearVelocity? = nil
local vel = Vector3.zero -- m/s

local function path()
	local a = ReplicatedStorage:GetAttribute("ShipX0")
	if a == nil then
		return nil
	end
	return {
		x0 = a,
		z0 = ReplicatedStorage:GetAttribute("ShipZ0"),
		dx = ReplicatedStorage:GetAttribute("ShipDX"),
		dz = ReplicatedStorage:GetAttribute("ShipDZ"),
		len = ReplicatedStorage:GetAttribute("ShipLen"),
		start = ReplicatedStorage:GetAttribute("ShipStart"),
	}
end

-- position du vaisseau (studs) et sa direction
function DropClient.shipCFrame(): CFrame?
	local p = path()
	if not p then
		return nil
	end
	local d = math.clamp((workspace:GetServerTimeNow() - p.start) * Config.SHIP.speed, 0, p.len)
	local pos = Vector3.new(p.x0 + p.dx * d, Config.SHIP.y, p.z0 + p.dz * d) * S
	return CFrame.lookAt(pos, pos + Vector3.new(p.dx, 0, p.dz))
end

function DropClient.mode(): string?
	return mode
end

local function myRoot(): BasePart?
	local char = player.Character
	return char and char:FindFirstChild("HumanoidRootPart") :: BasePart?
end

local function groundDistance(root: BasePart, maxD: number): number?
	local rp = RaycastParams.new()
	rp.FilterType = Enum.RaycastFilterType.Exclude
	rp.FilterDescendantsInstances = { player.Character, workspace.CurrentCamera }
	local res = workspace:Raycast(root.Position, Vector3.new(0, -maxD, 0), rp)
	return if res then res.Distance else nil
end

local function stopController()
	if lv then
		lv.Attachment0:Destroy()
		lv:Destroy()
		lv = nil
	end
end

local function startController(root: BasePart)
	stopController()
	local att = Instance.new("Attachment")
	att.Name = "DropAtt"
	att.Parent = root
	local c = Instance.new("LinearVelocity")
	c.Attachment0 = att
	c.RelativeTo = Enum.ActuatorRelativeTo.World
	c.VelocityConstraintMode = Enum.VelocityConstraintMode.Vector
	c.MaxForce = 1e7
	c.VectorVelocity = Vector3.zero
	c.Parent = root
	lv = c
	vel = Vector3.new(0, -8, 0)
end

local function approach(v: number, target: number, rate: number): number
	return if v < target then math.min(target, v + rate) else math.max(target, v - rate)
end

local function setMode(m: string?)
	if m == mode then
		return
	end
	local was = mode
	mode = m
	modeT = os.clock()
	if m == "fall" then
		Sfx.play("eject")
	elseif m == "glide" then
		Sfx.play("glide")
	elseif m == nil and (was == "fall" or was == "glide") then
		Sfx.play("land")
	end
	local root = myRoot()
	if m == "fall" and root then
		startController(root)
	elseif m == "glide" then
		Net.event("Drop"):FireServer("glide")
	elseif m == nil then
		stopController()
	end
end

local function step(dt: number)
	local root = myRoot()
	local char = player.Character
	local hum = char and char:FindFirstChildOfClass("Humanoid")
	if not root or not hum or not lv then
		return
	end
	local move = hum.MoveDirection
	local look = workspace.CurrentCamera.CFrame.LookVector
	local flat = Vector3.new(look.X, 0, look.Z)
	flat = if flat.Magnitude > 0.01 then flat.Unit else Vector3.zero
	local ground = groundDistance(root, GLIDE_AT * S)
	if mode == "fall" then
		vel = Vector3.new(move.X * FALL_H, approach(vel.Y, FALL_VY, FALL_ACC * dt), move.Z * FALL_H)
		if ground then
			setMode("glide")
		end
	elseif mode == "glide" then
		local target = if Controls.held("crouch") then DIVE_VY else GLIDE_VY
		local h = move * GLIDE_H + flat * GLIDE_FWD
		vel = Vector3.new(h.X, approach(vel.Y, target, 20 * dt), h.Z)
	end
	lv.VectorVelocity = vel * S
	-- posé au sol : on rend la main à la marche normale
	if ground and ground < hum.HipHeight + root.Size.Y / 2 + 1.2 and os.clock() - modeT > 0.3 then
		setMode(nil)
		Net.event("Drop"):FireServer("land")
	end
end

-- planeur simple (aile violette à bord lumineux) au-dessus d'un personnage
local function glider(char: Model): Model
	local m = Instance.new("Model")
	m.Name = "Glider"
	local root = char:FindFirstChild("HumanoidRootPart") :: BasePart
	local function piece(size: Vector3, cf: CFrame, color: Color3, mat: Enum.Material)
		local p = Instance.new("Part")
		p.Size = size
		p.Color = color
		p.Material = mat
		p.CanCollide = false
		p.CanQuery = false
		p.CanTouch = false
		p.Massless = true
		p.CFrame = root.CFrame * cf
		p.Parent = m
		local w = Instance.new("WeldConstraint")
		w.Part0, w.Part1 = root, p
		w.Parent = p
	end
	piece(Vector3.new(11, 0.25, 3.2), CFrame.new(0, 5.2, 0.2), Color3.fromHex("#5c3eb2"), Enum.Material.SmoothPlastic)
	piece(Vector3.new(11.2, 0.3, 0.35), CFrame.new(0, 5.25, -1.4), Color3.fromHex("#6fdcff"), Enum.Material.Neon)
	piece(Vector3.new(0.15, 3.4, 0.15), CFrame.new(-1.6, 3.4, 0) * CFrame.Angles(0, 0, -0.35), Color3.fromHex("#170a33"), Enum.Material.Metal)
	piece(Vector3.new(0.15, 3.4, 0.15), CFrame.new(1.6, 3.4, 0) * CFrame.Angles(0, 0, 0.35), Color3.fromHex("#170a33"), Enum.Material.Metal)
	m.Parent = char
	return m
end

local function watch(char: Model)
	local function refresh()
		local g = char:FindFirstChild("Glider")
		local glide = char:GetAttribute("Drop") == "glide"
		if glide and not g and char:FindFirstChild("HumanoidRootPart") then
			glider(char)
		elseif not glide and g then
			g:Destroy()
		end
	end
	char:GetAttributeChangedSignal("Drop"):Connect(refresh)
	refresh()
end

function DropClient.init(gui: ScreenGui)
	local mode0 = ReplicatedStorage:GetAttribute("Mode")
	local shipTpl = if mode0 == "arena" or mode0 == "sandbox" then nil else ReplicatedStorage:WaitForChild("Ship", 30)
	if shipTpl then
		ship = shipTpl:Clone()
		ship.Parent = workspace
	end
	local face, holder = Style.button(gui, Lang.t("jump"), "primary", UDim2.fromOffset(220, 64), 28)
	holder.AnchorPoint = Vector2.new(0.5, 1)
	holder.Position = UDim2.new(0.5, 0, 1, -120)
	holder.Visible = false
	face.Activated:Connect(function()
		Net.event("Drop"):FireServer("jump")
	end)
	jumpButton = holder
	Controls.on("jump", function(down)
		if not down then
			return
		end
		if mode == "ship" then
			Net.event("Drop"):FireServer("jump")
		elseif mode == "fall" and os.clock() - modeT > 0.4 then
			setMode("glide")
		end
	end)
	-- état d'après le serveur : à bord, puis éjecté (chute)
	local function follow(char: Model)
		local function sync()
			local d = char:GetAttribute("Drop")
			if d == "ship" then
				setMode("ship")
			elseif d == "fall" and mode ~= "fall" and mode ~= "glide" then
				task.wait() -- le serveur vient de nous placer sous le vaisseau (ou en hauteur : bac à sable)
				setMode("fall")
			elseif d == nil and mode ~= nil then
				setMode(nil)
			end
		end
		char:GetAttributeChangedSignal("Drop"):Connect(sync)
		sync()
	end
	if player.Character then
		follow(player.Character)
	end
	player.CharacterAdded:Connect(follow)
	for _, p in Players:GetPlayers() do
		if p.Character then
			watch(p.Character)
		end
		p.CharacterAdded:Connect(watch)
	end
	Players.PlayerAdded:Connect(function(p)
		p.CharacterAdded:Connect(watch)
	end)
	workspace.ChildAdded:Connect(function(c)
		if c:IsA("Model") and c:GetAttribute("Actor") and not Players:GetPlayerFromCharacter(c) then
			watch(c)
		end
	end)
	RunService.Heartbeat:Connect(function(dt)
		if mode == "fall" or mode == "glide" then
			step(dt)
		end
	end)
end

-- à chaque image : vaisseau, caméra à bord, bouton de saut
function DropClient.update()
	local cf = DropClient.shipCFrame()
	if ship and cf then
		ship:PivotTo(cf)
	end
	if jumpButton then
		jumpButton.Visible = mode == "ship"
	end
	local cam = workspace.CurrentCamera
	if mode == "ship" and cf then
		cam.CameraType = Enum.CameraType.Scriptable
		local orbit = os.clock() * 0.08
		local back = (cf.LookVector * -math.cos(orbit) + cf.RightVector * math.sin(orbit) * 0.5) * 70 * S
		cam.CFrame = CFrame.lookAt(cf.Position + back + Vector3.new(0, 24 * S, 0), cf.Position + cf.LookVector * 15 * S)
	elseif cam.CameraType == Enum.CameraType.Scriptable then
		cam.CameraType = Enum.CameraType.Custom
	end
end

return DropClient

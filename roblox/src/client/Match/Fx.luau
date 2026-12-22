--!nonstrict
-- Effets visibles de la partie : traînées de balles (les siennes et celles des autres), grenades en vol
-- rejouées à partir du lancer, explosions, projection de l'onde de choc, chiffres de dégâts.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local TweenService = game:GetService("TweenService")
local Debris = game:GetService("Debris")
local Ballistics = require(ReplicatedStorage.Shared.Logic.Ballistics)
local Rarity = require(ReplicatedStorage.Shared.Logic.Rarity)
local Scale = require(ReplicatedStorage.Shared.World.Scale)
local Net = require(script.Parent.Net)
local Sfx = require(script.Parent.Parent.Sfx)

local S = Scale.S
local Fx = {}
local folder = Instance.new("Folder")
folder.Name = "MatchFx"
folder.Parent = workspace

local function neon(size: Vector3, color: Color3, cf: CFrame, transparency: number?): Part
	local p = Instance.new("Part")
	p.Anchored = true
	p.CanCollide = false
	p.CanQuery = false
	p.CanTouch = false
	p.CastShadow = false
	p.Material = Enum.Material.Neon
	p.Color = color
	p.Size = size
	p.CFrame = cf
	p.Transparency = transparency or 0
	p.Parent = folder
	return p
end

-- traînée lumineuse de a vers b (studs)
function Fx.tracer(a: Vector3, b: Vector3, color: Color3)
	local d = (b - a).Magnitude
	if d < 0.5 then
		return
	end
	local p = neon(Vector3.new(0.07, 0.07, d), color, CFrame.lookAt((a + b) / 2, b), 0.15)
	TweenService:Create(p, TweenInfo.new(0.09), { Transparency = 1, Size = Vector3.new(0.02, 0.02, d) }):Play()
	Debris:AddItem(p, 0.12)
end

function Fx.spark(at: Vector3, color: Color3)
	local p = neon(Vector3.new(0.4, 0.4, 0.4), color, CFrame.new(at), 0.1)
	p.Shape = Enum.PartType.Ball
	TweenService:Create(p, TweenInfo.new(0.15), { Transparency = 1, Size = Vector3.new(1.2, 1.2, 1.2) }):Play()
	Debris:AddItem(p, 0.2)
end

-- chiffre de dégâts qui monte et s'efface au point touché
function Fx.damage(at: Vector3, amt: number, head: boolean, shield: boolean)
	local anchor = Instance.new("Part")
	anchor.Anchored = true
	anchor.CanCollide = false
	anchor.CanQuery = false
	anchor.Transparency = 1
	anchor.Size = Vector3.new(0.1, 0.1, 0.1)
	anchor.CFrame = CFrame.new(at + Vector3.new(math.random() - 0.5, 1, math.random() - 0.5))
	anchor.Parent = folder
	local bb = Instance.new("BillboardGui")
	bb.Size = UDim2.fromOffset(90, 40)
	bb.AlwaysOnTop = true
	bb.LightInfluence = 0
	bb.Parent = anchor
	local t = Instance.new("TextLabel")
	t.BackgroundTransparency = 1
	t.Size = UDim2.fromScale(1, 1)
	t.Font = Enum.Font.FredokaOne
	t.TextScaled = true
	t.Text = tostring(math.floor(amt + 0.5))
	t.TextColor3 = if head then Color3.fromHex("#ffcf3d") elseif shield then Color3.fromHex("#6fdcff") else Color3.new(1, 1, 1)
	t.TextStrokeTransparency = 0.2
	t.Parent = bb
	TweenService:Create(anchor, TweenInfo.new(0.7, Enum.EasingStyle.Quad), { CFrame = anchor.CFrame + Vector3.new(0, 2.5, 0) }):Play()
	TweenService:Create(t, TweenInfo.new(0.7, Enum.EasingStyle.Quad, Enum.EasingDirection.In), { TextTransparency = 1, TextStrokeTransparency = 1 }):Play()
	Debris:AddItem(anchor, 0.75)
end

-- explosion : boule qui gonfle, anneau au sol, lumière
local BOOM_COLORS = { orage = Color3.fromHex("#ff8a3d"), onde = Color3.fromHex("#6fdcff"), brume = Color3.fromHex("#cfc2f2"), lava = Color3.fromHex("#ff6a1a") }
function Fx.boom(kind: string, p: Vector3)
	local c = BOOM_COLORS[kind] or BOOM_COLORS.orage
	if kind == "brume" then
		-- nuage de fumée qui reste quelques secondes
		for i = 1, 10 do
			local off = Vector3.new(math.random() - 0.5, math.random() * 0.6, math.random() - 0.5) * 14
			local puff = neon(Vector3.new(6, 6, 6), c, CFrame.new(p + off), 0.3)
			puff.Material = Enum.Material.SmoothPlastic
			puff.Shape = Enum.PartType.Ball
			TweenService:Create(puff, TweenInfo.new(1.2), { Size = Vector3.new(16, 16, 16) }):Play()
			task.delay(8 + i * 0.1, function()
				TweenService:Create(puff, TweenInfo.new(1.5), { Transparency = 1 }):Play()
			end)
			Debris:AddItem(puff, 11)
		end
		return
	end
	local ball = neon(Vector3.new(2, 2, 2), c, CFrame.new(p), 0)
	ball.Shape = Enum.PartType.Ball
	local light = Instance.new("PointLight")
	light.Color = c
	light.Range = 40
	light.Brightness = 4
	light.Parent = ball
	TweenService:Create(ball, TweenInfo.new(0.35, Enum.EasingStyle.Quad), { Size = Vector3.new(26, 26, 26), Transparency = 1 }):Play()
	TweenService:Create(light, TweenInfo.new(0.35), { Brightness = 0 }):Play()
	local ring = neon(Vector3.new(0.4, 2, 2), c, CFrame.new(p) * CFrame.Angles(0, 0, math.pi / 2), 0.2)
	ring.Shape = Enum.PartType.Cylinder
	TweenService:Create(ring, TweenInfo.new(0.45, Enum.EasingStyle.Quad), { Size = Vector3.new(0.2, 40, 40), Transparency = 1 }):Play()
	Debris:AddItem(ball, 0.4)
	Debris:AddItem(ring, 0.5)
	-- secousse de caméra selon la distance
	local cam = workspace.CurrentCamera
	local d = (cam.CFrame.Position - p).Magnitude
	if d < 90 then
		Fx.shake = math.max(Fx.shake, (1 - d / 90) * 0.6)
	end
end
Fx.shake = 0

-- grenade en vol, rejouée avec la même balistique que le serveur (mètres)
local function cast(o, d): number?
	local rp = RaycastParams.new()
	rp.FilterType = Enum.RaycastFilterType.Exclude
	rp.FilterDescendantsInstances = { folder, workspace.CurrentCamera }
	local res = workspace:Raycast(Vector3.new(o.x, o.y, o.z) * S, Vector3.new(d.x, d.y, d.z) * S, rp)
	return if res then res.Distance / S else nil
end

function Fx.projectile(kind: string, o: Vector3, v: Vector3)
	local shot = Ballistics.new(kind, { x = o.X / S, y = o.Y / S, z = o.Z / S }, { x = v.X / S, y = v.Y / S, z = v.Z / S })
	local c = BOOM_COLORS[kind] or BOOM_COLORS.orage
	local ball = neon(Vector3.new(0.7, 0.7, 0.7), c, CFrame.new(o), 0)
	ball.Shape = Enum.PartType.Ball
	local a0 = Instance.new("Attachment")
	a0.Position = Vector3.new(0, 0.2, 0)
	a0.Parent = ball
	local a1 = Instance.new("Attachment")
	a1.Position = Vector3.new(0, -0.2, 0)
	a1.Parent = ball
	local trail = Instance.new("Trail")
	trail.Attachment0, trail.Attachment1 = a0, a1
	trail.Color = ColorSequence.new(c)
	trail.Lifetime = 0.25
	trail.LightEmission = 1
	trail.Transparency = NumberSequence.new(0.2, 1)
	trail.Parent = ball
	local acc = 0
	local conn
	conn = RunService.RenderStepped:Connect(function(dt)
		acc += dt
		while acc >= Ballistics.DT do
			acc -= Ballistics.DT
			if Ballistics.step(shot, cast, function()
				return -1e9
			end) or shot.t > 7 then
				conn:Disconnect()
				ball:Destroy()
				return
			end
		end
		ball.CFrame = CFrame.new(Vector3.new(shot.x, shot.y, shot.z) * S)
	end)
end

function Fx.init()
	Net.event("Shot").OnClientEvent:Connect(function(s)
		if type(s) ~= "table" or typeof(s.o) ~= "Vector3" then
			return
		end
		Sfx.play("shot_" .. tostring(s.w), s.o)
		local c = Rarity.color(tonumber(s.r) or 0):Lerp(Color3.new(1, 0.95, 0.7), 0.5)
		for _, e in s.e or {} do
			if typeof(e) == "Vector3" then
				Fx.tracer(s.o, e, c)
			end
		end
	end)
	Net.event("Proj").OnClientEvent:Connect(function(p)
		if type(p) == "table" and typeof(p.o) == "Vector3" and typeof(p.v) == "Vector3" then
			Sfx.play("throw", p.o)
			Fx.projectile(p.k, p.o, p.v)
		end
	end)
	Net.event("Boom").OnClientEvent:Connect(function(b)
		if type(b) == "table" and typeof(b.p) == "Vector3" then
			Sfx.play(if b.k == "brume" then "smoke" elseif b.k == "onde" then "pulse" else "boom", b.p)
			Fx.boom(b.k, b.p)
		end
	end)
	Net.event("Kb").OnClientEvent:Connect(function(push)
		local char = Players.LocalPlayer.Character
		local root = char and char:FindFirstChild("HumanoidRootPart")
		if root and typeof(push) == "Vector3" then
			root.AssemblyLinearVelocity += push
		end
	end)
	Net.event("Hit").OnClientEvent:Connect(function(h)
		if type(h) == "table" and typeof(h.at) == "Vector3" then
			Fx.damage(h.at, h.amt or 0, h.head == true, h.shield == true)
			Sfx.play(if h.head then "head" elseif h.shield then "shieldhit" else "hit")
			if h.kill then
				Sfx.play("kill")
			end
		end
	end)
end

return Fx

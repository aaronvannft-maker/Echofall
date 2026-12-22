--!nonstrict
-- Boîte à outils des cinématiques de couteaux « Légende » : un décor temporaire construit côté joueur loin
-- au-dessus du salon, la caméra prise en main, la lumière du ciel changée le temps de la scène, des bandes
-- noires de cinéma, et des effets prêts à l'emploi (rocher, éclair, onde de choc, flash, secousse).
-- Tout est rendu à la fin (Stage:close). Un clic sur « Passer » écourte chaque attente.
local Lighting = game:GetService("Lighting")
local RunService = game:GetService("RunService")
local TweenService = game:GetService("TweenService")
local Players = game:GetService("Players")
local Knife = require(game:GetService("ReplicatedStorage").Shared.Visual.Knife)
local Sfx = require(script.Parent.Parent.Parent.Parent.Sfx)

local Kit = {}
-- pas d'image (côté joueur) ; côté serveur, pour les tests dans le moteur
Kit.STEP = if RunService:IsClient() then RunService.RenderStepped else RunService.Heartbeat
Kit.ORIGIN = Vector3.new(0, 4000, 0)
local SPARK = "rbxasset://textures/particles/sparkles_main.dds"
local FIRE = "rbxasset://textures/particles/fire_main.dds"
local SMOKE = "rbxasset://textures/particles/smoke_main.dds"
Kit.TEX = { spark = SPARK, fire = FIRE, smoke = SMOKE }

local Stage = {}
Stage.__index = Stage

-- ouvre la scène : sky = { clock, ambient, brightness, fog, fogEnd, tint }
function Kit.open(gui: ScreenGui, sky): any
	local self = setmetatable({}, Stage)
	self.skip = false
	self.folder = Instance.new("Folder")
	self.folder.Name = "Cinematique"
	self.folder.Parent = workspace
	self.cam = workspace.CurrentCamera
	self.saved = {
		camType = self.cam.CameraType,
		fov = self.cam.FieldOfView,
		clock = Lighting.ClockTime,
		ambient = Lighting.Ambient,
		outdoor = Lighting.OutdoorAmbient,
		brightness = Lighting.Brightness,
		fogEnd = Lighting.FogEnd,
		fogColor = Lighting.FogColor,
		hidden = {},
	}
	-- atmosphère et nuages du salon retirés le temps de la scène
	for _, x in Lighting:GetChildren() do
		if x:IsA("Atmosphere") then
			table.insert(self.saved.hidden, x)
			x.Parent = nil
		end
	end
	Lighting.ClockTime = sky.clock or 0
	Lighting.Ambient = sky.ambient or Color3.fromRGB(30, 30, 40)
	Lighting.OutdoorAmbient = sky.ambient or Color3.fromRGB(30, 30, 40)
	Lighting.Brightness = sky.brightness or 1
	Lighting.FogColor = sky.fog or Color3.new(0, 0, 0)
	Lighting.FogEnd = sky.fogEnd or 600
	self.cc = Instance.new("ColorCorrectionEffect")
	self.cc.TintColor = sky.tint or Color3.new(1, 1, 1)
	self.cc.Contrast = 0.15
	self.cc.Saturation = 0.15
	self.cc.Parent = Lighting
	self.bloom = Instance.new("BloomEffect")
	self.bloom.Intensity = 1.2
	self.bloom.Size = 30
	self.bloom.Threshold = 0.85
	self.bloom.Parent = Lighting
	self.cam.CameraType = Enum.CameraType.Scriptable
	-- personnage figé pendant la scène
	local char = Players.LocalPlayer and Players.LocalPlayer.Character
	local root = char and char:FindFirstChild("HumanoidRootPart") :: BasePart?
	if root and not root.Anchored then
		self.frozen = root
		root.Anchored = true
	end
	-- la caméra du salon s'efface le temps de la scène
	self.cam:SetAttribute("Cinematic", true)
	-- calque d'écran : bandes de cinéma, flash, bouton Passer
	local layer = Instance.new("Frame")
	layer.BackgroundTransparency = 1
	layer.Size = UDim2.fromScale(1, 1)
	layer.ZIndex = 80
	layer.Parent = gui
	self.layer = layer
	for _, top in { true, false } do
		local bar = Instance.new("Frame")
		bar.BackgroundColor3 = Color3.new(0, 0, 0)
		bar.BorderSizePixel = 0
		bar.Size = UDim2.new(1, 0, 0.11, 0)
		bar.Position = if top then UDim2.fromScale(0, -0.11) else UDim2.fromScale(0, 1)
		bar.ZIndex = 81
		bar.Parent = layer
		TweenService:Create(bar, TweenInfo.new(0.6), { Position = if top then UDim2.fromScale(0, 0) else UDim2.fromScale(0, 0.89) }):Play()
	end
	local flash = Instance.new("Frame")
	flash.BackgroundColor3 = Color3.new(1, 1, 1)
	flash.BackgroundTransparency = 1
	flash.BorderSizePixel = 0
	flash.Size = UDim2.fromScale(1, 1)
	flash.ZIndex = 82
	flash.Parent = layer
	self.flashFrame = flash
	local skipBtn = Instance.new("TextButton")
	skipBtn.Text = "▸▸"
	skipBtn.Font = Enum.Font.FredokaOne
	skipBtn.TextSize = 26
	skipBtn.TextColor3 = Color3.new(1, 1, 1)
	skipBtn.BackgroundColor3 = Color3.new(0, 0, 0)
	skipBtn.BackgroundTransparency = 0.4
	skipBtn.AnchorPoint = Vector2.new(1, 1)
	skipBtn.Position = UDim2.new(1, -20, 1, -20)
	skipBtn.Size = UDim2.fromOffset(70, 44)
	skipBtn.ZIndex = 85
	skipBtn.Parent = layer
	skipBtn.Activated:Connect(function()
		self.skip = true
	end)
	self.shakeAmp = 0
	self.camCF = CFrame.new(Kit.ORIGIN + Vector3.new(0, 10, 30), Kit.ORIGIN)
	self.conn = Kit.STEP:Connect(function()
		local s = self.shakeAmp
		local jitter = if s > 0 then CFrame.Angles(math.random(-100, 100) / 100 * s * 0.01, math.random(-100, 100) / 100 * s * 0.01, 0) else CFrame.identity
		self.cam.CFrame = self.camCF * jitter
		self.shakeAmp = math.max(0, s - 0.6)
	end)
	return self
end

-- attente écourtée par « Passer »
function Stage:wait(t: number)
	local t0 = os.clock()
	while not self.skip and os.clock() - t0 < t do
		Kit.STEP:Wait()
	end
end

-- caméra : placée tout de suite, ou glissée en t secondes
function Stage:camera(cf: CFrame, t: number?, fov: number?)
	if fov then
		TweenService:Create(self.cam, TweenInfo.new(t or 0), { FieldOfView = fov }):Play()
	end
	if not t or t <= 0 or self.skip then
		self.camCF = cf
		return
	end
	local from = self.camCF
	task.spawn(function()
		local t0 = os.clock()
		while os.clock() - t0 < t and not self.skip do
			local k = (os.clock() - t0) / t
			k = k * k * (3 - 2 * k)
			self.camCF = from:Lerp(cf, k)
			Kit.STEP:Wait()
		end
		self.camCF = cf
	end)
end

-- caméra qui tourne autour d'un point pendant t secondes
function Stage:orbit(center: Vector3, radius: number, height: number, turns: number, t: number)
	task.spawn(function()
		local t0 = os.clock()
		while os.clock() - t0 < t and not self.skip do
			local a = (os.clock() - t0) / t * turns * math.pi * 2
			self.camCF = CFrame.lookAt(center + Vector3.new(math.cos(a) * radius, height, math.sin(a) * radius), center)
			Kit.STEP:Wait()
		end
	end)
end

-- son de la planche du web (sans position : la scène est devant la caméra)
function Stage:sound(name: string, vol: number?)
	if not self.skip then
		Sfx.play(name, nil, vol)
	end
end

function Stage:shake(amp: number)
	self.shakeAmp = math.max(self.shakeAmp, amp)
end

function Stage:flash(color: Color3?, t: number?)
	self.flashFrame.BackgroundColor3 = color or Color3.new(1, 1, 1)
	self.flashFrame.BackgroundTransparency = 0
	TweenService:Create(self.flashFrame, TweenInfo.new(t or 0.5), { BackgroundTransparency = 1 }):Play()
end

function Stage:part(size: Vector3, cf: CFrame, color: Color3, mat: Enum.Material?, shape: Enum.PartType?): Part
	local p = Instance.new("Part")
	p.Anchored = true
	p.CanCollide = false
	p.CanQuery = false
	p.CanTouch = false
	p.Size = size
	p.CFrame = cf
	p.Color = color
	p.Material = mat or Enum.Material.SmoothPlastic
	if shape then
		p.Shape = shape
	end
	p.Parent = self.folder
	return p
end

function Stage:light(parent: Instance, color: Color3, range: number, brightness: number): PointLight
	local l = Instance.new("PointLight")
	l.Color = color
	l.Range = range
	l.Brightness = brightness
	l.Parent = parent
	return l
end

-- émetteur de particules ; o = { tex, color, rate, size, speed, life, spread, accel, light, transp }
function Stage:emit(parent: Instance, o): ParticleEmitter
	local e = Instance.new("ParticleEmitter")
	e.Texture = o.tex or SPARK
	e.Color = if typeof(o.color) == "ColorSequence" then o.color else ColorSequence.new(o.color or Color3.new(1, 1, 1))
	e.LightEmission = o.light or 1
	e.LightInfluence = 0
	e.Rate = o.rate or 20
	e.Lifetime = NumberRange.new((o.life or 1) * 0.6, o.life or 1)
	local sp = o.speed or 5
	e.Speed = NumberRange.new(math.min(sp * 0.5, sp), math.max(sp * 0.5, sp))
	e.SpreadAngle = Vector2.new(o.spread or 180, o.spread or 180)
	e.Acceleration = o.accel or Vector3.zero
	e.Size = NumberSequence.new({ NumberSequenceKeypoint.new(0, o.size or 0.5), NumberSequenceKeypoint.new(1, o.sizeEnd or 0) })
	e.Transparency = NumberSequence.new(o.transp or 0.1, 1)
	e.Rotation = NumberRange.new(0, 360)
	e.RotSpeed = NumberRange.new(-90, 90)
	e.Parent = parent
	return e
end

-- rocher bosselé : quelques blocs gris serrés
function Stage:rock(cf: CFrame, size: number, color: Color3?): { Part }
	local out = {}
	local c = color or Color3.fromRGB(88, 84, 92)
	for i = 1, 7 do
		local s = size * (0.55 + math.random() * 0.45)
		local off = Vector3.new(math.random(-50, 50) / 100, math.random(-30, 40) / 100, math.random(-50, 50) / 100) * size * 0.5
		local p = self:part(Vector3.new(s, s * 0.8, s), cf * CFrame.new(off) * CFrame.Angles(math.random() * 6, math.random() * 6, math.random() * 6), c:Lerp(Color3.new(0, 0, 0), (i % 3) * 0.08), Enum.Material.Slate)
		table.insert(out, p)
	end
	return out
end

-- éclair en zigzag de a à b, effacé en t secondes
function Stage:bolt(a: Vector3, b: Vector3, color: Color3, thick: number?, t: number?)
	self:sound("shot_orage", math.clamp((thick or 0.4) * 1.2, 0.3, 1))
	local prev = a
	local n = 8
	for i = 1, n do
		local p = a:Lerp(b, i / n) + (if i < n then Vector3.new(math.random(-15, 15) / 10, math.random(-5, 5) / 10, math.random(-15, 15) / 10) * (thick or 1) * 2 else Vector3.zero)
		local seg = self:part(Vector3.new(thick or 0.4, thick or 0.4, (p - prev).Magnitude), CFrame.lookAt((p + prev) / 2, p), color, Enum.Material.Neon)
		TweenService:Create(seg, TweenInfo.new(t or 0.3), { Transparency = 1 }):Play()
		task.delay(t or 0.3, seg.Destroy, seg)
		prev = p
	end
end

-- onde de choc : disque qui s'élargit et s'efface
function Stage:shockwave(pos: Vector3, radius: number, color: Color3, t: number?)
	self:sound(if radius >= 40 then "boom" else "land", math.clamp(radius / 60, 0.4, 1))
	local w = self:part(Vector3.new(0.3, 2, 2), CFrame.new(pos) * CFrame.Angles(0, 0, math.pi / 2), color, Enum.Material.Neon, Enum.PartType.Cylinder)
	TweenService:Create(w, TweenInfo.new(t or 0.8, Enum.EasingStyle.Quart), { Size = Vector3.new(0.3, radius * 2, radius * 2), Transparency = 1 }):Play()
	task.delay(t or 0.8, w.Destroy, w)
end

-- le couteau en grand (ancré), placé en cf
function Stage:knife(k, scale: number, cf: CFrame): Model
	local m = Knife.build(k)
	m:ScaleTo(scale)
	m:PivotTo(cf)
	m.Parent = self.folder
	return m
end

-- fait tourner un modèle sur lui-même (jusqu'à la fin de la scène)
function Stage:spin(m: Model, center: CFrame, speed: number)
	task.spawn(function()
		local t = 0
		while m.Parent do
			t += Kit.STEP:Wait()
			m:PivotTo(center * CFrame.Angles(0, t * speed, 0) * CFrame.Angles(0, 0, math.rad(-60)))
		end
	end)
end

-- sol de la scène (grand plateau)
function Stage:ground(color: Color3, mat: Enum.Material, size: number?): Part
	local n = size or 400
	return self:part(Vector3.new(n, 2, n), CFrame.new(Kit.ORIGIN - Vector3.new(0, 1, 0)), color, mat)
end

-- fait apparaître un modèle (transparence de 1 à sa valeur) en t secondes
function Stage:fadeIn(m: Model, t: number)
	for _, p in m:GetDescendants() do
		if p:IsA("BasePart") then
			local target = p.Transparency
			p.Transparency = 1
			TweenService:Create(p, TweenInfo.new(t), { Transparency = target }):Play()
		end
	end
end

-- lance une pièce en cloche (vitesse v en studs/s, gravité g), détruite à l'arrivée au sol ou après life s
function Stage:throw(p: BasePart, v: Vector3, g: number, floorY: number, life: number, onLand: ((Vector3) -> ())?)
	task.spawn(function()
		local t0 = os.clock()
		local pos, vel = p.Position, v
		local spin = CFrame.Angles(math.random() * 0.2, math.random() * 0.2, math.random() * 0.2)
		local rot = p.CFrame - p.Position
		while p.Parent and os.clock() - t0 < life do
			local dt = Kit.STEP:Wait()
			vel -= Vector3.new(0, g * dt, 0)
			pos += vel * dt
			rot = rot * spin
			p.CFrame = CFrame.new(pos) * rot
			if pos.Y <= floorY then
				if onLand then
					onLand(pos)
				end
				break
			end
		end
		p:Destroy()
	end)
end

-- referme : décor détruit, ciel, caméra et personnage rendus
function Stage:close()
	self.conn:Disconnect()
	self.folder:Destroy()
	self.layer:Destroy()
	self.cc:Destroy()
	self.bloom:Destroy()
	local s = self.saved
	for _, x in s.hidden do
		x.Parent = Lighting
	end
	Lighting.ClockTime = s.clock
	Lighting.Ambient = s.ambient
	Lighting.OutdoorAmbient = s.outdoor
	Lighting.Brightness = s.brightness
	Lighting.FogEnd = s.fogEnd
	Lighting.FogColor = s.fogColor
	self.cam.FieldOfView = s.fov
	self.cam.CameraType = s.camType
	self.cam:SetAttribute("Cinematic", nil)
	if self.frozen then
		self.frozen.Anchored = false
	end
end

return Kit

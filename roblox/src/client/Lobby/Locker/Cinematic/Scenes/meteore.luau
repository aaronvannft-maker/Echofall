--!nonstrict
-- Météore et cratère (1 sur 1 000 000) : ciel de nuit étoilé ; un météore en feu traverse le ciel et
-- s'écrase. Flash aveuglant, ondes de choc, débris projetés, un cratère se forme. Quand la poussière
-- retombe, le couteau est planté au centre du cratère, sous un faisceau venu du ciel.
local TweenService = game:GetService("TweenService")
local Kit = require(script.Parent.Parent.Kit)

local Scene = {}
Scene.SKY = { clock = 0, brightness = 0.6, ambient = Color3.fromRGB(28, 32, 55), fog = Color3.fromRGB(4, 5, 12), fogEnd = 900, tint = Color3.fromRGB(235, 235, 255) }
local FIRE = Color3.fromHex("#ff6a1a")
local GOLD = Color3.fromHex("#ffd36a")

function Scene.play(st, k)
	local O = Kit.ORIGIN
	st:ground(Color3.fromRGB(26, 34, 26), Enum.Material.Ground, 700)
	-- le météore
	local from, impact = O + Vector3.new(-420, 520, -300), O
	local meteor = st:part(Vector3.new(9, 9, 9), CFrame.new(from), Color3.fromRGB(60, 44, 36), Enum.Material.Slate, Enum.PartType.Ball)
	local core = st:part(Vector3.new(6, 6, 6), CFrame.new(from), GOLD, Enum.Material.Neon, Enum.PartType.Ball)
	local mLight = st:light(core, FIRE, 60, 2)
	st:emit(core, { tex = Kit.TEX.fire, color = ColorSequence.new(GOLD, FIRE), rate = 200, size = 9, sizeEnd = 3, speed = 3, life = 0.8 })
	st:emit(meteor, { tex = Kit.TEX.smoke, color = Color3.fromRGB(70, 60, 60), rate = 60, size = 7, sizeEnd = 16, speed = 1, life = 3, light = 0, transp = 0.3 })
	local cam = O + Vector3.new(70, 10, 90)
	st:camera(CFrame.lookAt(cam, from), 0, 62)
	local dur = 4
	st:sound("rumble")
	task.delay(1.5, function()
		st:sound("riser")
	end)
	local t0 = os.clock()
	while os.clock() - t0 < dur and not st.skip do
		local kk = ((os.clock() - t0) / dur) ^ 1.6
		local p = from:Lerp(impact, kk)
		meteor.CFrame = CFrame.new(p) * CFrame.Angles(kk * 9, kk * 6, 0)
		core.CFrame = CFrame.new(p)
		mLight.Brightness = 2 + kk * 8
		st:camera(CFrame.lookAt(cam, p))
		st:shake(kk * 6)
		Kit.STEP:Wait()
	end
	meteor:Destroy()
	core:Destroy()
	-- impact
	st:flash(Color3.new(1, 1, 1), 1.6)
	st:shake(60)
	for i = 0, 2 do
		task.delay(i * 0.25, function()
			st:shockwave(O + Vector3.new(0, 0.5, 0), 140 - i * 30, if i == 0 then Color3.new(1, 1, 1) else FIRE, 1.3)
		end)
	end
	local dust = st:part(Vector3.new(30, 4, 30), CFrame.new(O + Vector3.new(0, 3, 0)), FIRE)
	dust.Transparency = 1
	local cloud = st:emit(dust, { tex = Kit.TEX.smoke, color = Color3.fromRGB(120, 100, 90), rate = 0, size = 14, sizeEnd = 30, speed = 30, life = 3, spread = 60, light = 0, transp = 0.15 })
	cloud.EmissionDirection = Enum.NormalId.Top
	cloud:Emit(80)
	for _ = 1, 26 do
		local r = st:part(Vector3.new(1, 1, 1) * math.random(15, 40) / 10, CFrame.new(O + Vector3.new(math.random(-4, 4), 2, math.random(-4, 4))), Color3.fromRGB(70, 56, 46), Enum.Material.Slate)
		local a = math.random() * math.pi * 2
		st:throw(r, Vector3.new(math.cos(a), 0, math.sin(a)) * math.random(30, 80) + Vector3.new(0, math.random(40, 90), 0), 60, O.Y, 5)
	end
	-- le cratère : bourrelet de roches inclinées et fissures de lave
	for i = 1, 26 do
		local a = i / 26 * math.pi * 2
		local base = O + Vector3.new(math.cos(a) * 22, -2, math.sin(a) * 22)
		local rock = st:part(Vector3.new(7, 2, 9), CFrame.lookAt(base, base + Vector3.new(math.cos(a), 0, math.sin(a))) * CFrame.Angles(0.6, 0, 0), Color3.fromRGB(52, 42, 36), Enum.Material.Slate)
		TweenService:Create(rock, TweenInfo.new(0.5, Enum.EasingStyle.Back), { CFrame = rock.CFrame + Vector3.new(0, 3.5, 0) }):Play()
	end
	st:part(Vector3.new(0.6, 42, 42), CFrame.new(O + Vector3.new(0, 0.05, 0)) * CFrame.Angles(0, 0, math.pi / 2), Color3.fromRGB(20, 14, 12), Enum.Material.Basalt, Enum.PartType.Cylinder)
	for i = 1, 10 do
		local a = i / 10 * math.pi * 2 + 0.2
		local len = math.random(10, 19)
		st:part(Vector3.new(0.5, 0.2, len), CFrame.new(O + Vector3.new(math.cos(a) * len / 2, 0.45, math.sin(a) * len / 2)) * CFrame.Angles(0, -a + math.pi / 2, 0), FIRE, Enum.Material.Neon)
	end
	st:wait(2.2)
	st:sound("reveal", 0.6)
	-- la poussière retombe : le couteau, planté au centre, sous un faisceau
	cloud.Enabled = false
	local stand = O + Vector3.new(0, 3.8, 0)
	local knife = st:knife(k, 5, CFrame.new(stand) * CFrame.Angles(-math.pi / 2, 0, 0.1))
	st:fadeIn(knife, 1)
	local skyPt = st:part(Vector3.new(1, 1, 1), CFrame.new(stand + Vector3.new(0, 300, 0)), GOLD)
	skyPt.Transparency = 1
	local a0, a1 = Instance.new("Attachment"), Instance.new("Attachment")
	a0.Parent = skyPt
	local base = st:part(Vector3.new(1, 1, 1), CFrame.new(O + Vector3.new(0, 0.5, 0)), GOLD)
	base.Transparency = 1
	a1.Parent = base
	local beam = Instance.new("Beam")
	beam.Attachment0, beam.Attachment1 = a0, a1
	beam.Color = ColorSequence.new(GOLD)
	beam.LightEmission = 1
	beam.FaceCamera = true
	beam.Width0, beam.Width1 = 3, 5
	beam.Transparency = NumberSequence.new(0.7, 0.25)
	beam.Parent = skyPt
	st:light(base, GOLD, 45, 4)
	st:emit(base, { tex = Kit.TEX.fire, color = ColorSequence.new(GOLD, FIRE), rate = 40, size = 0.8, speed = 6, life = 1.6, spread = 25, accel = Vector3.new(0, 4, 0) }).EmissionDirection = Enum.NormalId.Top
	st:camera(CFrame.lookAt(O + Vector3.new(-30, 5, 26), stand), 0, 50)
	st:camera(CFrame.lookAt(O + Vector3.new(-12, 4, 10), stand + Vector3.new(0, 1, 0)), 2.4, 44)
	st:wait(2.6)
	st:flash(GOLD, 0.6)
	st:orbit(stand, 13, 3, 0.5, 3.6)
	st:wait(3.6)
end

return Scene

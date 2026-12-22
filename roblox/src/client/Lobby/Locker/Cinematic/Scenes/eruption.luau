--!nonstrict
-- Éruption (1 sur 25 000) : le volcan gronde, puis explose ; bombes de lave, fontaine de feu. Le couteau est
-- craché du cratère, retombe planté devant la caméra, rouge de chaleur, puis refroidit jusqu'à sa vraie couleur.
local TweenService = game:GetService("TweenService")
local Kit = require(script.Parent.Parent.Kit)

local Scene = {}
Scene.SKY = { clock = 18.4, brightness = 0.8, ambient = Color3.fromRGB(90, 30, 20), fog = Color3.fromRGB(60, 20, 10), fogEnd = 420, tint = Color3.fromRGB(255, 215, 190) }
local LAVA = Color3.fromHex("#ff4d00")
local GOLD = Color3.fromHex("#ffae00")

function Scene.play(st, k)
	local O = Kit.ORIGIN
	st:ground(Color3.fromRGB(28, 20, 18), Enum.Material.Basalt)
	-- le volcan : cylindres empilés de plus en plus étroits
	local crater = O + Vector3.new(0, 34, -60)
	for i = 0, 7 do
		local r = 60 - i * 6.5
		st:part(Vector3.new(4.5, r, r), CFrame.new(O + Vector3.new(0, 2 + i * 4.2, -60)) * CFrame.Angles(0, 0, math.pi / 2), Color3.fromRGB(40 + i * 3, 28, 24), Enum.Material.Basalt, Enum.PartType.Cylinder)
	end
	local pool = st:part(Vector3.new(1, 12, 12), CFrame.new(crater) * CFrame.Angles(0, 0, math.pi / 2), LAVA, Enum.Material.Neon, Enum.PartType.Cylinder)
	st:light(pool, LAVA, 60, 3)
	local smoke = st:emit(pool, { tex = Kit.TEX.smoke, color = Color3.fromRGB(50, 40, 40), rate = 12, size = 10, sizeEnd = 22, speed = 8, life = 5, spread = 15, light = 0, transp = 0.3 })
	smoke.EmissionDirection = Enum.NormalId.Right
	st:camera(CFrame.lookAt(O + Vector3.new(30, 8, 50), crater), 0, 60)
	st:camera(CFrame.lookAt(O + Vector3.new(18, 6, 36), crater + Vector3.new(0, 6, 0)), 3, 56)
	st:sound("rumble")
	for _ = 1, 10 do
		st:shake(5)
		st:wait(0.25)
	end
	-- explosion
	st:flash(GOLD, 0.8)
	st:shake(40)
	local fountain = st:emit(pool, { tex = Kit.TEX.fire, color = ColorSequence.new(GOLD, LAVA), rate = 120, size = 6, sizeEnd = 2, speed = 70, life = 2, spread = 18, accel = Vector3.new(0, -40, 0) })
	fountain.EmissionDirection = Enum.NormalId.Right
	for _ = 1, 14 do
		local bomb = st:part(Vector3.new(2.5, 2.5, 2.5), CFrame.new(crater + Vector3.new(0, 3, 0)), LAVA, Enum.Material.Neon, Enum.PartType.Ball)
		st:emit(bomb, { tex = Kit.TEX.fire, color = LAVA, rate = 30, size = 2, speed = 1, life = 0.5 })
		local a = math.random() * math.pi * 2
		st:throw(bomb, Vector3.new(math.cos(a) * math.random(15, 40), math.random(55, 80), math.sin(a) * math.random(15, 40) + 10), 45, O.Y, 5, function(pos)
			st:shockwave(Vector3.new(pos.X, O.Y + 0.3, pos.Z), 10, LAVA, 0.5)
		end)
	end
	-- le couteau jaillit vers la caméra et se plante devant elle
	local landing = O + Vector3.new(6, 3.2, 14)
	local knife = st:knife(k, 4, CFrame.new(crater))
	local saved = {}
	for _, p in knife:GetDescendants() do
		if p:IsA("BasePart") then
			saved[p] = { p.Color, p.Material }
			p.Color = LAVA
			p.Material = Enum.Material.Neon
		end
	end
	local trail = st:part(Vector3.new(1, 1, 1), CFrame.new(crater), LAVA)
	trail.Transparency = 1
	st:emit(trail, { tex = Kit.TEX.fire, color = ColorSequence.new(GOLD, LAVA), rate = 90, size = 2.5, speed = 2, life = 0.6 })
	local t0, dur = os.clock(), 2.2
	while os.clock() - t0 < dur and not st.skip do
		local kk = (os.clock() - t0) / dur
		local pos = crater:Lerp(landing, kk) + Vector3.new(0, math.sin(kk * math.pi) * 60, 0)
		knife:PivotTo(CFrame.new(pos) * CFrame.Angles(kk * 14, kk * 5, 0))
		trail.CFrame = CFrame.new(pos)
		st:camera(CFrame.lookAt(O + Vector3.new(18, 6, 36), pos))
		Kit.STEP:Wait()
	end
	knife:PivotTo(CFrame.new(landing) * CFrame.Angles(-math.pi / 2, 0, 0.15))
	st:sound("punch")
	trail:Destroy()
	st:shake(25)
	st:shockwave(Vector3.new(landing.X, O.Y + 0.3, landing.Z), 22, GOLD, 0.6)
	st:camera(CFrame.lookAt(landing + Vector3.new(-6, 3, 10), landing), 0.4, 48)
	local steam = st:part(Vector3.new(1, 1, 1), CFrame.new(landing), GOLD)
	steam.Transparency = 1
	st:emit(steam, { tex = Kit.TEX.smoke, color = Color3.fromRGB(200, 190, 185), rate = 25, size = 1.5, sizeEnd = 5, speed = 4, life = 2, spread = 20, light = 0, transp = 0.4 }).EmissionDirection = Enum.NormalId.Top
	st:wait(0.8)
	-- refroidissement
	for p, s in saved do
		p.Material = s[2]
		TweenService:Create(p, TweenInfo.new(2), { Color = s[1] }):Play()
	end
	st:orbit(landing, 12, 3, 0.35, 3.2)
	st:wait(3.2)
end

return Scene

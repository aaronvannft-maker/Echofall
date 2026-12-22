--!nonstrict
-- Mille échos (1 sur 500) : dans un vide violet, des dizaines d'échos du couteau arrivent de partout en
-- spirale et se fondent au centre ; au dernier, flash, onde de choc, et le vrai couteau apparaît.
local Kit = require(script.Parent.Parent.Kit)

local Scene = {}
Scene.SKY = { clock = 0, ambient = Color3.fromRGB(40, 20, 70), fog = Color3.fromRGB(12, 6, 28), fogEnd = 260, tint = Color3.fromRGB(220, 205, 255) }
local LAV = Color3.fromHex("#b9a6ff")

local function echo(st, cf: CFrame): Model
	local m = Instance.new("Model")
	local blade = st:part(Vector3.new(0.2, 0.8, 3.2), cf * CFrame.new(0, 0, -1.6), LAV, Enum.Material.Neon)
	local grip = st:part(Vector3.new(0.5, 0.6, 1.8), cf * CFrame.new(0, 0, 0.9), LAV:Lerp(Color3.new(0, 0, 0), 0.4), Enum.Material.ForceField)
	blade.Transparency = 0.35
	blade.Parent, grip.Parent = m, m
	m.PrimaryPart = grip
	m.Parent = st.folder
	return m
end

function Scene.play(st, k)
	local O = Kit.ORIGIN
	local center = O + Vector3.new(0, 7, 0)
	local floor = st:ground(Color3.fromRGB(8, 4, 18), Enum.Material.Glass)
	floor.Reflectance = 0.25
	local ring = st:part(Vector3.new(0.4, 22, 22), CFrame.new(O + Vector3.new(0, 0.1, 0)) * CFrame.Angles(0, 0, math.pi / 2), LAV, Enum.Material.Neon, Enum.PartType.Cylinder)
	ring.Transparency = 0.85
	local dust = st:part(Vector3.new(120, 1, 120), CFrame.new(O + Vector3.new(0, 30, 0)), LAV)
	dust.Transparency = 1
	st:emit(dust, { color = LAV, rate = 40, size = 0.3, speed = 1, life = 4, transp = 0.4 })
	st:camera(CFrame.lookAt(center + Vector3.new(0, 18, 70), center), 0, 60)
	st:camera(CFrame.lookAt(center + Vector3.new(0, 4, 26), center), 6.5, 48)
	-- les échos : 36 copies, chacune avec son départ, son angle et son retard
	local echoes = {}
	for i = 1, 36 do
		local a = math.random() * math.pi * 2
		table.insert(echoes, { m = echo(st, CFrame.new(center)), a = a, r = 45 + math.random() * 25, h = math.random(-10, 25), delay = i * 0.13, dur = 1.6 + math.random() * 0.6 })
	end
	st:sound("riser")
	local t0 = os.clock()
	local done = false
	task.spawn(function()
		while not done and not st.skip do
			local t = os.clock() - t0
			local left = 0
			for _, e in echoes do
				if e.m.Parent then
					local kk = math.clamp((t - e.delay) / e.dur, 0, 1)
					local r = e.r * (1 - kk) ^ 1.5
					local ang = e.a + kk * math.pi * 4
					local pos = center + Vector3.new(math.cos(ang) * r, e.h * (1 - kk), math.sin(ang) * r)
					e.m:PivotTo(CFrame.lookAt(pos, center))
					if kk >= 1 then
						e.m:Destroy()
						st:shake(4)
					else
						left += 1
					end
				end
			end
			if left == 0 and t > 1 then
				break
			end
			Kit.STEP:Wait()
		end
		done = true
	end)
	while not done and not st.skip do
		st:wait(0.1)
	end
	-- fusion : flash, onde, le couteau
	st:sound("echo")
	st:flash(Color3.fromHex("#e6dcff"), 0.9)
	st:shake(30)
	st:shockwave(O + Vector3.new(0, 0.3, 0), 70, LAV, 1)
	local knife = st:knife(k, 4, CFrame.new(center))
	st:spin(knife, CFrame.new(center), 1.4)
	local glow = st:part(Vector3.new(1, 1, 1), CFrame.new(center), LAV)
	glow.Transparency = 1
	st:light(glow, LAV, 30, 3)
	st:emit(glow, { color = LAV, rate = 60, size = 0.6, speed = 8, life = 1.2 })
	st:orbit(center, 18, 3, 0.5, 3.5)
	st:wait(3.5)
end

return Scene

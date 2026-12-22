--!nonstrict
-- Forge du Vide (1 sur 10 000) : devant un trou noir, un marteau géant frappe trois fois le couteau posé
-- sur une enclume ; gerbes d'étincelles violettes, la lame s'illumine ; le trou noir s'effondre en un flash.
local TweenService = game:GetService("TweenService")
local Kit = require(script.Parent.Parent.Kit)

local Scene = {}
Scene.SKY = { clock = 0, ambient = Color3.fromRGB(25, 10, 40), fog = Color3.fromRGB(5, 2, 10), fogEnd = 220, tint = Color3.fromRGB(230, 200, 255) }
local VOID = Color3.fromHex("#b04dff")
local PINK = Color3.fromHex("#ff5ef0")

function Scene.play(st, k)
	local O = Kit.ORIGIN
	st:ground(Color3.fromRGB(14, 10, 18), Enum.Material.Basalt)
	-- trou noir derrière l'enclume
	local holeC = O + Vector3.new(0, 26, -45)
	local hole = st:part(Vector3.new(16, 16, 16), CFrame.new(holeC), Color3.new(0, 0, 0), Enum.Material.SmoothPlastic, Enum.PartType.Ball)
	local disk = st:part(Vector3.new(0.4, 34, 34), CFrame.new(holeC) * CFrame.Angles(0.35, 0, math.pi / 2), VOID, Enum.Material.Neon, Enum.PartType.Cylinder)
	disk.Transparency = 0.55
	local pull = st:emit(hole, { color = VOID, rate = 60, size = 0.8, speed = -14, life = 1.4 })
	pull.Shape = Enum.ParticleEmitterShape.Sphere
	task.spawn(function()
		local t = 0
		while disk.Parent do
			t += Kit.STEP:Wait()
			disk.CFrame = CFrame.new(holeC) * CFrame.Angles(0.35, t * 0.6, math.pi / 2)
		end
	end)
	-- enclume
	local anvilTop = O + Vector3.new(0, 5, 0)
	st:part(Vector3.new(5, 3, 4), CFrame.new(O + Vector3.new(0, 1.5, 0)), Color3.fromRGB(30, 28, 36), Enum.Material.Metal)
	st:part(Vector3.new(3, 1.5, 2.6), CFrame.new(O + Vector3.new(0, 3.5, 0)), Color3.fromRGB(36, 34, 44), Enum.Material.Metal)
	st:part(Vector3.new(9, 1.2, 3.4), CFrame.new(anvilTop - Vector3.new(0, 0.6, 0)), Color3.fromRGB(48, 46, 58), Enum.Material.Metal)
	local knife = st:knife(k, 3.2, CFrame.new(anvilTop + Vector3.new(0, 0.3, 0)) * CFrame.Angles(0, math.pi / 2, math.pi / 2))
	local hot = st:part(Vector3.new(1, 1, 1), CFrame.new(anvilTop + Vector3.new(0, 1, 0)), VOID)
	hot.Transparency = 1
	local glow = st:light(hot, PINK, 22, 0.5)
	local sparks = st:emit(hot, { color = ColorSequence.new(PINK, VOID), rate = 0, size = 0.45, speed = 30, life = 0.7, spread = 70, accel = Vector3.new(0, -60, 0) })
	-- marteau : manche + tête, pivote autour d'un point au-dessus
	local pivot = anvilTop + Vector3.new(9, 10, 0)
	local hammer = Instance.new("Model")
	local handle = st:part(Vector3.new(0.9, 0.9, 12), CFrame.new(pivot + Vector3.new(-4.5, 0, 0)) * CFrame.Angles(0, math.pi / 2, 0), Color3.fromRGB(40, 26, 20), Enum.Material.Wood)
	local head = st:part(Vector3.new(3.4, 3.4, 5.5), CFrame.new(pivot + Vector3.new(-10, 0, 0)), Color3.fromRGB(26, 22, 32), Enum.Material.Metal)
	local rune = st:part(Vector3.new(3.5, 0.4, 5.6), head.CFrame, VOID, Enum.Material.Neon)
	handle.Parent, head.Parent, rune.Parent = hammer, hammer, hammer
	hammer.PrimaryPart = handle
	hammer.Parent = st.folder
	local rest = CFrame.new(pivot)
	local offset = rest:ToObjectSpace(handle.CFrame)
	local function swing(angle: number)
		hammer:PivotTo(rest * CFrame.Angles(0, 0, angle) * offset)
	end
	st:camera(CFrame.lookAt(O + Vector3.new(-22, 12, 30), anvilTop + Vector3.new(0, 4, -10)), 0, 58)
	st:camera(CFrame.lookAt(O + Vector3.new(-12, 7, 16), anvilTop), 3, 52)
	st:sound("pulse", 0.6)
	for strike = 1, 3 do
		-- levée puis frappe
		local t0 = os.clock()
		while os.clock() - t0 < 0.7 and not st.skip do
			local kk = (os.clock() - t0) / 0.7
			swing(-0.9 * math.sin(kk * math.pi / 2))
			Kit.STEP:Wait()
		end
		t0 = os.clock()
		while os.clock() - t0 < 0.18 and not st.skip do
			local kk = (os.clock() - t0) / 0.18
			swing(-0.9 + kk * 1.25)
			Kit.STEP:Wait()
		end
		swing(0.35)
		sparks:Emit(70 + strike * 30)
		st:sound("crate", 0.8)
		st:flash(PINK, 0.3)
		st:shake(14 + strike * 8)
		st:shockwave(anvilTop - Vector3.new(0, 4.5, 0), 25 + strike * 10, VOID, 0.6)
		glow.Brightness = 1 + strike * 2
		st:wait(0.5)
	end
	swing(-1.2)
	-- la lame se lève, le trou noir grossit puis s'effondre
	local up = anvilTop + Vector3.new(0, 8, 0)
	st:camera(CFrame.lookAt(up + Vector3.new(0, 1, 20), up + Vector3.new(0, 3, -10)), 1, 55)
	TweenService:Create(hole, TweenInfo.new(1.2, Enum.EasingStyle.Quad, Enum.EasingDirection.In), { Size = Vector3.new(30, 30, 30) }):Play()
	local t0 = os.clock()
	while os.clock() - t0 < 1.2 and not st.skip do
		local kk = (os.clock() - t0) / 1.2
		knife:PivotTo(CFrame.new(anvilTop:Lerp(up, kk)) * CFrame.Angles(0, kk * 6, math.pi / 2 * (1 - kk)))
		Kit.STEP:Wait()
	end
	hole:Destroy()
	disk:Destroy()
	st:flash(Color3.new(1, 1, 1), 1)
	st:shake(40)
	st:shockwave(O + Vector3.new(0, 0.3, -20), 90, PINK, 1)
	hot.CFrame = CFrame.new(up)
	st:emit(hot, { color = VOID, rate = 50, size = 0.6, speed = 6, life = 1.2 })
	st:spin(knife, CFrame.new(up), 1.5)
	st:orbit(up, 16, 2, 0.45, 3.4)
	st:wait(3.4)
end

return Scene

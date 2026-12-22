--!nonstrict
-- Abysse (1 sur 100 000) : la caméra plonge dans les profondeurs à travers des anneaux de lumières
-- vivantes ; au fond, une faille s'ouvre, des spirales sombres montent, et le couteau sort de l'abîme
-- dans un rayon de lumière venu de la surface.
local TweenService = game:GetService("TweenService")
local Kit = require(script.Parent.Parent.Kit)

local Scene = {}
Scene.SKY = { clock = 0, ambient = Color3.fromRGB(10, 40, 60), fog = Color3.fromRGB(2, 14, 26), fogEnd = 140, tint = Color3.fromRGB(170, 235, 255) }
local CYAN = Color3.fromHex("#2affd5")
local DEEP = Color3.fromHex("#0a3a6a")

function Scene.play(st, k)
	local O = Kit.ORIGIN
	st:ground(Color3.fromRGB(8, 14, 20), Enum.Material.Sand)
	-- plancton et bulles dans toute la colonne d'eau
	local water = st:part(Vector3.new(120, 140, 120), CFrame.new(O + Vector3.new(0, 70, 0)), CYAN)
	water.Transparency = 1
	st:emit(water, { color = CYAN, rate = 80, size = 0.25, speed = 0.5, life = 5, transp = 0.3 })
	local bubbles = st:emit(water, { color = Color3.fromRGB(190, 240, 255), rate = 30, size = 0.4, sizeEnd = 0.5, speed = 6, life = 4, spread = 10, light = 0.3, transp = 0.5 })
	bubbles.EmissionDirection = Enum.NormalId.Top
	-- anneaux de lumières vivantes à traverser
	for i = 1, 5 do
		local y = 120 - i * 22
		for j = 1, 16 do
			local a = j / 16 * math.pi * 2 + i
			local orb = st:part(Vector3.new(1.2, 1.2, 1.2), CFrame.new(O + Vector3.new(math.cos(a) * 14, y, math.sin(a) * 14)), if j % 2 == 0 then CYAN else Color3.fromHex("#9a7aff"), Enum.Material.Neon, Enum.PartType.Ball)
			orb.Transparency = 0.15
		end
	end
	-- la faille au fond
	local rift = st:part(Vector3.new(4, 0.4, 30), CFrame.new(O + Vector3.new(0, 0.2, 0)) * CFrame.Angles(0, 0.4, 0), CYAN, Enum.Material.Neon)
	rift.Transparency = 0.2
	st:light(rift, CYAN, 40, 0.5)
	-- descente
	st:sound("glide", 0.8)
	st:camera(CFrame.lookAt(O + Vector3.new(0, 130, 2), O), 0, 70)
	st:camera(CFrame.lookAt(O + Vector3.new(0, 30, 6), O), 5, 64)
	st:wait(5)
	st:camera(CFrame.lookAt(O + Vector3.new(-20, 8, 26), O + Vector3.new(0, 10, 0)), 1.2, 56)
	-- spirales sombres qui montent de la faille
	for h = 1, 4 do
		task.spawn(function()
			for i = 1, 22 do
				if st.skip then
					break
				end
				local a = i * 0.45 + h * math.pi / 2
				local r = 9 - i * 0.25
				local s = st:part(Vector3.new(1.6, 1.6, 1.6), CFrame.new(O + Vector3.new(math.cos(a) * r, i * 1.1, math.sin(a) * r)), DEEP:Lerp(Color3.new(0, 0, 0), 0.5), Enum.Material.Glass, Enum.PartType.Ball)
				s.Size = Vector3.new(0.1, 0.1, 0.1)
				TweenService:Create(s, TweenInfo.new(0.3, Enum.EasingStyle.Back), { Size = Vector3.new(1.8, 1.8, 1.8) * (1 - i / 30) }):Play()
				task.wait(0.07)
			end
		end)
	end
	st:wait(1.8)
	st:shake(18)
	TweenService:Create(rift, TweenInfo.new(0.6), { Size = Vector3.new(14, 0.4, 34) }):Play()
	-- le couteau sort de l'abîme, rayon de lumière depuis la surface
	local up = O + Vector3.new(0, 12, 0)
	local knife = st:knife(k, 4, CFrame.new(O + Vector3.new(0, -4, 0)) * CFrame.Angles(math.pi / 2, 0, 0))
	local top = st:part(Vector3.new(1, 1, 1), CFrame.new(up + Vector3.new(0, 120, 0)), CYAN)
	top.Transparency = 1
	local a0, a1 = Instance.new("Attachment"), Instance.new("Attachment")
	a0.Parent, a1.Parent = top, rift
	local ray = Instance.new("Beam")
	ray.Attachment0, ray.Attachment1 = a0, a1
	ray.Color = ColorSequence.new(Color3.fromHex("#9affff"))
	ray.LightEmission = 1
	ray.FaceCamera = true
	ray.Width0, ray.Width1 = 2, 10
	ray.Transparency = NumberSequence.new(0.6, 0.2)
	ray.Parent = top
	local t0 = os.clock()
	while os.clock() - t0 < 1.6 and not st.skip do
		local kk = (os.clock() - t0) / 1.6
		knife:PivotTo(CFrame.new((O + Vector3.new(0, -4, 0)):Lerp(up, kk)) * CFrame.Angles(math.pi / 2 * (1 - kk), kk * 5, 0))
		Kit.STEP:Wait()
	end
	st:sound("pulse")
	st:flash(Color3.fromHex("#9affff"), 0.9)
	st:shockwave(O + Vector3.new(0, 0.5, 0), 60, CYAN, 1)
	local core = st:part(Vector3.new(1, 1, 1), CFrame.new(up), CYAN)
	core.Transparency = 1
	st:light(core, CYAN, 30, 3)
	st:emit(core, { color = CYAN, rate = 40, size = 0.5, speed = 3, life = 2 })
	st:spin(knife, CFrame.new(up), 1.2)
	st:orbit(up, 17, 1, 0.4, 3.6)
	st:wait(3.6)
end

return Scene

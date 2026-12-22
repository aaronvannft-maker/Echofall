--!nonstrict
-- Tempête de glace (1 sur 5 000) : dans le blizzard, des cristaux géants jaillissent du sol en couronne
-- autour d'un bloc de glace ; le bloc se fend, éclate, et le couteau gelé flotte au milieu du givre.
local TweenService = game:GetService("TweenService")
local Kit = require(script.Parent.Parent.Kit)

local Scene = {}
Scene.SKY = { clock = 16, brightness = 1.5, ambient = Color3.fromRGB(150, 175, 205), fog = Color3.fromRGB(215, 232, 245), fogEnd = 190, tint = Color3.fromRGB(215, 240, 255) }
local ICE = Color3.fromHex("#9fe3ff")
local FROST = Color3.fromHex("#e6f8ff")

function Scene.play(st, k)
	local O = Kit.ORIGIN
	st:ground(Color3.fromRGB(235, 242, 250), Enum.Material.Snow)
	local sky = st:part(Vector3.new(200, 1, 200), CFrame.new(O + Vector3.new(0, 40, 0)), FROST)
	sky.Transparency = 1
	local snow = st:emit(sky, { color = Color3.new(1, 1, 1), rate = 350, size = 0.35, sizeEnd = 0.25, speed = 20, life = 3, spread = 25, accel = Vector3.new(30, -10, 8), light = 0.1, transp = 0.2 })
	snow.EmissionDirection = Enum.NormalId.Bottom
	local center = O + Vector3.new(0, 6, 0)
	local block = st:part(Vector3.new(6, 11, 6), CFrame.new(center), ICE, Enum.Material.Glass)
	block.Transparency = 0.45
	local knife = st:knife(k, 4, CFrame.new(center) * CFrame.Angles(-math.pi / 2, 0, 0))
	st:camera(CFrame.lookAt(O + Vector3.new(0, 10, 60), center), 0, 60)
	st:orbit(center, 34, 8, 0.35, 6.2)
	-- couronnes de cristaux
	for ringN, R in { 22, 13 } do
		local n = if ringN == 1 then 14 else 9
		for i = 1, n do
			local a = i / n * math.pi * 2 + ringN
			local h = math.random(10, 22) / ringN
			local base = O + Vector3.new(math.cos(a) * R, 0, math.sin(a) * R)
			local tilt = CFrame.lookAt(base, base + Vector3.new(math.cos(a), 2.5, math.sin(a)))
			local c = st:part(Vector3.new(2.2, 2.2, 0.1), tilt * CFrame.Angles(-math.pi / 2, 0, 0), ICE, Enum.Material.Ice)
			task.delay(0.15 * i + ringN * 1.2, function()
				if c.Parent then
					TweenService:Create(c, TweenInfo.new(0.5, Enum.EasingStyle.Back), { Size = Vector3.new(2.2, h * 2, 2.2), CFrame = tilt * CFrame.new(0, 0, -h) * CFrame.Angles(-math.pi / 2, 0, 0) }):Play()
					st:shake(3)
					st:sound("shard", 0.5)
				end
			end)
		end
	end
	st:wait(4.4)
	-- le bloc se fend
	for _ = 1, 6 do
		st:part(Vector3.new(0.12, math.random(4, 9), 0.12), block.CFrame * CFrame.new(math.random(-25, 25) / 10, 0, -3.05) * CFrame.Angles(0, 0, math.random(-6, 6) / 10), FROST, Enum.Material.Neon)
		st:shake(6)
		st:wait(0.18)
	end
	st:camera(CFrame.lookAt(center + Vector3.new(0, 2, 18), center), 0.6, 50)
	st:wait(0.7)
	-- éclatement
	st:sound("shieldbreak")
	st:flash(FROST, 0.8)
	st:shake(35)
	st:shockwave(O + Vector3.new(0, 0.3, 0), 50, ICE, 0.8)
	for _ = 1, 22 do
		local shard = st:part(Vector3.new(math.random(5, 15) / 10, math.random(10, 30) / 10, math.random(3, 8) / 10), block.CFrame * CFrame.new(math.random(-25, 25) / 10, math.random(-50, 50) / 10, math.random(-25, 25) / 10), ICE, Enum.Material.Glass)
		shard.Transparency = 0.3
		local dir = (shard.Position - center).Unit
		st:throw(shard, dir * math.random(20, 45) + Vector3.new(0, 15, 0), 50, O.Y, 2.5)
	end
	block:Destroy()
	local core = st:part(Vector3.new(1, 1, 1), CFrame.new(center + Vector3.new(0, 2, 0)), FROST)
	core.Transparency = 1
	st:light(core, ICE, 28, 3)
	st:emit(core, { color = FROST, rate = 50, size = 0.5, speed = 4, life = 1.5 })
	st:spin(knife, CFrame.new(center + Vector3.new(0, 2, 0)), 1.2)
	st:orbit(center + Vector3.new(0, 2, 0), 16, 2, 0.4, 3.4)
	st:wait(3.4)
end

return Scene

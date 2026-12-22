--!nonstrict
-- Foudre dans le rocher (1 sur 2 000) : sous l'orage, un couteau planté dans un rocher. La foudre frappe
-- trois fois, le rocher se fissure de lumière ; au quatrième éclair il vole en éclats et le couteau s'élève.
local Kit = require(script.Parent.Parent.Kit)

local Scene = {}
Scene.SKY = { clock = 0, ambient = Color3.fromRGB(30, 38, 60), fog = Color3.fromRGB(30, 36, 48), fogEnd = 320, tint = Color3.fromRGB(200, 225, 255) }
local BLUE = Color3.fromHex("#3dd6ff")
local WHITE = Color3.fromHex("#e8fbff")

function Scene.play(st, k)
	local O = Kit.ORIGIN
	st:ground(Color3.fromRGB(40, 44, 50), Enum.Material.Slate)
	local rain = st:part(Vector3.new(220, 1, 220), CFrame.new(O + Vector3.new(0, 90, 0)), WHITE)
	rain.Transparency = 1
	local drops = st:emit(rain, { color = Color3.fromRGB(170, 190, 220), rate = 400, size = 0.15, sizeEnd = 0.15, speed = 90, life = 1.2, spread = 2, light = 0.2, transp = 0.5 })
	drops.EmissionDirection = Enum.NormalId.Bottom
	local rocks = st:rock(CFrame.new(O + Vector3.new(0, 3.5, 0)), 9)
	-- couteau planté, lame vers le bas
	local top = O + Vector3.new(0, 10.5, 0)
	local knife = st:knife(k, 4, CFrame.new(top) * CFrame.Angles(-math.pi / 2, 0, 0))
	local spark = st:part(Vector3.new(1, 1, 1), CFrame.new(top), BLUE)
	spark.Transparency = 1
	local glow = st:light(spark, BLUE, 25, 0)
	st:camera(CFrame.lookAt(O + Vector3.new(-30, 6, 38), top), 0, 55)
	st:camera(CFrame.lookAt(O + Vector3.new(-14, 5, 20), top - Vector3.new(0, 2, 0)), 6, 50)
	local cracks = {}
	for hit = 1, 3 do
		st:wait(1.4)
		local from = top + Vector3.new(math.random(-30, 30), 140, math.random(-30, 30))
		st:bolt(from, top, WHITE, 0.8, 0.35)
		st:bolt(from + Vector3.new(4, 0, 0), top, BLUE, 0.4, 0.3)
		st:flash(WHITE, 0.35)
		st:shake(10 + hit * 6)
		glow.Brightness = hit * 2
		-- fissures lumineuses sur le rocher
		for _ = 1, 4 do
			local r = rocks[math.random(1, #rocks)]
			local c = st:part(Vector3.new(0.25, 0.25, r.Size.Z * 1.05), r.CFrame * CFrame.Angles(0, math.random() * 3, math.random() * 3), BLUE, Enum.Material.Neon)
			table.insert(cracks, c)
		end
	end
	st:wait(1.2)
	-- le grand éclair : le rocher explose
	local from = top + Vector3.new(0, 160, 0)
	for i = 1, 3 do
		st:bolt(from + Vector3.new(i * 3 - 6, 0, 0), top, if i == 2 then WHITE else BLUE, 1.2, 0.5)
	end
	st:flash(Color3.new(1, 1, 1), 1)
	st:shake(45)
	st:shockwave(O + Vector3.new(0, 0.3, 0), 60, BLUE, 0.9)
	for _, p in rocks do
		local dir = (p.Position - O) * Vector3.new(1, 0, 1)
		dir = if dir.Magnitude > 0.1 then dir.Unit else Vector3.xAxis
		st:throw(p, dir * math.random(30, 55) + Vector3.new(0, math.random(25, 45), 0), 70, O.Y - 2, 3)
	end
	for _, c in cracks do
		c:Destroy()
	end
	st:sound("shieldbreak")
	-- le couteau s'élève, crépitant d'électricité
	local up = O + Vector3.new(0, 12, 0)
	local t0 = os.clock()
	st:emit(spark, { color = BLUE, rate = 80, size = 0.5, speed = 12, life = 0.4 })
	glow.Brightness = 6
	task.spawn(function()
		while knife.Parent and os.clock() - t0 < 1.2 do
			local kk = (os.clock() - t0) / 1.2
			knife:PivotTo(CFrame.new(top:Lerp(up, kk)) * CFrame.Angles(-math.pi / 2 + kk * math.pi / 2, kk * 4, 0))
			spark.CFrame = knife:GetPivot()
			task.wait()
		end
		st:spin(knife, CFrame.new(up), 1.6)
	end)
	task.spawn(function()
		for _ = 1, 6 do
			if not knife.Parent then
				break
			end
			st:bolt(up + Vector3.new(math.random(-6, 6), math.random(-3, 6), math.random(-6, 6)), up, BLUE, 0.2, 0.15)
			task.wait(0.35)
		end
	end)
	st:orbit(up, 16, 2, 0.45, 3.6)
	st:wait(3.6)
end

return Scene

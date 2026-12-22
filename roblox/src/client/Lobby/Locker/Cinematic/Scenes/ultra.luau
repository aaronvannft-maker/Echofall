--!nonstrict
-- Couteau ultra (moins rare que les Légendes) : courte scène. Une colonne de lumière aux couleurs de la
-- finition tombe du ciel, le couteau descend dedans en tournant, se plante, et une onde de choc balaie le sol.
local Kit = require(script.Parent.Parent.Kit)
local Cosmetics = require(game:GetService("ReplicatedStorage").Shared.Data.Cosmetics)

local Scene = {}
Scene.SKY = { clock = 0, ambient = Color3.fromRGB(35, 30, 50), fog = Color3.fromRGB(6, 5, 12), fogEnd = 300, tint = Color3.fromRGB(235, 230, 255) }

function Scene.play(st, k)
	local O = Kit.ORIGIN
	local f = Cosmetics.FINISHES[k.f] or {}
	local c1 = Color3.fromHex((f.cols and f.cols[2]) or "#ff3df0")
	local c2 = Color3.fromHex((f.cols and (f.cols[3] or f.cols[2])) or "#ffffff")
	local floor = st:ground(Color3.fromRGB(12, 10, 16), Enum.Material.Glass)
	floor.Reflectance = 0.3
	local column = st:part(Vector3.new(200, 6, 6), CFrame.new(O + Vector3.new(0, 100, 0)) * CFrame.Angles(0, 0, math.pi / 2), c1, Enum.Material.Neon, Enum.PartType.Cylinder)
	column.Transparency = 0.6
	local top = O + Vector3.new(0, 40, 0)
	local stand = O + Vector3.new(0, 3.4, 0)
	local knife = st:knife(k, 4, CFrame.new(top))
	local glow = st:part(Vector3.new(1, 1, 1), CFrame.new(top), c1)
	glow.Transparency = 1
	st:light(glow, c1, 30, 3)
	st:emit(glow, { color = ColorSequence.new(c1, c2), rate = 50, size = 0.6, speed = 4, life = 1 })
	st:camera(CFrame.lookAt(O + Vector3.new(0, 6, 26), top), 0, 55)
	st:sound("riser")
	local t0 = os.clock()
	while os.clock() - t0 < 1.6 and not st.skip do
		local kk = ((os.clock() - t0) / 1.6) ^ 2
		local p = top:Lerp(stand, kk)
		knife:PivotTo(CFrame.new(p) * CFrame.Angles(-math.pi / 2, kk * 12, 0))
		glow.CFrame = CFrame.new(p)
		st:camera(CFrame.lookAt(O + Vector3.new(0, 6, 26), p))
		Kit.STEP:Wait()
	end
	knife:PivotTo(CFrame.new(stand) * CFrame.Angles(-math.pi / 2, 0, 0))
	st:flash(c2, 0.5)
	st:shake(22)
	st:shockwave(O + Vector3.new(0, 0.3, 0), 45, c1, 0.8)
	column.Transparency = 0.85
	st:orbit(stand, 12, 3, 0.35, 2.6)
	st:wait(2.6)
end

return Scene

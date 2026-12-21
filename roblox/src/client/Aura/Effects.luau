--!nonstrict
-- Les effets d'une aura, construits en pièces lumineuses, faisceaux, traînées et particules (textures
-- intégrées à Roblox, aucun fichier à importer). Chaque palier garde ceux du palier d'en dessous :
--  1 rare       : halo de lumière, traînée quand on bouge, étincelles
--  2 épique     : spirale qui monte du sol, éclats en orbite
--  3 légendaire : deux anneaux gyroscopiques, petit faisceau vertical
--  4 mythique   : ailes de lumière (ou éclats noirs pour les héros du Vide), éclairs, onde de choc au sol
--  5 ultra      : colonne jusqu'au ciel, soleil (ou trou noir) au-dessus de la tête, hexagones au sol
-- build rend un objet { step(t, dt, root: CFrame), firstPerson(on), destroy() }.
local Effects = {}
local SPARK = "rbxasset://textures/particles/sparkles_main.dds"
local UP = Vector3.yAxis

local function neon(folder: Instance, size: Vector3, color: Color3, mat: Enum.Material?): Part
	local p = Instance.new("Part")
	p.Anchored = true
	p.CanCollide = false
	p.CanQuery = false
	p.CanTouch = false
	p.CastShadow = false
	p.Material = mat or Enum.Material.Neon
	p.Color = color
	p.Size = size
	p.Parent = folder
	return p
end

local function att(parent: Instance, pos: Vector3): Attachment
	local a = Instance.new("Attachment")
	a.Position = pos
	a.Parent = parent
	return a
end

local function beam(a0: Attachment, a1: Attachment, color: Color3, w0: number, w1: number): Beam
	local b = Instance.new("Beam")
	b.Attachment0, b.Attachment1 = a0, a1
	b.Color = ColorSequence.new(color)
	b.LightEmission = 1
	b.LightInfluence = 0
	b.FaceCamera = true
	b.Width0, b.Width1 = w0, w1
	b.Segments = 12
	b.Parent = a0.Parent
	return b
end

-- anneau fait de deux faisceaux courbés en demi-cercles autour du centre d'une pièce porteuse
local function ring(carrier: Part, r: number, color: Color3, width: number): { Beam }
	local a, b = att(carrier, Vector3.new(r, 0, 0)), att(carrier, Vector3.new(-r, 0, 0))
	a.Axis, b.Axis = Vector3.new(0, 0, 1), Vector3.new(0, 0, 1)
	local k = r * 4 / 3
	local top = beam(a, b, color, width, width)
	top.FaceCamera = false
	top.CurveSize0, top.CurveSize1 = k, -k
	local bottom = beam(a, b, color, width, width)
	bottom.FaceCamera = false
	bottom.CurveSize0, bottom.CurveSize1 = -k, k
	return { top, bottom }
end

local function emitter(parent: Instance, color: Color3, rate: number, size: number, speed: number, life: number): ParticleEmitter
	local e = Instance.new("ParticleEmitter")
	e.Texture = SPARK
	e.Color = ColorSequence.new(color)
	e.LightEmission = 1
	e.LightInfluence = 0
	e.Rate = rate
	e.Lifetime = NumberRange.new(life * 0.6, life)
	e.Speed = NumberRange.new(math.min(speed * 0.5, speed), math.max(speed * 0.5, speed))
	e.SpreadAngle = Vector2.new(180, 180)
	e.Size = NumberSequence.new({ NumberSequenceKeypoint.new(0, size), NumberSequenceKeypoint.new(1, 0) })
	e.Transparency = NumberSequence.new(0.2, 1)
	e.Parent = parent
	return e
end

-- hexagone plat : trois rectangles tournés de 60°
local function hex(folder: Instance, s: number, color: Color3): { Part }
	local out = {}
	for _ = 1, 3 do
		table.insert(out, neon(folder, Vector3.new(s * math.sqrt(3), 0.08, s), color))
	end
	return out
end

-- color : couleur du héros ; tier 1..5 ; fx : variante (« void » : sombre) ; low : qualité réduite (mobile)
function Effects.build(folder: Folder, color: Color3, tier: number, fx: string?, low: boolean)
	local void = fx == "void"
	local light = color:Lerp(Color3.new(1, 1, 1), 0.35)
	local rate = if low then 1 / 3 else 1
	local moving: { { part: BasePart, at: (t: number, root: CFrame) -> CFrame, ground: boolean? } } = {}
	local hideInFp: { Instance } = {} -- masqués en vue 1re personne (sauf effets au sol)
	local timers = { bolt = 1.5, wave = 2 }

	-- porteur : suit le personnage, tient lumière, traînée, étincelles et faisceaux
	local carrier = neon(folder, Vector3.new(0.2, 0.2, 0.2), color)
	carrier.Transparency = 1
	table.insert(moving, { part = carrier, at = function(_, root)
		return root
	end })
	local glow = Instance.new("PointLight")
	glow.Color = color
	glow.Range = 6 + tier * 2
	glow.Brightness = 0.8 + tier * 0.3
	glow.Parent = carrier
	local trail = Instance.new("Trail")
	trail.Attachment0, trail.Attachment1 = att(carrier, Vector3.new(0, 1.2, 0)), att(carrier, Vector3.new(0, -1.2, 0))
	trail.Color = ColorSequence.new(color)
	trail.Transparency = NumberSequence.new(0.35, 1)
	trail.Lifetime = 0.3 + tier * 0.06
	trail.LightEmission = 1
	trail.Parent = carrier
	local sparks = emitter(carrier, color, (3 + tier * 3) * rate, 0.25 + tier * 0.05, 1.5, 0.9)
	table.insert(hideInFp, trail)
	table.insert(hideInFp, sparks)

	if tier >= 2 then
		-- spirale qui monte du sol
		for i = 0, 2 do
			local ball = neon(folder, Vector3.new(0.35, 0.35, 0.35), light)
			ball.Shape = Enum.PartType.Ball
			table.insert(moving, { part = ball, ground = true, at = function(t, root)
				local k = (t * 0.55 + i / 3) % 1
				local a = t * 3 + i * math.pi * 2 / 3
				return CFrame.new(root.Position + Vector3.new(math.cos(a) * 2.1, -2.9 + k * 5, math.sin(a) * 2.1))
			end })
		end
		-- éclats en orbite à hauteur du torse
		for i = 0, 3 do
			local shard = neon(folder, Vector3.new(0.22, 0.6, 0.22), color)
			table.insert(moving, { part = shard, at = function(t, root)
				local a = t * 1.6 + i * math.pi / 2
				return CFrame.new(root.Position + Vector3.new(math.cos(a) * 2.6, 0.4 + math.sin(t * 2 + i) * 0.4, math.sin(a) * 2.6)) * CFrame.Angles(t * 2, a, 0.6)
			end })
		end
	end

	if tier >= 3 then
		-- anneaux gyroscopiques
		for i = 1, 2 do
			local c = neon(folder, Vector3.new(0.1, 0.1, 0.1), color)
			c.Transparency = 1
			for _, b in ring(c, 3 + i * 0.35, if i == 1 then color else light, 0.12) do
				table.insert(hideInFp, b)
			end
			table.insert(moving, { part = c, at = function(t, root)
				local s = if i == 1 then 1 else -1.3
				return CFrame.new(root.Position + Vector3.new(0, 0.3, 0)) * CFrame.Angles(t * 0.9 * s, t * 1.4, t * 0.6 * s)
			end })
		end
		-- petit faisceau vertical
		local b = beam(att(carrier, Vector3.new(0, -3, 0)), att(carrier, Vector3.new(0, 7, 0)), color, 0.7, 0.1)
		b.Transparency = NumberSequence.new({ NumberSequenceKeypoint.new(0, 0.2), NumberSequenceKeypoint.new(1, 1) })
		table.insert(hideInFp, b)
	end

	if tier >= 4 then
		if void then
			-- éclats noirs en orbite désordonnée
			for i = 0, 5 do
				local shard = neon(folder, Vector3.new(0.35, 0.9, 0.35), Color3.fromHex("#07020d"), Enum.Material.Glass)
				table.insert(moving, { part = shard, at = function(t, root)
					local a = t * (0.8 + i * 0.13) + i
					local r = 3.2 + math.sin(t * 1.7 + i) * 0.6
					return CFrame.new(root.Position + Vector3.new(math.cos(a) * r, 1 + math.sin(t + i * 2) * 1.2, math.sin(a) * r)) * CFrame.Angles(t + i, t * 0.7, i)
				end })
			end
		else
			-- ailes de lumière : trois plumes de chaque côté, qui battent lentement
			for side = -1, 1, 2 do
				for f = 1, if low then 2 else 3 do
					local feather = neon(folder, Vector3.new(0.08, 0.35, 1.4 + f * 0.6), light)
					table.insert(hideInFp, feather)
					table.insert(moving, { part = feather, at = function(t, root)
						local flap = math.sin(t * 2) * 0.25
						return root * CFrame.new(side * 0.45, 1.1, 0.55) * CFrame.Angles(0, side * (0.9 + flap), 0) * CFrame.Angles(0.5 - f * 0.25, 0, 0) * CFrame.new(0, 0, (0.7 + f * 0.3))
					end })
				end
			end
		end
	end

	if tier >= 5 then
		-- colonne jusqu'au ciel
		local col = beam(att(carrier, Vector3.new(0, -3, 0)), att(carrier, Vector3.new(0, 160, 0)), color, 2.6, 2.6)
		col.Transparency = NumberSequence.new({ NumberSequenceKeypoint.new(0, 0.1), NumberSequenceKeypoint.new(0.7, 0.5), NumberSequenceKeypoint.new(1, 1) })
		table.insert(hideInFp, col)
		-- soleil ou trou noir au-dessus de la tête
		local orb = neon(folder, Vector3.new(1.5, 1.5, 1.5), if void then Color3.new(0, 0, 0) else light, if void then Enum.Material.SmoothPlastic else Enum.Material.Neon)
		orb.Shape = Enum.PartType.Ball
		if void then
			ring(orb, 1.4, color, 0.25)
			local pull = emitter(orb, color, 14 * rate, 0.3, -4, 0.9)
			pull.EmissionDirection = Enum.NormalId.Top
			pull.Shape = Enum.ParticleEmitterShape.Sphere
			pull.ShapeStyle = Enum.ParticleEmitterShapeStyle.Surface
			orb.Size = Vector3.new(1.2, 1.2, 1.2)
		else
			local sun = Instance.new("PointLight")
			sun.Color = light
			sun.Range = 18
			sun.Brightness = 2
			sun.Parent = orb
			emitter(orb, light, 10 * rate, 0.45, 1, 1)
		end
		table.insert(moving, { part = orb, at = function(t, root)
			return CFrame.new(root.Position + Vector3.new(0, 5.2 + math.sin(t * 1.5) * 0.25, 0)) * CFrame.Angles(t * 0.8, t, 0)
		end })
		-- hexagones au sol
		if not low then
			for i = 0, 5 do
				for j, p in hex(folder, 0.7, color) do
					table.insert(moving, { part = p, ground = true, at = function(t, root)
						local a = t * 0.5 + i * math.pi / 3
						return CFrame.new(root.Position + Vector3.new(math.cos(a) * 4.2, -2.85 + math.sin(t * 2 + i) * 0.1, math.sin(a) * 4.2)) * CFrame.Angles(0, t + j * math.pi / 3, 0)
					end })
				end
			end
		end
	end

	-- éclair : six segments en zigzag depuis le ciel, effacés en un quart de seconde
	local function bolt(root: CFrame)
		local x, z = math.random(-40, 40) / 10, math.random(-40, 40) / 10
		local from = root.Position + Vector3.new(x, 18, z)
		local to = root.Position + Vector3.new(x * 0.3, -3, z * 0.3)
		local prev = from
		for i = 1, 6 do
			local k = i / 6
			local p = from:Lerp(to, k) + (if i < 6 then Vector3.new(math.random(-12, 12) / 10, 0, math.random(-12, 12) / 10) else Vector3.zero)
			local seg = neon(folder, Vector3.new(0.15, 0.15, (p - prev).Magnitude), light)
			seg.CFrame = CFrame.lookAt((p + prev) / 2, p)
			task.delay(0.25, seg.Destroy, seg)
			prev = p
		end
	end
	-- onde de choc au sol
	local function wave(root: CFrame)
		local w = neon(folder, Vector3.new(0.1, 2, 2), color)
		w.Shape = Enum.PartType.Cylinder
		local base = CFrame.new(root.Position - Vector3.new(0, 2.9, 0)) * CFrame.Angles(0, 0, math.pi / 2)
		w.CFrame = base
		task.spawn(function()
			local t0 = os.clock()
			while w.Parent and os.clock() - t0 < 0.6 do
				local k = (os.clock() - t0) / 0.6
				w.Size = Vector3.new(0.1, 2 + k * 16, 2 + k * 16)
				w.CFrame = base
				w.Transparency = 0.2 + k * 0.8
				task.wait()
			end
			w:Destroy()
		end)
	end

	local parts, cfs = {}, {}
	for i, m in moving do
		parts[i] = m.part
	end
	local fp = false
	return {
		step = function(t: number, dt: number, root: CFrame)
			-- seul le cap du personnage compte (pas d'inclinaison)
			local look = root.LookVector * Vector3.new(1, 0, 1)
			local flat = if look.Magnitude > 0.01 then CFrame.lookAt(root.Position, root.Position + look, UP) else CFrame.new(root.Position)
			for i, m in moving do
				cfs[i] = m.at(t, flat)
			end
			workspace:BulkMoveTo(parts, cfs, Enum.BulkMoveMode.FireCFrameChanged)
			if tier >= 4 and not low then
				timers.bolt -= dt
				timers.wave -= dt
				if timers.bolt <= 0 then
					timers.bolt = math.random(25, 45) / 10
					bolt(flat)
				end
				if timers.wave <= 0 then
					timers.wave = 4
					wave(flat)
				end
			end
		end,
		-- en vue 1re personne, on ne garde que les effets au sol (sinon ils masquent la vue)
		firstPerson = function(on: boolean)
			if on == fp then
				return
			end
			fp = on
			for _, m in moving do
				if not m.ground and m.part ~= carrier then
					m.part.LocalTransparencyModifier = if on then 1 else 0
				end
			end
			for _, x in hideInFp do
				if x:IsA("BasePart") then
					x.LocalTransparencyModifier = if on then 1 else 0
				else
					(x :: any).Enabled = not on
				end
			end
		end,
		destroy = function()
			folder:Destroy()
		end,
	}
end

return Effects

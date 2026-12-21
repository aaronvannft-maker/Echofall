--!nonstrict
-- Éléments qui tournent autour d'un couteau « Légende » : un thème par couteau (lames fantômes, rochers
-- et arcs électriques, cristaux de glace, sphère du Vide, gouttes de lave, bulles des abysses, météores).
-- Le même dessin sert dans la vitrine du casier (fenêtre 3D, sans particules) et autour du héros en partie.
-- Orbit.build(parent, legend, world) → { step(t, cf, scale), destroy } ; cf : centre, scale : rayon en studs.
local Orbit = {}

local function hex(s: string): Color3
	return Color3.fromHex(s)
end

-- piece : taille, couleur, matière, forme, transparence
local THEMES = {
	mille_echos = { n = 6, speed = 1.1, tilt = 0.25, piece = { Vector3.new(0.12, 0.35, 1.4), hex("#b9a6ff"), Enum.Material.Neon, nil, 0.45 }, bob = 0.15, face = true },
	foudre_roc = { n = 3, speed = 0.7, tilt = 0.4, piece = { Vector3.new(0.6, 0.5, 0.6), hex("#5a5866"), Enum.Material.Slate }, arcs = hex("#3dd6ff") },
	tempete_glace = { n = 6, speed = 0.9, tilt = 0.15, piece = { Vector3.new(0.25, 0.9, 0.25), hex("#9fe3ff"), Enum.Material.Ice, nil, 0.15 }, spinSelf = 3 },
	forge_vide = { n = 1, speed = 0.8, tilt = 0.5, piece = { Vector3.new(0.7, 0.7, 0.7), hex("#000000"), Enum.Material.SmoothPlastic, Enum.PartType.Ball }, ring = hex("#b04dff"), runes = hex("#ff5ef0") },
	eruption = { n = 4, speed = 1.3, tilt = 0.35, piece = { Vector3.new(0.4, 0.4, 0.4), hex("#ff4d00"), Enum.Material.Neon, Enum.PartType.Ball }, bob = 0.3 },
	abysse_noir = { n = 8, speed = 0.6, tilt = 0, piece = { Vector3.new(0.3, 0.3, 0.3), hex("#2affd5"), Enum.Material.Neon, Enum.PartType.Ball, 0.2 }, spiral = true },
	meteore = { n = 3, speed = 1.6, tilt = 0.6, piece = { Vector3.new(0.5, 0.5, 0.5), hex("#ffd36a"), Enum.Material.Neon, Enum.PartType.Ball }, tails = hex("#ff6a1a") },
}
Orbit.THEMES = THEMES

local function part(parent: Instance, size: Vector3, color: Color3, mat: Enum.Material, shape: Enum.PartType?, transp: number?): Part
	local p = Instance.new("Part")
	p.Anchored = true
	p.CanCollide = false
	p.CanQuery = false
	p.CanTouch = false
	p.CastShadow = false
	p.Size = size
	p.Color = color
	p.Material = mat
	p.Transparency = transp or 0
	if shape then
		p.Shape = shape
	end
	p.Parent = parent
	return p
end

function Orbit.has(legend: string?): boolean
	return legend ~= nil and THEMES[legend] ~= nil
end

-- world : vrai monde (particules et lumières en plus) ; sinon fenêtre 3D
function Orbit.build(parent: Instance, legend: string, world: boolean)
	local th = THEMES[legend]
	local folder = Instance.new("Folder")
	folder.Name = "Orbit"
	folder.Parent = parent
	local pieces, tails, arcs = {}, {}, {}
	for i = 1, th.n do
		local pc = th.piece
		local p = part(folder, pc[1], pc[2], pc[3], pc[4], pc[5])
		pieces[i] = p
		if th.tails then
			-- traînée de feu : trois boules de plus en plus petites derrière le météore
			tails[i] = {}
			for j = 1, 3 do
				tails[i][j] = part(folder, pc[1] * (1 - j * 0.22), th.tails, Enum.Material.Neon, Enum.PartType.Ball, 0.2 + j * 0.2)
			end
		end
		if world then
			local l = Instance.new("PointLight")
			l.Color = th.tails or th.arcs or th.ring or pc[2]
			l.Range = 6
			l.Brightness = 1.5
			l.Parent = p
			if th.tails or legend == "eruption" then
				local e = Instance.new("ParticleEmitter")
				e.Texture = "rbxasset://textures/particles/fire_main.dds"
				e.Color = ColorSequence.new(th.tails or pc[2])
				e.LightEmission = 1
				e.Rate = 25
				e.Lifetime = NumberRange.new(0.2, 0.4)
				e.Speed = NumberRange.new(0.5, 1)
				e.Size = NumberSequence.new(0.5, 0)
				e.Parent = p
			end
		end
	end
	local ring, runes
	if th.ring then
		ring = part(folder, Vector3.new(0.05, 1.6, 1.6), th.ring, Enum.Material.Neon, Enum.PartType.Cylinder, 0.3)
		runes = {}
		for j = 1, 4 do
			runes[j] = part(folder, Vector3.new(0.08, 0.3, 0.08), th.runes, Enum.Material.Neon)
		end
	end
	if th.arcs then
		for j = 1, 3 do
			arcs[j] = part(folder, Vector3.new(0.06, 0.06, 1), th.arcs, Enum.Material.Neon, nil, 0)
		end
	end
	local api = {}
	function api.step(t: number, cf: CFrame, scale: number)
		local s = scale
		local ws = s / 2.2 -- taille des pièces proportionnelle au rayon
		local pos = {}
		for i, p in pieces do
			local a = t * th.speed * math.pi * 2 / 3 + i / th.n * math.pi * 2
			local r, h = s, 0
			if th.spiral then
				local k = (t * 0.25 + i / th.n) % 1
				r = s * (0.4 + k * 0.6)
				h = (k - 0.5) * s * 1.6
			end
			if th.bob then
				h += math.sin(t * 3 + i) * th.bob * s
			end
			local local_ = CFrame.Angles(th.tilt, 0, 0) * CFrame.new(math.cos(a) * r, h, math.sin(a) * r)
			local at = cf * local_
			pos[i] = at.Position
			p.Size = th.piece[1] * ws
			if th.face then
				-- lame fantôme tangente à l'orbite
				p.CFrame = CFrame.lookAt(at.Position, (cf * CFrame.Angles(th.tilt, 0, 0) * CFrame.new(math.cos(a + 0.3) * r, h, math.sin(a + 0.3) * r)).Position)
			elseif th.spinSelf then
				p.CFrame = CFrame.new(at.Position) * CFrame.Angles(0.4, t * th.spinSelf + i, 0.3)
			else
				p.CFrame = CFrame.new(at.Position) * CFrame.Angles(t + i, t * 0.7, 0)
			end
			local trail = tails[i]
			if trail then
				for j, tp in trail do
					local b = a - j * 0.22
					tp.Size = th.piece[1] * ws * (1 - j * 0.22)
					tp.CFrame = cf * CFrame.Angles(th.tilt, 0, 0) * CFrame.new(math.cos(b) * r, h, math.sin(b) * r)
				end
			end
		end
		if ring then
			local c = pos[1]
			ring.Size = Vector3.new(0.05, 1.6, 1.6) * ws
			ring.CFrame = CFrame.new(c) * CFrame.Angles(0.5, t * 2, math.pi / 2)
			for j, rp in runes do
				local b = t * 3 + j / 4 * math.pi * 2
				rp.Size = Vector3.new(0.08, 0.3, 0.08) * ws
				rp.CFrame = CFrame.new(c + Vector3.new(math.cos(b), 0, math.sin(b)) * 1.1 * ws)
			end
		end
		if #arcs > 0 then
			-- arcs électriques entre les rochers, qui clignotent
			for j, ap in arcs do
				local a, b = pos[j], pos[j % #pieces + 1]
				local on = math.sin(t * 17 + j * 2) > 0.2
				ap.Transparency = if on then 0 else 1
				ap.Size = Vector3.new(0.06 * ws, 0.06 * ws, (b - a).Magnitude)
				ap.CFrame = CFrame.lookAt((a + b) / 2, b)
			end
		end
	end
	function api.destroy()
		folder:Destroy()
	end
	return api
end

return Orbit

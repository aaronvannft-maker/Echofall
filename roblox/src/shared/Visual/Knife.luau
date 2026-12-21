--!nonstrict
-- Modèle 3D d'un couteau, construit en pièces (pas de fichier à importer) : six silhouettes
-- (pliant, chasse, baïonnette, karambit, papillon, griffe), aux couleurs de leur finition.
-- La lame pointe vers -Z (comme les canons des armes) ; la pièce « Handle » est la poignée.
-- Longueur totale d'environ 1,5 stud, à la taille de la main d'un personnage.
local Cosmetics = require("../Data/Cosmetics") :: any

local Knife = {}

local function part(m: Model, name: string, size: Vector3, cf: CFrame, color: Color3, mat: Enum.Material, wedge: boolean?): BasePart
	local p = Instance.new(if wedge then "WedgePart" else "Part")
	p.Name = name
	p.Size = size
	p.CFrame = cf
	p.Color = color
	p.Material = mat
	p.CanCollide = false
	p.CanQuery = false
	p.CanTouch = false
	p.Massless = true
	p.CastShadow = false
	p.Anchored = true
	p.Parent = m
	return p
end

-- lame droite de longueur len partant de z0 vers -Z, pointe en biseau
local function straight(m, z0: number, len: number, h: number, look)
	local body = len * 0.78
	part(m, "blade", Vector3.new(0.05, h, body), CFrame.new(0, h * 0.1, z0 - body / 2), look.blade, look.mat)
	-- pointe : un coin dont l'arête basse remonte vers l'avant
	part(m, "blade", Vector3.new(0.05, h, len - body), CFrame.new(0, h * 0.1, z0 - body - (len - body) / 2) * CFrame.Angles(0, math.pi, 0), look.blade, look.mat, true)
	if look.glow then
		part(m, "glow", Vector3.new(0.055, 0.025, body * 0.9), CFrame.new(0, h * 0.1 - h / 2 + 0.02, z0 - body / 2), look.glow, Enum.Material.Neon)
	end
end

-- lame courbe : n segments qui tournent peu à peu (karambit, griffe)
local function curved(m, origin: CFrame, n: number, seg: number, bend: number, h: number, look)
	local cf = origin
	for i = 1, n do
		local w = h * (1 - (i - 1) / (n + 1) * 0.6)
		local piece = part(m, "blade", Vector3.new(0.05, w, seg), cf * CFrame.new(0, 0, -seg / 2), look.blade, look.mat)
		if look.glow and i < n then
			part(m, "glow", Vector3.new(0.055, 0.025, seg), piece.CFrame * CFrame.new(0, w / 2 - 0.01, 0), look.glow, Enum.Material.Neon)
		end
		cf = cf * CFrame.new(0, 0, -seg) * CFrame.Angles(bend, 0, 0)
	end
end

local function ring(m, center: CFrame, r: number, color: Color3, mat)
	for i = 0, 9 do
		local a = i / 10 * math.pi * 2
		part(m, "ring", Vector3.new(0.05, 0.06, r * 0.7), center * CFrame.Angles(a, 0, 0) * CFrame.new(0, r, 0), color, mat)
	end
end

local BUILD = {}

function BUILD.pliant(m, look)
	part(m, "grip", Vector3.new(0.12, 0.13, 0.6), CFrame.new(0, 0, 0.3), look.grip, Enum.Material.SmoothPlastic)
	part(m, "bolster", Vector3.new(0.13, 0.15, 0.06), CFrame.new(0, 0, 0.02), look.steel, Enum.Material.Metal)
	straight(m, 0, 0.62, 0.15, look)
end

function BUILD.chasse(m, look)
	part(m, "grip", Vector3.new(0.13, 0.15, 0.55), CFrame.new(0, -0.01, 0.32), look.grip, Enum.Material.Wood)
	for i = 0, 3 do
		part(m, "wrap", Vector3.new(0.14, 0.16, 0.03), CFrame.new(0, -0.01, 0.12 + i * 0.13), look.steel, Enum.Material.Fabric)
	end
	part(m, "guard", Vector3.new(0.09, 0.36, 0.05), CFrame.new(0, 0, 0.02), look.steel, Enum.Material.Metal)
	straight(m, 0, 0.78, 0.22, look)
end

function BUILD.baionnette(m, look)
	part(m, "grip", Vector3.new(0.12, 0.14, 0.5), CFrame.new(0, 0, 0.3), look.grip, Enum.Material.SmoothPlastic)
	part(m, "guard", Vector3.new(0.08, 0.32, 0.05), CFrame.new(0, 0.04, 0.03), look.steel, Enum.Material.Metal)
	ring(m, CFrame.new(0, 0.16, 0.03) * CFrame.Angles(0, math.pi / 2, 0), 0.06, look.steel, Enum.Material.Metal)
	straight(m, 0, 0.9, 0.18, look)
	part(m, "fuller", Vector3.new(0.056, 0.03, 0.5), CFrame.new(0, 0.04, -0.3), look.glow or look.steel, if look.glow then Enum.Material.Neon else Enum.Material.Metal)
end

function BUILD.karambit(m, look)
	part(m, "grip", Vector3.new(0.12, 0.15, 0.4), CFrame.new(0, 0, 0.22) * CFrame.Angles(-0.25, 0, 0), look.grip, Enum.Material.SmoothPlastic)
	ring(m, CFrame.new(0, -0.08, 0.5) * CFrame.Angles(0, math.pi / 2, 0), 0.11, look.steel, Enum.Material.Metal)
	curved(m, CFrame.new(0, 0.02, 0) * CFrame.Angles(0.35, 0, 0), 5, 0.13, -0.38, 0.17, look)
end

function BUILD.papillon(m, look)
	part(m, "grip", Vector3.new(0.05, 0.13, 0.62), CFrame.new(0.045, 0, 0.32), look.grip, Enum.Material.Metal)
	part(m, "grip", Vector3.new(0.05, 0.13, 0.62), CFrame.new(-0.045, 0, 0.32), look.grip, Enum.Material.Metal)
	for i = 0, 4 do
		part(m, "hole", Vector3.new(0.14, 0.05, 0.05), CFrame.new(0, 0, 0.1 + i * 0.11), look.steel, Enum.Material.Metal)
	end
	part(m, "latch", Vector3.new(0.14, 0.04, 0.08), CFrame.new(0, -0.05, 0.64), look.steel, Enum.Material.Metal)
	straight(m, 0, 0.66, 0.15, look)
end

function BUILD.griffe(m, look)
	part(m, "grip", Vector3.new(0.13, 0.16, 0.5), CFrame.new(0, 0, 0.28), look.grip, Enum.Material.SmoothPlastic)
	part(m, "core", Vector3.new(0.14, 0.22, 0.08), CFrame.new(0, 0, 0.0), look.steel, Enum.Material.Metal)
	curved(m, CFrame.new(0, 0.06, 0) * CFrame.Angles(0.25, 0, 0), 5, 0.14, -0.2, 0.15, look)
	curved(m, CFrame.new(0, -0.06, 0) * CFrame.Angles(-0.25, 0, 0) * CFrame.Angles(0, 0, math.pi), 5, 0.14, -0.2, 0.15, look)
end

-- couleurs d'une finition : lame, poignée, acier, liseré lumineux éventuel
local function lookOf(f): any
	local cols = f.cols or { "#c9ced8", "#8a93a6" }
	local c1 = Color3.fromHex(cols[1])
	local c2 = Color3.fromHex(cols[2] or cols[1])
	local last = Color3.fromHex(cols[#cols])
	return {
		blade = c1,
		grip = c2:Lerp(Color3.new(0, 0, 0), 0.35),
		steel = Color3.fromHex("#59606d"),
		mat = if (f.metal or 0) >= 0.5 then Enum.Material.Metal else Enum.Material.SmoothPlastic,
		glow = if f.glow then last else nil,
	}
end

-- k : entrée de Cosmetics.KNIVES. Rend un Model (pièces ancrées, poignée « Handle » en primaire).
function Knife.build(k): Model
	local m = Instance.new("Model")
	m.Name = "Knife"
	local look = lookOf(Cosmetics.FINISHES[k.f] or Cosmetics.FINISHES.acier)
	local build = BUILD[k.type] or BUILD.pliant
	build(m, look)
	local grip = m:FindFirstChild("grip") :: BasePart
	grip.Name = "Handle"
	m.PrimaryPart = grip
	return m
end

-- couteau tenu en main (Tool « fists ») : pièces soudées à la poignée, libres et sans masse
function Knife.tool(k): Tool
	local m = Knife.build(k)
	local handle = m.PrimaryPart :: BasePart
	local tool = Instance.new("Tool")
	tool.Name = "fists"
	tool.CanBeDropped = false
	tool.ManualActivationOnly = true
	tool.RequiresHandle = true
	tool.Grip = CFrame.new(0, -0.05, 0.1)
	tool:SetAttribute("Knife", k.id)
	for _, p in m:GetChildren() do
		if p:IsA("BasePart") then
			p.Anchored = false
			if p ~= handle then
				local w = Instance.new("WeldConstraint")
				w.Part0 = handle
				w.Part1 = p
				w.Parent = p
			end
		end
		p.Parent = tool
	end
	m:Destroy()
	return tool
end

return Knife

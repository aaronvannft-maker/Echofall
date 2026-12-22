--!nonstrict
-- Modèles des constructions du bac à sable (web : Builder.makeMesh) : mur, plateforme, rampe, tremplin
-- turbo, porte de course avec bandeau « DÉPART » ou « CP n » et rideau lumineux. Le serveur pose les vraies
-- pièces ; le client se sert du même modèle, translucide, comme aperçu (fantôme) avant de poser.
-- Le modèle porte ses données (attributs Piece, K, X, Y, Z, R, N : mètres et quarts de tour).
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Pieces = require(ReplicatedStorage.Shared.Logic.Pieces)
local Scale = require(ReplicatedStorage.Shared.World.Scale)

local S = Scale.S
local GHOST = Color3.fromHex("#7af0ff")
local INK = Color3.fromHex("#1a0f3a")
local Piece = {}

local function part(m: Model, name: string, size: Vector3, cf: CFrame, color: Color3, ghost: boolean, solid: boolean, cls: string?): BasePart
	local p = Instance.new(cls or "Part") :: BasePart
	p.Name = name
	p.Size = size
	p.CFrame = cf
	p.Anchored = true
	p.Color = if ghost then GHOST else color
	p.Material = if ghost then Enum.Material.SmoothPlastic else Enum.Material.SmoothPlastic
	p.Transparency = if ghost then 0.58 else 0
	p.CanCollide = solid and not ghost
	p.CanQuery = not ghost
	p.CanTouch = false
	p.CastShadow = not ghost
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	p.Parent = m
	return p
end

-- liseré sombre autour des arêtes (comme les arêtes dessinées du web)
local function edges(p: BasePart)
	local box = Instance.new("SelectionBox")
	box.Adornee = p
	box.Color3 = INK
	box.LineThickness = 0.06
	box.SurfaceTransparency = 1
	box.Transparency = 0.45
	box.Parent = p
end

-- texte du bandeau de la porte (les deux faces)
local function banner(p: BasePart, text: string, start: boolean)
	for _, face in { Enum.NormalId.Front, Enum.NormalId.Back } do
		local g = Instance.new("SurfaceGui")
		g.Name = "Banner" .. face.Name
		g.Face = face
		g.PixelsPerStud = 24
		g.SizingMode = Enum.SurfaceGuiSizingMode.PixelsPerStud
		g.LightInfluence = 0
		local bg = Instance.new("Frame")
		bg.Size = UDim2.fromScale(1, 1)
		bg.BackgroundColor3 = Color3.fromHex("#14102a")
		bg.Parent = g
		-- damier noir et blanc de part et d'autre (20 points au plus dans une ColorSequence, le dernier à 1)
		local grad = Instance.new("UIGradient")
		local keys = {}
		local SQ = 10
		for i = 0, SQ - 1 do
			local c = if i % 2 == 0 then Color3.new(1, 1, 1) else Color3.fromHex("#14102a")
			table.insert(keys, ColorSequenceKeypoint.new(i / SQ, c))
			table.insert(keys, ColorSequenceKeypoint.new(if i == SQ - 1 then 1 else (i + 0.999) / SQ, c))
		end
		grad.Color = ColorSequence.new(keys)
		grad.Parent = bg
		local plate = Instance.new("TextLabel")
		plate.AnchorPoint = Vector2.new(0.5, 0.5)
		plate.Position = UDim2.fromScale(0.5, 0.5)
		plate.Size = UDim2.fromScale(0.42, 0.86)
		plate.BackgroundColor3 = Color3.fromHex(if start then "#ffcf3d" else "#ff7ae0")
		plate.Font = Enum.Font.FredokaOne
		plate.TextScaled = true
		plate.TextColor3 = Color3.fromHex("#14102a")
		plate.Text = text
		plate.Name = "Label"
		plate.Parent = bg
		g.Parent = p
	end
end

-- p : { k, x, y, z, r, n?, id? } ; ghost : aperçu translucide sans collision
function Piece.make(p, ghost: boolean): Model
	local P = Pieces.DEF[p.k]
	local color = Color3.fromHex(Pieces.COLORS[p.k] or "#ffffff")
	local m = Instance.new("Model")
	m.Name = "Piece_" .. p.k
	local w, h, d = P.w * S, P.h * S, P.d * S
	local root = part(m, "Root", Vector3.one * 0.2, CFrame.identity, color, true, false)
	root.Transparency = 1
	m.PrimaryPart = root
	if p.k == "wall" or p.k == "floor" then
		local b = part(m, "Body", Vector3.new(w, h, d), CFrame.new(0, h / 2, 0), color, ghost, true)
		if not ghost then
			edges(b)
		end
	elseif p.k == "ramp" then
		-- coin : bas à l'arrière, haut à l'avant (-Z) ; la pente d'une WedgePart descend vers son avant
		local b = part(m, "Body", Vector3.new(w, h, d), CFrame.new(0, h / 2, 0) * CFrame.Angles(0, math.pi, 0), color, ghost, true, "WedgePart")
		if not ghost then
			edges(b)
		end
	elseif p.k == "boost" then
		local b = part(m, "Pad", Vector3.new(w, 0.12, d), CFrame.new(0, 0.06 * S, 0), color, ghost, false)
		if not ghost then
			b.Material = Enum.Material.Neon
			local g = Instance.new("SurfaceGui")
			g.Face = Enum.NormalId.Top
			g.LightInfluence = 0
			g.PixelsPerStud = 20
			g.SizingMode = Enum.SurfaceGuiSizingMode.PixelsPerStud
			local t = Instance.new("TextLabel")
			t.Size = UDim2.fromScale(1, 1)
			t.BackgroundTransparency = 1
			t.Font = Enum.Font.FredokaOne
			t.TextScaled = true
			t.TextColor3 = Color3.fromHex("#ff8cf0")
			t.Text = "»"
			t.Rotation = -90
			t.Parent = g
			g.Parent = b
		end
	elseif p.k == "gate" then
		for _, s in { -1, 1 } do
			local x = s * (P.w / 2 - 0.3) * S
			local pole = part(m, "Pole", Vector3.new(h, 0.8 * S, 0.8 * S), CFrame.new(x, h / 2, 0) * CFrame.Angles(0, 0, math.pi / 2), color, ghost, true)
			pole.Shape = Enum.PartType.Cylinder
		end
		local bn = part(m, "Banner", Vector3.new(w, 0.9 * S, 0.3 * S), CFrame.new(0, h - 0.45 * S, 0), color, ghost, true)
		if not ghost then
			banner(bn, "CP " .. tostring(p.n or 0), false)
			local cur = part(m, "Curtain", Vector3.new(w - 0.8 * S, h - 1.1 * S, 0.05), CFrame.new(0, (h - 1.1 * S) / 2, 0), GHOST, false, false)
			cur.Material = Enum.Material.Neon
			cur.Transparency = 0.9
			cur.CanQuery = false
		end
	end
	m:PivotTo(Piece.cframe(p))
	if p.id then
		m:SetAttribute("Piece", p.id)
		m:SetAttribute("K", p.k)
		m:SetAttribute("X", p.x)
		m:SetAttribute("Y", p.y)
		m:SetAttribute("Z", p.z)
		m:SetAttribute("R", p.r)
		m:SetAttribute("N", p.n or 0)
	end
	return m
end

-- place de la pièce (studs) : base au sol, tournée de r quarts de tour
function Piece.cframe(p): CFrame
	return CFrame.new(p.x * S, p.y * S, p.z * S) * CFrame.Angles(0, (p.r % 4) * math.pi / 2, 0)
end

-- données d'une pièce posée, d'après son modèle
function Piece.read(m: Instance)
	local id = m:GetAttribute("Piece")
	if not id then
		return nil
	end
	return { id = id, k = m:GetAttribute("K"), x = m:GetAttribute("X"), y = m:GetAttribute("Y"), z = m:GetAttribute("Z"), r = m:GetAttribute("R"), n = m:GetAttribute("N"), hex = m:GetAttribute("Hex") or 0 }
end

-- bandeau d'une porte : « DÉPART » pour la première, sinon « CP n »
function Piece.label(m: Model, text: string, start: boolean)
	local bn = m:FindFirstChild("Banner")
	if not bn then
		return
	end
	for _, g in bn:GetChildren() do
		local l = g:IsA("SurfaceGui") and g:FindFirstChild("Label", true)
		if l then
			l.Text = text
			l.BackgroundColor3 = Color3.fromHex(if start then "#ffcf3d" else "#ff7ae0")
		end
	end
end

-- teinte du fantôme : bleu si la pose est possible, rouge sinon
function Piece.tint(m: Model, ok: boolean)
	local c = if ok then GHOST else Color3.fromHex("#ff5a6a")
	for _, d in m:GetDescendants() do
		if d:IsA("BasePart") and d.Name ~= "Root" then
			d.Color = c
		end
	end
end

return Piece

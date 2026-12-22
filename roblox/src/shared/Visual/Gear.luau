--!strict
-- Équipement cosmétique du web (src/gear.js) en pièces Roblox : gants (main gantée, vue à la 1re
-- personne et vignettes du casier) et planeurs (au saut, et dans le casier).
-- Unités : 1 mètre du web = S studs (Scale), comme le reste du jeu.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local GearData = require(ReplicatedStorage.Shared.Data.Gear) :: any
local Scale = require(ReplicatedStorage.Shared.World.Scale)

local S = Scale.S
local Gear = {}

local WHITE = Color3.fromHex("#fbf8ff")
local INK = Color3.fromHex("#1a1030")

local function part(m: Model, size: Vector3, cf: CFrame, color: Color3, mat: Enum.Material?, alpha: number?, name: string?): Part
	local p = Instance.new("Part")
	p.Name = name or "Piece"
	p.Size = size
	p.CFrame = cf
	p.Color = color
	p.Material = mat or Enum.Material.SmoothPlastic
	p.Transparency = alpha or 0
	p.Anchored = true
	p.CanCollide = false
	p.CanQuery = false
	p.CanTouch = false
	p.CastShadow = false
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	p.Parent = m
	return p
end

-- ---------------------------------------------------------------- gants
function Gear.glove(id: number): any
	local list = GearData.GLOVES
	return list[((id % #list) + #list) % #list + 1]
end

-- couleurs et matière d'un gant : principale, manchette, matière, transparence, lueur
function Gear.gloveLook(id: number, playerColor: Color3): (Color3, Color3, Enum.Material, number, boolean)
	local d = Gear.glove(id)
	local col = if d.player then playerColor else Color3.fromHex(d.col)
	local acc = if d.player then playerColor:Lerp(INK, 0.45) else Color3.fromHex(d.acc)
	local mat = if d.metal then Enum.Material.Metal elseif d.glass then Enum.Material.Glass else Enum.Material.SmoothPlastic
	return col, acc, mat, if d.glass then 0.28 else 0, d.glow == true
end

-- motif du dos de la main (rayures, damier, coutures, néon, camouflage, flammes, étoiles)
local function pattern(m: Model, d: any, back: CFrame, w: number, h: number, acc: Color3)
	local t = 0.012 * S
	if d.pat == "stripes" then
		for i = -1, 1 do
			part(m, Vector3.new(w * 0.22, h * 1.2, t), back * CFrame.new(i * w * 0.36, 0, 0) * CFrame.Angles(0, 0, 0.6), acc)
		end
	elseif d.pat == "checker" then
		for i = 0, 1 do
			for j = 0, 1 do
				if (i + j) % 2 == 1 then
					part(m, Vector3.new(w * 0.48, h * 0.48, t), back * CFrame.new((i - 0.5) * w * 0.5, (j - 0.5) * h * 0.5, 0), acc)
				end
			end
		end
	elseif d.pat == "stitch" then
		part(m, Vector3.new(w * 0.86, t * 0.6, t), back * CFrame.new(0, h * 0.4, 0), acc)
		part(m, Vector3.new(w * 0.86, t * 0.6, t), back * CFrame.new(0, -h * 0.4, 0), acc)
	elseif d.pat == "neon" then
		part(m, Vector3.new(w * 0.9, t * 0.9, t), back * CFrame.new(0, h * 0.15, 0) * CFrame.Angles(0, 0, 0.35), acc, Enum.Material.Neon)
		part(m, Vector3.new(w * 0.9, t * 0.9, t), back * CFrame.new(0, -h * 0.25, 0), acc, Enum.Material.Neon)
	elseif d.pat == "camo" then
		for i, o in { { -0.25, 0.2 }, { 0.2, -0.15 }, { 0.3, 0.3 }, { -0.2, -0.3 } } do
			local blob = part(m, Vector3.new(w * 0.32, h * 0.26, t), back * CFrame.new(o[1] * w, o[2] * h, 0) * CFrame.Angles(0, 0, i), if i % 2 == 0 then acc else Color3.fromHex("#a3b37a"))
			blob.Shape = Enum.PartType.Cylinder
			blob.Size = Vector3.new(t, w * 0.3, w * 0.3)
			blob.CFrame = back * CFrame.new(o[1] * w, o[2] * h, 0) * CFrame.Angles(0, math.pi / 2, 0)
		end
	elseif d.pat == "flames" then
		for i = -1, 1 do
			local f = Instance.new("WedgePart")
			f.Size = Vector3.new(t, h * 0.6, w * 0.2)
			f.CFrame = back * CFrame.new(i * w * 0.3, -h * 0.15, 0) * CFrame.Angles(0, math.pi / 2, 0)
			f.Color = acc
			f.Material = Enum.Material.Neon
			f.Anchored, f.CanCollide, f.CanQuery, f.CanTouch, f.CastShadow = true, false, false, false, false
			f.Parent = m
		end
	elseif d.pat == "stars" then
		for _, o in { { -0.25, 0.22 }, { 0.22, -0.1 }, { 0.05, 0.3 } } do
			local c = back * CFrame.new(o[1] * w, o[2] * h, 0)
			part(m, Vector3.new(w * 0.16, w * 0.05, t), c, acc, Enum.Material.Neon)
			part(m, Vector3.new(w * 0.05, w * 0.16, t), c, acc, Enum.Material.Neon)
		end
	end
end

-- Main gantée en poing (avant-bras compris), origine au centre du poing, doigts vers -Z ; side = 1 droite, -1 gauche.
-- k : échelle (1 = taille du web).
function Gear.hand(id: number, playerColor: Color3, side: number?, k: number?): Model
	local sd = side or 1
	local u = S * (k or 1)
	local m = Instance.new("Model")
	m.Name = "Main"
	local d = Gear.glove(id)
	local col, acc, mat, alpha, glow = Gear.gloveLook(id, playerColor)
	local fist = part(m, Vector3.new(0.034, 0.05, 0.04) * u, CFrame.new(sd * 0.01 * u, -0.004 * u, 0.004 * u), col, mat, alpha, "Poing")
	for i = 0, 3 do
		part(m, Vector3.new(0.03, 0.0115, 0.018) * u, CFrame.new(0, (0.016 - i * 0.0118) * u, -0.019 * u), col:Lerp(INK, 0.08), mat, alpha, "Doigt")
	end
	part(m, Vector3.new(0.014, 0.014, 0.034) * u, CFrame.new(-sd * 0.004 * u, 0.002 * u, -0.03 * u) * CFrame.Angles(0, sd * 1.45, 0.2), col, mat, alpha, "Pouce")
	local cuff = part(m, Vector3.new(0.048, 0.048, 0.026) * u, CFrame.new(sd * 0.012 * u, -0.012 * u, 0.032 * u), acc, if glow then Enum.Material.Neon else Enum.Material.SmoothPlastic, 0, "Manchette")
	local sleeve = playerColor:Lerp(Color3.fromHex("#2a2140"), 0.55)
	part(m, Vector3.new(0.042, 0.042, 0.2) * u, cuff.CFrame * CFrame.new(0, 0, 0.11 * u), sleeve, Enum.Material.SmoothPlastic, 0, "Manche")
	part(m, Vector3.new(0.047, 0.047, 0.022) * u, cuff.CFrame * CFrame.new(0, 0, 0.02 * u), sleeve:Lerp(Color3.new(1, 1, 1), 0.55), Enum.Material.SmoothPlastic, 0, "Ourlet")
	if d.pat then
		local back = fist.CFrame * CFrame.new(sd * 0.0175 * u, 0, 0) * CFrame.Angles(0, sd * math.pi / 2, 0)
		pattern(m, d, back, 0.034 * u, 0.05 * u, acc)
	end
	m.PrimaryPart = fist
	return m
end

-- ---------------------------------------------------------------- planeurs
function Gear.glider(id: number): any
	local list = GearData.GLIDERS
	return list[((id % #list) + #list) % #list + 1]
end

-- Voile : caissons alternés sur une aile en arc, suspentes jusqu'aux mains
local HANDS_Y = -1.55
local function voile(m: Model, pc: Color3)
	local span, chord, cells, arc = 3.5, 1.3, 14, 0.95
	local function X(t: number): number
		return math.sin((t - 0.5) * 2 * arc) * span / 2 / math.sin(arc)
	end
	local function Y(t: number): number
		return math.cos((t - 0.5) * 2 * arc) * 0.95 - 0.95
	end
	for k = 0, cells - 1 do
		local a, b = k / cells, (k + 1) / cells
		local mid = (a + b) / 2
		local col = if k == 2 or k == cells - 3 then WHITE elseif k % 2 == 1 then pc:Lerp(Color3.new(0, 0, 0), 0.18) else pc
		local p0, p1 = Vector3.new(X(a), Y(a), 0), Vector3.new(X(b), Y(b), 0)
		local w = (p1 - p0).Magnitude
		local cf = CFrame.lookAt((p0 + p1) / 2 * S, (p0 + p1) / 2 * S + Vector3.new(0, 0, -1), Vector3.new(-(p1 - p0).Y, (p1 - p0).X, 0).Unit)
		part(m, Vector3.new(w * 1.02, 0.16, chord) * S, cf * CFrame.new(0, 0.05 * S, 0), col, Enum.Material.Fabric, 0, "Caisson")
		part(m, Vector3.new(w * 1.02, 0.02, chord * 0.9) * S, cf * CFrame.new(0, -0.04 * S, 0.04 * S), col:Lerp(Color3.new(0, 0, 0), 0.3), Enum.Material.Fabric, 0, "Intrados")
		if k % 2 == 0 and k > 0 and k < cells - 1 then
			local side = if mid < 0.5 then -1 else 1
			local top = Vector3.new(X(mid), Y(mid) - 0.02, 0.1) * S
			local hand = Vector3.new(side * 0.28, HANDS_Y, 0) * S
			local len = (hand - top).Magnitude
			part(m, Vector3.new(0.012 * S, 0.012 * S, len), CFrame.lookAt((top + hand) / 2, hand), Color3.fromHex("#f4f0ff"), Enum.Material.SmoothPlastic, 0.25, "Suspente")
		end
	end
end

-- Modèle d'un planeur ; origine au point d'attache au-dessus de la tête, avant vers -Z.
function Gear.gliderModel(id: number, playerColor: Color3): Model
	local m = Instance.new("Model")
	m.Name = "Planeur"
	local d = Gear.glider(id)
	m:SetAttribute("Glider", d.id)
	voile(m, playerColor)
	return m
end

return Gear

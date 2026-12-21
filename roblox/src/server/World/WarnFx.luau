--!nonstrict
-- Alerte d'effondrement d'un secteur, comme sur le web :
--   • rideau rouge en dégradé tout autour du secteur (26 m de haut, qui pulse côté client) ;
--   • fissures lumineuses posées sur le relief, mêmes tracés que le web (même générateur, même graine),
--     que le client révèle peu à peu jusqu'à la chute (attribut g de chaque fissure, entre 0 et 1) ;
--   • poussière qui monte des fissures dans les 4 dernières secondes (émetteurs réglés par le client).
-- Le serveur construit ces pièces dans Hex_i/WarnFx ; le client (HexFx) les anime.
local RS = game:GetService("ReplicatedStorage")
local Scale = require(RS.Shared.World.Scale)
local W = require(RS.Shared.Gen.world)
local C = require(RS.Shared.Gen.config)
local Cracks = require(RS.Shared.World.Cracks)

local S = Scale.S
local WarnFx = {}

WarnFx.COLOR = Color3.fromHex("#ff5a5a")
WarnFx.CURTAIN_H = 26 -- mètres
WarnFx.SEG = 3 -- morceaux de rideau par côté (le bas suit le relief)

local function piece(parent: Instance, size: Vector3, cf: CFrame): Part
	local p = Instance.new("Part")
	p.Anchored = true
	p.CanCollide = false
	p.CanQuery = false
	p.CanTouch = false
	p.CastShadow = false
	p.Size = size
	p.CFrame = cf
	p.Parent = parent
	return p
end

-- une face de rideau : cadre rouge, opaque en bas, transparent en haut
local function curtainFace(part: BasePart, face: Enum.NormalId)
	local gui = Instance.new("SurfaceGui")
	gui.Name = "Curtain"
	gui.Face = face
	gui.LightInfluence = 0
	gui.Brightness = 2.5
	gui.SizingMode = Enum.SurfaceGuiSizingMode.PixelsPerStud
	gui.PixelsPerStud = 1
	local fr = Instance.new("Frame")
	fr.Name = "Glow"
	fr.Size = UDim2.fromScale(1, 1)
	fr.BorderSizePixel = 0
	fr.BackgroundColor3 = WarnFx.COLOR
	fr.BackgroundTransparency = 0.45
	local gr = Instance.new("UIGradient")
	gr.Rotation = 90 -- haut (0) → bas (1)
	gr.Transparency = NumberSequence.new({ NumberSequenceKeypoint.new(0, 1), NumberSequenceKeypoint.new(1, 0.25) })
	gr.Parent = fr
	fr.Parent = gui
	gui.Parent = part
end

-- Construit l'alerte du secteur h dans son modèle. Renvoie le dossier WarnFx.
function WarnFx.build(world, h, model: Instance): Folder
	local old = model:FindFirstChild("WarnFx")
	if old then
		old:Destroy()
	end
	local fx = Instance.new("Folder")
	fx.Name = "WarnFx"

	-- rideau : SEG morceaux par côté, bas à 1 m sous le relief comme sur le web
	local corners = W.hexCorners(h.cx, h.cz)
	local CH = WarnFx.CURTAIN_H
	for k = 1, 6 do
		local v1, v2 = corners[k], corners[k % 6 + 1]
		for j = 0, WarnFx.SEG - 1 do
			local xa = v1[1] + (v2[1] - v1[1]) * (j / WarnFx.SEG)
			local za = v1[2] + (v2[2] - v1[2]) * (j / WarnFx.SEG)
			local xb = v1[1] + (v2[1] - v1[1]) * ((j + 1) / WarnFx.SEG)
			local zb = v1[2] + (v2[2] - v1[2]) * ((j + 1) / WarnFx.SEG)
			local y0 = math.min(world:terrainH(xa, za), world:terrainH(xb, zb)) - 1
			local len = math.sqrt((xb - xa) ^ 2 + (zb - za) ^ 2)
			local mid = Vector3.new((xa + xb) / 2, y0 + CH / 2, (za + zb) / 2) * S
			-- face avant vers l'extérieur du secteur
			local out = Vector3.new((xa + xb) / 2 - h.cx, 0, (za + zb) / 2 - h.cz).Unit
			local p = piece(fx, Vector3.new(len * S + 0.2, CH * S, 0.2), CFrame.lookAt(mid, mid + out))
			p.Name = "Curtain"
			p.Transparency = 1
			curtainFace(p, Enum.NormalId.Front)
			curtainFace(p, Enum.NormalId.Back)
		end
	end

	-- fissures : rubans fins collés au relief, invisibles au départ
	local segs, pts = Cracks.of(h, 3)
	local cracks = Instance.new("Folder")
	cracks.Name = "Cracks"
	cracks.Parent = fx
	for idx, s in segs do
		local a = Vector3.new(s.ax, world:terrainH(s.ax, s.az) + 0.03, s.az) * S
		local b = Vector3.new(s.bx, world:terrainH(s.bx, s.bz) + 0.03, s.bz) * S
		local d = (b - a).Magnitude
		if d > 1e-3 then
			local p = piece(cracks, Vector3.new(s.w * 2 * S, 0.25, d + s.w * S), CFrame.lookAt((a + b) / 2, b))
			p.Name = tostring(idx)
			p.Material = Enum.Material.Neon
			p.Color = WarnFx.COLOR
			p.Transparency = 1
			p:SetAttribute("g", s.g)
		end
	end

	-- poussière : émetteurs posés sur des points de fissure (éteints, le client règle leur débit)
	local B = C.BIOMES[h.biome]
	local dustCol = Color3.fromHex((B and B.rock) or "#b59a86")
	local anchor = piece(fx, Vector3.new(1, 1, 1), CFrame.new(Vector3.new(h.cx, world:terrainH(h.cx, h.cz), h.cz) * S))
	anchor.Name = "Dust"
	anchor.Transparency = 1
	local step = math.max(1, math.floor(#pts / 10))
	for k = 1, #pts, step do
		local q = pts[k]
		local att = Instance.new("Attachment")
		att.WorldPosition = Vector3.new(q[1], world:terrainH(q[1], q[2]) + 0.2, q[2]) * S
		local e = Instance.new("ParticleEmitter")
		e.Rate = 0
		e.Color = ColorSequence.new(dustCol)
		e.LightInfluence = 1
		e.Size = NumberSequence.new({ NumberSequenceKeypoint.new(0, 1.5 * S), NumberSequenceKeypoint.new(1, 2.6 * S) })
		e.Transparency = NumberSequence.new({ NumberSequenceKeypoint.new(0, 0.45), NumberSequenceKeypoint.new(1, 1) })
		e.Lifetime = NumberRange.new(1.2, 2)
		e.Speed = NumberRange.new(1.5 * S, 3 * S)
		e.SpreadAngle = Vector2.new(35, 35)
		e.Acceleration = Vector3.new(0, -0.5 * S, 0)
		e.Drag = 1.5
		e.Rotation = NumberRange.new(0, 360)
		e.RotSpeed = NumberRange.new(-40, 40)
		e.EmissionDirection = Enum.NormalId.Top
		e.Parent = att
		att.Parent = anchor
	end

	fx.Parent = model
	return fx
end

return WarnFx

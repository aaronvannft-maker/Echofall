--!nonstrict
-- Apparence du butin posé au sol et des coffres, comme sur le web (src/render.js : makeLootMesh, makeBeam ;
-- src/assets.js : makeCrateModel) : arme agrandie avec un faisceau de la couleur de sa rareté, caisse de munitions,
-- plaque hexagonale, soins (boîte à croix), bouclier (cylindre lumineux), grenade.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Data.Config)
local Scale = require(ReplicatedStorage.Shared.World.Scale)
local Guns = require(script.Parent.Guns)
local Models = require(script.Parent.Parent.World.Models)

local S = Scale.S
local LootVisual = {}

local function part(m: Instance, size: Vector3, cf: CFrame, color: Color3, glow: boolean?, shape: Enum.PartType?): Part
	local p = Instance.new("Part")
	p.Anchored = true
	p.CanCollide = false
	p.CanQuery = false
	p.CanTouch = false
	p.CastShadow = false
	p.Size = size
	p.CFrame = cf
	p.Color = color
	p.Material = if glow then Enum.Material.Neon else Enum.Material.SmoothPlastic
	if shape then
		p.Shape = shape
	end
	p.Parent = m
	return p
end

-- faisceau vertical translucide (armes et plaques), plus haut pour les épiques et légendaires
local function beam(m: Model, base: Vector3, rar: number)
	local col = Guns.rarityColor(rar)
	local h = (if rar >= 2 then 4.8 else 3) * S
	local b = part(m, Vector3.new(h, 0.18 * S, 0.18 * S), CFrame.new(base + Vector3.new(0, h / 2, 0)) * CFrame.Angles(0, 0, math.pi / 2), col, true, Enum.PartType.Cylinder)
	b.Name = "Beam"
	b.Transparency = 0.55
	if rar >= 1 then
		local light = Instance.new("PointLight")
		light.Color = col
		light.Range = 6 + rar * 3
		light.Brightness = 0.6 + rar * 0.4
		light.Parent = b
	end
end

-- Modèle d'un objet de butin, posé au point pos (studs, au sol)
function LootVisual.item(l, pos: Vector3): Model
	local m = Instance.new("Model")
	m.Name = "Loot"
	local lift = pos + Vector3.new(0, 0.35 * S, 0)
	if l.k == "w" then
		local g = Guns.model(l.key, l.rar, CFrame.new(lift) * CFrame.Angles(0, math.pi / 2, 0), 1.7)
		if g then
			for _, c in g:GetChildren() do
				c.Parent = m
			end
			g:Destroy()
		end
		beam(m, pos, l.rar)
	elseif l.k == "a" then
		local col = Color3.fromHex(Config.AMMO[l.key].color)
		local k = 1.15 * S
		part(m, Vector3.new(0.5, 0.26, 0.3) * k, CFrame.new(lift), Color3.fromHex("#3a3354"))
		part(m, Vector3.new(0.52, 0.06, 0.32) * k, CFrame.new(lift + Vector3.new(0, 0.16 * k, 0)), Color3.fromHex("#4b4370"))
		part(m, Vector3.new(0.51, 0.07, 0.31) * k, CFrame.new(lift + Vector3.new(0, 0.02 * k, 0)), col, true)
	elseif l.k == "r" then
		local col = Guns.rarityColor(l.rar)
		local cf = CFrame.new(lift + Vector3.new(0, 0.3 * S, 0)) * CFrame.Angles(0, math.pi / 2, 0)
		part(m, Vector3.new(0.18, 1.25, 1.25) * S, cf, col, true, Enum.PartType.Cylinder)
		part(m, Vector3.new(0.22, 0.9, 0.9) * S, cf, Color3.fromHex("#2a2540"), false, Enum.PartType.Cylinder)
		beam(m, pos, l.rar)
	elseif l.k == "i" then
		local it = Config.ITEMS[l.key]
		local k = 2.2 * S
		if it.kind == "heal" then
			local kit = l.key == "kit"
			part(m, Vector3.new(if kit then 0.4 else 0.22, 0.16, 0.26) * k, CFrame.new(lift), Color3.fromHex(if kit then "#ff4d6d" else "#f4f0f8"))
			local cross = Color3.fromHex(if kit then "#ffffff" else "#ff4d6d")
			part(m, Vector3.new(0.1, 0.17, 0.04) * k, CFrame.new(lift + Vector3.new(0, 0, 0.135 * k)), cross, true)
			part(m, Vector3.new(0.22, 0.077, 0.04) * k, CFrame.new(lift + Vector3.new(0, 0, 0.135 * k)), cross, true)
		elseif it.kind == "shield" then
			local r = if l.key == "batterie" then 0.17 else 0.1
			local up = CFrame.Angles(0, 0, math.pi / 2)
			part(m, Vector3.new(0.32, r * 2, r * 2) * k, CFrame.new(lift) * up, Color3.fromHex(it.color), true, Enum.PartType.Cylinder)
			for _, y in { -0.16, 0.16 } do
				part(m, Vector3.new(0.06, r * 2.2, r * 2.2) * k, CFrame.new(lift + Vector3.new(0, y * k, 0)) * up, Color3.fromHex("#2a2540"), false, Enum.PartType.Cylinder)
			end
		else
			part(m, Vector3.new(0.28, 0.28, 0.28) * k, CFrame.new(lift), Color3.fromHex(it.color), false, Enum.PartType.Ball)
			part(m, Vector3.new(0.06, 0.08, 0.06) * k, CFrame.new(lift + Vector3.new(0, 0.15 * k, 0)), Color3.fromHex("#2a2540"))
		end
	end
	m:SetAttribute("X", pos.X)
	m:SetAttribute("Y", pos.Y)
	m:SetAttribute("Z", pos.Z)
	return m
end

-- Coffre (caisse du web, ou coffre doré pour un reliquaire)
function LootVisual.crate(c, cf: CFrame, relic: boolean): Model
	local m = Instance.new("Model")
	m.Name = "Crate"
	local name = if relic then "chest" else "crate"
	local k = if relic then 1.25 else 1.6
	local placed = Models.place(m, { m = name, sx = k, sy = k, sz = k, col = {} }, cf * CFrame.Angles(0, if relic then 0 else math.pi / 2, 0))
	if placed == 0 then
		-- modèle absent : caisse en bois simple
		part(m, Vector3.new(1.4, 1.0, 0.9) * S, cf * CFrame.new(0, 0.5 * S, 0), Color3.fromHex("#8a5a3a"))
		part(m, Vector3.new(1.45, 0.12, 0.95) * S, cf * CFrame.new(0, 0.95 * S, 0), Color3.fromHex(if relic then "#ffc24a" else "#7af0ff"), true)
	end
	if relic then
		local b = part(m, Vector3.new(40 * S, 0.5 * S, 0.5 * S), cf * CFrame.new(0, 20 * S, 0) * CFrame.Angles(0, 0, math.pi / 2), Color3.fromHex("#ffc24a"), true, Enum.PartType.Cylinder)
		b.Name = "Beam"
		b.Transparency = 0.5
	end
	return m
end

return LootVisual

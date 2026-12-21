--!nonstrict
-- Armes du web (src/guns.js, importées par tools/export-models.mjs) assemblées en modèles Roblox :
--   • ReplicatedStorage.Guns.<arme> : modèle de référence (poignée « Handle » à l'origine, canon vers -Z),
--     que les clients copient pour l'arme en main à la 1re personne ;
--   • Guns.tool : l'arme portée par un personnage (Tool : les autres la voient, bras levé par l'animation de Roblox) ;
--   • Guns.model : l'arme posée au sol.
-- La partie « glow » (liseré) prend la couleur de la rareté, « glass » est transparente, l'acier est métallique.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Models = require(script.Parent.Parent.World.Models)
local Config = require(ReplicatedStorage.Shared.Data.Config)

local Guns = {}
local STEEL = Color3.fromHex("#59606d")

local function folder(): Folder
	local f = ReplicatedStorage:FindFirstChild("Guns")
	if f and f:IsA("Folder") then
		return f
	end
	local nf = Instance.new("Folder")
	nf.Name = "Guns"
	nf.Parent = ReplicatedStorage
	return nf
end

function Guns.rarityColor(rar: number): Color3
	return Color3.fromHex(Config.RARITY[math.clamp(rar, 0, 3) + 1].color)
end

-- recolore le liseré d'une arme (modèle ou outil) à la couleur de la rareté
function Guns.paint(root: Instance, rar: number)
	local c = Guns.rarityColor(rar)
	for _, d in root:GetDescendants() do
		if d:IsA("BasePart") and d.Name == "glow" then
			d.Color = c
		end
	end
end

-- Construit les modèles de référence (une fois par serveur, après Models.load)
function Guns.build()
	local f = folder()
	for key in Config.WEAPONS do
		if key == "fists" or f:FindFirstChild(key) or not Models.has("gun_" .. key) then
			continue
		end
		local m = Instance.new("Model")
		m.Name = key
		local handle = Instance.new("Part")
		handle.Name = "Handle"
		handle.Size = Vector3.new(0.2, 0.2, 0.2)
		handle.Transparency = 1
		handle.CanCollide = false
		handle.CanQuery = false
		handle.CanTouch = false
		handle.Massless = true
		handle.CFrame = CFrame.identity
		handle.Parent = m
		Models.place(m, { m = "gun_" .. key, sx = 1, sy = 1, sz = 1, col = {} }, CFrame.identity)
		local tipZ = 0
		for _, p in m:GetChildren() do
			if p:IsA("BasePart") and p ~= handle then
				p.CanCollide = false
				p.CanQuery = false
				p.CanTouch = false
				p.Massless = true
				p.CastShadow = false
				if p.Name == "glass" then
					p.Transparency = 0.7
				elseif p.Name == "steel" then
					p.Color = STEEL
					p.Material = Enum.Material.Metal
				end
				tipZ = math.min(tipZ, p.Position.Z - p.Size.Z / 2)
			end
		end
		-- bouche du canon (pour les traçantes et l'éclair) : point le plus en avant, à hauteur du canon
		local muzzle = Instance.new("Attachment")
		muzzle.Name = "Muzzle"
		muzzle.Position = Vector3.new(0, 0.12, tipZ)
		muzzle.Parent = handle
		m.PrimaryPart = handle
		m.Parent = f
	end
end

function Guns.template(key: string): Model?
	local f = ReplicatedStorage:FindFirstChild("Guns")
	local m = f and f:FindFirstChild(key)
	return if m and m:IsA("Model") then m else nil
end

-- copie de l'arme, toutes ses pièces soudées à la poignée (libres, sans masse), placée en cf
local function weldedCopy(key: string, rar: number, cf: CFrame): Model?
	local tpl = Guns.template(key)
	if not tpl then
		return nil
	end
	local m = tpl:Clone()
	local handle = m:FindFirstChild("Handle") :: BasePart
	m:PivotTo(cf)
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
	end
	Guns.paint(m, rar)
	return m
end

-- Arme portée : un Tool (poignée dans la main droite, canon vers l'avant quand le bras est levé)
function Guns.tool(key: string, rar: number): Tool?
	local m = weldedCopy(key, rar, CFrame.identity)
	if not m then
		return nil
	end
	local tool = Instance.new("Tool")
	tool.Name = key
	tool.CanBeDropped = false
	tool.ManualActivationOnly = true
	tool.RequiresHandle = true
	tool.Grip = CFrame.new(0, -0.05, 0.1)
	tool:SetAttribute("Rar", rar)
	for _, c in m:GetChildren() do
		c.Parent = tool
	end
	m:Destroy()
	return tool
end

-- Arme posée au sol (ancrée), canon vers cf.LookVector, agrandie comme sur le web
function Guns.model(key: string, rar: number, cf: CFrame, scale: number): Model?
	local tpl = Guns.template(key)
	if not tpl then
		return nil
	end
	local m = tpl:Clone()
	m:ScaleTo(scale)
	m:PivotTo(cf)
	for _, p in m:GetChildren() do
		if p:IsA("BasePart") then
			p.Anchored = true
		end
	end
	Guns.paint(m, rar)
	return m
end

return Guns

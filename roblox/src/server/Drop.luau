--!nonstrict
-- Largage, comme le web (src/world.js : shipPath, shipPos ; src/physics.js : chute libre et planeur) :
-- le vaisseau traverse la carte à 190 m (30 m/s) ; chacun saute quand il veut, tout le monde est éjecté
-- au bout du trajet. Pendant le vol, les personnages attendent cachés et ancrés ; au saut, le serveur les
-- place sous le vaisseau et le client pilote la chute (puis le planeur). Les clients dessinent le vaisseau
-- eux-mêmes à partir des attributs de ReplicatedStorage (ShipX0, ShipZ0, ShipDX, ShipDZ, ShipLen, ShipStart).
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Data.Config)
local Scale = require(ReplicatedStorage.Shared.World.Scale)
local W = require(ReplicatedStorage.Shared.Gen.world)
local Models = require(script.Parent.World.Models)
local Lib = require(ReplicatedStorage.Shared.Gen.models)

local S = Scale.S
local Drop = {}
local path = nil
local t0 = 0
local PARK = Vector3.new(0, 900, 0) -- attente, très haut au-dessus de la carte (studs)

-- position du vaisseau (mètres) au temps t depuis le départ
function Drop.shipAt(t: number): (Vector3, boolean)
	local d = math.min(math.max(t, 0) * Config.SHIP.speed, path.len)
	return Vector3.new(path.x0 + path.dx * d, Config.SHIP.y, path.z0 + path.dz * d), d >= path.len
end

function Drop.duration(): number
	return path.len / Config.SHIP.speed
end

-- modèle du vaisseau (52 m de long, comme le web), copié et animé par les clients (largage et menu)
function Drop.buildShip()
	if ReplicatedStorage:FindFirstChild("Ship") then
		return
	end
	local m = Instance.new("Model")
	m.Name = "Ship"
	local def = Lib.models.cargo_ship
	local k = if def then 52 / math.max(def.size[1], def.size[3]) else 1
	local ok = Models.place(m, { m = "cargo_ship", sx = k, sy = k, sz = k, col = {} }, CFrame.identity)
	if ok == 0 then
		local hull = Instance.new("Part")
		hull.Size = Vector3.new(14, 8, 52) * S
		hull.Color = Color3.fromHex("#5c3eb2")
		hull.Anchored = true
		hull.Parent = m
	end
	for _, p in m:GetDescendants() do
		if p:IsA("BasePart") then
			p.CanCollide = false
			p.CanQuery = false
			p.CanTouch = false
		end
	end
	m.Parent = ReplicatedStorage
end

function Drop.start(seed: number, startAt: number)
	path = W.shipPath(seed)
	t0 = startAt
	ReplicatedStorage:SetAttribute("ShipX0", path.x0)
	ReplicatedStorage:SetAttribute("ShipZ0", path.z0)
	ReplicatedStorage:SetAttribute("ShipDX", path.dx)
	ReplicatedStorage:SetAttribute("ShipDZ", path.dz)
	ReplicatedStorage:SetAttribute("ShipLen", path.len)
	ReplicatedStorage:SetAttribute("ShipStart", startAt)
	Drop.buildShip()
end

local function hide(model: Model, hidden: boolean)
	for _, d in model:GetDescendants() do
		if d:IsA("BasePart") or d:IsA("Decal") then
			if hidden then
				if d:GetAttribute("T0") == nil then
					d:SetAttribute("T0", d.Transparency)
				end
				d.Transparency = 1
			elseif d:GetAttribute("T0") ~= nil then
				d.Transparency = d:GetAttribute("T0")
				d:SetAttribute("T0", nil)
			end
		end
	end
end

-- Embarque un combattant : personnage caché et ancré en attendant le saut
function Drop.board(a)
	local m, root = a.model, a.root
	if not m or not root then
		return
	end
	a.drop = "ship"
	m:SetAttribute("Drop", "ship")
	hide(m, true)
	root.Anchored = true
	m:PivotTo(CFrame.new(PARK + Vector3.new((a.id % 10) * 8, 0, math.floor(a.id / 10) * 8)))
end

-- Saut : sous le vaisseau, légèrement décalé pour ne pas tomber les uns sur les autres
function Drop.jump(a)
	if a.drop ~= "ship" or not a.model or not a.root then
		return
	end
	local t = workspace:GetServerTimeNow() - t0
	local p = Drop.shipAt(t)
	local off = Vector3.new(((a.id * 37) % 9) - 4, -4, ((a.id * 53) % 9) - 4)
	a.drop = "fall"
	local m = a.model
	m:PivotTo(CFrame.new((p + off) * S) * CFrame.Angles(0, math.atan2(-path.dx, -path.dz), 0))
	hide(m, false)
	a.root.Anchored = false
	if a.player then
		a.root:SetNetworkOwner(a.player)
	end
	m:SetAttribute("Drop", "fall")
end

-- Chute libre sans vaisseau, du corps déjà placé en hauteur (réapparition du bac à sable)
function Drop.fall(a)
	if not a.model or not a.root then
		return
	end
	a.drop = "fall"
	if a.player then
		a.root:SetNetworkOwner(a.player)
	end
	a.model:SetAttribute("Drop", "fall")
end

-- Le client annonce planeur ouvert / posé au sol
function Drop.state(a, st: string)
	if not a.model or (a.drop ~= "fall" and a.drop ~= "glide") then
		return
	end
	if st == "glide" and a.drop == "fall" then
		a.drop = "glide"
		a.model:SetAttribute("Drop", "glide")
	elseif st == "land" then
		a.drop = nil
		a.model:SetAttribute("Drop", nil)
	end
end

-- Éjecte tous ceux encore à bord quand le vaisseau arrive au bout
function Drop.update(actors: { any })
	if not path then
		return
	end
	local _, done = Drop.shipAt(workspace:GetServerTimeNow() - t0)
	if done then
		for _, a in actors do
			if a.drop == "ship" and a.st == "alive" then
				Drop.jump(a)
			end
		end
	end
end

return Drop

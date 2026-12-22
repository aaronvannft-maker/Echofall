--!nonstrict
-- Affichage d'un véhicule chez le joueur : copie du modèle (ReplicatedStorage.VehicleKit), posée chaque
-- image avec BulkMoveTo selon l'état (position, lacet, tangage, roulis comme poseVehicleMesh du web),
-- bateau qui tangue sur l'eau, pales de l'hélicoptère qui tournent selon le régime du rotor.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local CollectionService = game:GetService("CollectionService")
local VehicleKit = require(ReplicatedStorage.Shared.Visual.VehicleKit)

local Render = {}
local S = 3

local function template(v): Model?
	local kit = ReplicatedStorage:WaitForChild("VehicleKit", 30)
	if not kit then
		return nil
	end
	local name = if v.k == "car" then "car" .. ((v.id % 3) + 1) else v.k
	return kit:FindFirstChild(name)
end

-- crée la copie : parties et leur place par rapport à l'origine du véhicule
function Render.make(v, parent: Instance)
	local tpl = template(v)
	if not tpl then
		return
	end
	local m = tpl:Clone()
	local rootCf = m.PrimaryPart and m.PrimaryPart.CFrame or CFrame.new()
	local parts, rel, kinds = {}, {}, {}
	local rotor, tail = m:FindFirstChild("Rotor"), m:FindFirstChild("Tail")
	for _, d in m:GetDescendants() do
		if d:IsA("BasePart") then
			table.insert(parts, d)
			table.insert(rel, rootCf:ToObjectSpace(d.CFrame))
			table.insert(kinds, if rotor and d:IsDescendantOf(rotor) then 1 elseif tail and d:IsDescendantOf(tail) then 2 else 0)
			d.Anchored = true
			d.CanQuery = false
			d.CanTouch = false
		end
	end
	m:SetAttribute("Id", v.id)
	m:SetAttribute("K", v.k)
	m:SetAttribute("Driver", v.driver)
	m.Name = "Vehicle" .. v.id
	m.Parent = parent
	CollectionService:AddTag(m, "Vehicle")
	v.model = m
	v.parts, v.rel, v.kinds = parts, rel, kinds
	v.cfs = table.create(#parts)
	v.spin, v.tailSpin = 0, 0
	v.rotor = v.rotor or 0
	Render.collide(v, v.driver == 0)
end

-- garé : on ne passe pas au travers ; conduit : pas de choc avec les personnages (positions imposées)
function Render.collide(v, on: boolean)
	if not v.parts then
		return
	end
	for _, p in v.parts do
		if p.Transparency < 1 then
			p.CanCollide = on
		end
	end
end

function Render.frame(v, t: number): CFrame
	local y = v.y
	if v.k == "boat" and not v.air then
		y += math.sin(t * 1.7 + v.id) * 0.05
	end
	return CFrame.new(v.x * S, y * S, v.z * S) * CFrame.fromEulerAnglesYXZ(v.pitch or 0, v.yaw, v.roll or 0)
end

function Render.pose(v, dt: number, t: number)
	if not v.parts then
		return
	end
	local base = Render.frame(v, t)
	if v.k == "heli" then
		local sp = (v.rotor or 0) * 26 * dt
		v.spin += sp
		v.tailSpin += sp * 1.4
	end
	local rotorCf = base * CFrame.new(VehicleKit.ROTOR) * CFrame.Angles(0, v.spin, 0) * CFrame.new(-VehicleKit.ROTOR)
	local tailCf = base * CFrame.new(VehicleKit.TAIL) * CFrame.Angles(v.tailSpin, 0, 0) * CFrame.new(-VehicleKit.TAIL)
	for i, r in v.rel do
		local k = v.kinds[i]
		v.cfs[i] = (if k == 1 then rotorCf elseif k == 2 then tailCf else base) * r
	end
	workspace:BulkMoveTo(v.parts, v.cfs, Enum.BulkMoveMode.FireCFrameChanged)
end

function Render.destroy(v)
	if v.model then
		v.model:Destroy()
		v.model = nil
		v.parts = nil
	end
end

return Render

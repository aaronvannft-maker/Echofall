--!strict
-- Vitrine du casier et de la boutique (src/showcase.js du web, mode « locker ») : le héros du joueur, à
-- droite de l'écran, se balance lentement ; on le fait tourner en glissant. Il porte le skin choisi dans
-- la liste (aperçu, pour soi seul), le planeur choisi est déployé au-dessus de lui. Un skin d'arme ou un
-- couteau prend sa place : l'objet flotte et tourne. Tout est local : le serveur ne voit rien de l'aperçu.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local UserInputService = game:GetService("UserInputService")
local Cases = require(ReplicatedStorage.Shared.Logic.Cases) :: any
local Knife = require(ReplicatedStorage.Shared.Visual.Knife) :: any
local Finish = require(ReplicatedStorage.Shared.Visual.Finish) :: any
local HeroLook = require(ReplicatedStorage.Shared.Visual.HeroLook)
local Gear = require(ReplicatedStorage.Shared.Visual.Gear)
local Scale = require(ReplicatedStorage.Shared.World.Scale)

local S = Scale.S
local Vitrine = {}
local me = Players.LocalPlayer

export type Spec = { skin: number?, glider: number?, prop: any?, color: Color3 }

local on = false
local spec: Spec? = nil
local base: CFrame? = nil -- position du héros posée par le serveur
local prop: Model? = nil
local propKey = ""
local propPose = CFrame.identity
local glider: Model? = nil
local gliderKey = ""
local spin, drag, t = 0, 0, 0

local function character(): (Model?, BasePart?)
	local char = me.Character
	local root = char and char:FindFirstChild("HumanoidRootPart") :: BasePart?
	return char, root
end

local function hide(char: Model, hidden: boolean)
	for _, d in char:GetDescendants() do
		if d:IsA("BasePart") or d:IsA("Decal") then
			(d :: any).LocalTransparencyModifier = if hidden then 1 else 0
		end
	end
end

-- objet présenté (skin d'arme ou couteau), mis à l'échelle : 1,7 m de long, centré
local function buildProp(p: any): Model?
	local m: Model? = nil
	if p.kind == "ws" then
		local lib = ReplicatedStorage:FindFirstChild("Guns")
		local ref = lib and lib:FindFirstChild(p.w)
		if ref then
			m = (ref :: Model):Clone()
			if p.f then
				Finish.paint(m, p.f)
			end
		end
	elseif p.kind == "knife" then
		local k = Cases.knifeById(p.id)
		m = if k then Knife.build(k) else nil
	end
	if not m then
		return nil
	end
	local model = m :: Model
	for _, d in model:GetDescendants() do
		if d:IsA("BasePart") then
			d.Anchored = true
			d.CanCollide = false
			d.CanQuery = false
		end
	end
	local cf, size = model:GetBoundingBox()
	local longest = math.max(size.X, size.Y, size.Z, 0.01)
	model:ScaleTo(model:GetScale() * (1.7 * S / longest))
	cf = model:GetBoundingBox()
	propPose = cf:ToObjectSpace(model:GetPivot())
	return model
end

local function setProp(p: any?)
	local key = if p then string.format("%s:%s:%s:%s", p.kind, tostring(p.id), tostring(p.w), tostring(p.f)) else ""
	if key == propKey then
		return
	end
	propKey = key
	if prop then
		prop:Destroy()
		prop = nil
	end
	if p then
		prop = buildProp(p)
		if prop then
			prop.Name = "VitrineObjet"
			prop.Parent = workspace
		end
	end
end

local function setGlider(id: number?, color: Color3)
	local key = if id then tostring(id) .. color:ToHex() else ""
	if key == gliderKey then
		return
	end
	gliderKey = key
	if glider then
		glider:Destroy()
		glider = nil
	end
	if id then
		local g = Gear.gliderModel(id, color)
		g.Name = "VitrinePlaneur"
		g.Parent = workspace
		glider = g
	end
end

-- on quitte la vitrine : le héros reprend sa place et le skin équipé
function Vitrine.leave(equippedSkin: number)
	local char, root = character()
	on = false
	spec = nil
	setProp(nil)
	setGlider(nil, Color3.new())
	if char then
		hide(char, false)
		HeroLook.apply(char, equippedSkin)
		if root and base then
			root.CFrame = base
		end
	end
	base = nil
end

-- montre ce que la vitrine doit présenter
function Vitrine.set(s: Spec)
	spec = s
	local char, root = character()
	if not on then
		on = true
		spin, drag = 0, 0
		base = if root then root.CFrame else nil
	end
	setProp(s.prop)
	setGlider(s.glider, s.color)
	if char then
		hide(char, prop ~= nil)
		HeroLook.apply(char, s.skin or -1)
	end
end

function Vitrine.init()
	-- glisser sur le décor fait tourner le héros (pas sur les panneaux : la saisie y est déjà prise)
	UserInputService.InputChanged:Connect(function(input, processed)
		if not on or processed then
			return
		end
		if input.UserInputType == Enum.UserInputType.Touch or (input.UserInputType == Enum.UserInputType.MouseMovement and UserInputService:IsMouseButtonPressed(Enum.UserInputType.MouseButton1)) then
			drag += input.Delta.X * 0.004
		end
	end)
	RunService.RenderStepped:Connect(function(dt: number)
		if not on then
			return
		end
		t += dt
		spin += dt * 0.35 + drag
		drag *= 0.9
		local char, root = character()
		if not root or not base then
			return
		end
		local b = base :: CFrame
		-- le héros se balance face à la caméra
		root.CFrame = b * CFrame.Angles(0, math.sin(spin) * 0.9, 0)
		if prop then
			local turn = CFrame.Angles(0.12 + math.sin(t * 0.7) * 0.06, math.pi / 2 + math.sin(spin) * 0.75, 0)
			prop:PivotTo(CFrame.new(b.Position + Vector3.new(0, math.sin(t * 1.3) * 0.05 * S, 0)) * (b - b.Position) * turn * propPose)
		end
		if glider and char then
			-- planeur au-dessus de la tête, comme pendant le vol
			glider:PivotTo(root.CFrame * CFrame.new(0, 3 + 1.55 * S, 0))
		end
	end)
end

return Vitrine

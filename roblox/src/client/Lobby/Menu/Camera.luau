--!strict
-- Caméra fixe du salon, comme le menu du web : pas de personnage à diriger.
--   « main »   : orbite lente au-dessus de la carte, avec le vaisseau qui tourne (main.js renderMenu) ;
--   « salon »  : l'île du groupe, tout le monde dans le champ (showcase.js, mode lobby) ;
--   « locker » : le héros seul, à droite de l'écran (showcase.js, mode locker).
-- Les déplacements, la manette tactile et les menus Roblox inutiles (sac, liste des joueurs, vie) sont
-- coupés. Une cinématique de caisse reprend la caméra quand elle joue (attribut « Cinematic »).
local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local GuiService = game:GetService("GuiService")
local StarterGui = game:GetService("StarterGui")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Stage = require(ReplicatedStorage.Shared.Logic.Stage)
local Scale = require(ReplicatedStorage.Shared.World.Scale)

local S = Scale.S
local Camera = {}
local mode = "main"
local count = 1
local glider = 0

-- mode : "main", "salon" ou "locker" ; n : joueurs du groupe
function Camera.set(m: string, n: number?)
	mode = m
	if n then
		count = n
	end
end

function Camera.glider(on: boolean)
	glider = if on then 1 else 0
end

local function v3(v: Stage.V): Vector3
	return Vector3.new(v.x, v.y, v.z) * S
end

-- repère de l'île k (studs) : comme Stages.frame côté serveur
local function frame(k: number): CFrame
	local a, alt, dist = Stage.frame(k)
	return CFrame.Angles(0, a, 0) * CFrame.new(0, alt * S, dist * S)
end

local function coreOff()
	for _, t in { Enum.CoreGuiType.Backpack, Enum.CoreGuiType.PlayerList, Enum.CoreGuiType.Health, Enum.CoreGuiType.EmotesMenu } do
		pcall(StarterGui.SetCoreGuiEnabled, StarterGui, t, false)
	end
end

-- vaisseau du menu : copie locale du modèle du serveur, qui tourne au-dessus de la carte
local ship: Model? = nil
local function moveShip(t: number)
	local m = ship
	if not m then
		local src = ReplicatedStorage:FindFirstChild("Ship") :: Model?
		if not src then
			return
		end
		m = src:Clone()
		ship = m
	end
	local p, heading = Stage.menuShip(t)
	local model = m :: Model
	model:PivotTo(CFrame.new(v3(p)) * CFrame.Angles(0, heading, 0))
	if model.Parent ~= workspace then
		model.Parent = workspace
	end
end

function Camera.init()
	local me = Players.LocalPlayer
	task.spawn(function()
		local ok, pm = pcall(function()
			return require(me:WaitForChild("PlayerScripts"):WaitForChild("PlayerModule") :: any) :: any
		end)
		if ok and pm then
			pm:GetControls():Disable()
		end
	end)
	GuiService.TouchControlsEnabled = false
	task.spawn(function()
		for _ = 1, 10 do
			coreOff()
			task.wait(1)
		end
	end)
	local cam = workspace.CurrentCamera
	local t, cur, glK = 0, nil :: CFrame?, 0
	local last = mode
	RunService:BindToRenderStep("CameraSalon", Enum.RenderPriority.Camera.Value + 1, function(dt: number)
		t += dt
		moveShip(t)
		if cam:GetAttribute("Cinematic") then
			cur = nil
			return
		end
		cam.CameraType = Enum.CameraType.Scriptable
		local size = cam.ViewportSize
		local aspect = size.X / math.max(size.Y, 1)
		local k = me:GetAttribute("Stage")
		local m = if type(k) == "number" then mode else "main"
		if m ~= last then
			cur = nil -- changement de plan : coupe franche, comme le web
			last = m
		end
		local goal: CFrame
		if m == "main" then
			cam.FieldOfView = Stage.MENU_FOV
			local eye, at = Stage.menuCamera(t)
			goal = CFrame.lookAt(v3(eye), v3(at))
		else
			cam.FieldOfView = Stage.FOV
			local f = frame(k :: number)
			local eye, at
			if m == "locker" then
				glK += (glider - glK) * math.min(1, dt * 4)
				local x, z = Stage.placement(tonumber(me:GetAttribute("Slot")) or 0)
				eye, at = Stage.lockerCamera(aspect, glK, x, z)
			else
				eye, at = Stage.camera(count, aspect, t)
			end
			goal = CFrame.lookAt(f * v3(eye), f * v3(at))
		end
		cur = if cur and m ~= "main" then cur:Lerp(goal, math.min(1, dt * 5)) else goal
		cam.CFrame = cur :: CFrame
	end)
end

return Camera

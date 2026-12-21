--!nonstrict
-- Auras des héros, dessinées par chaque joueur pour tous les personnages qui en portent une (tag « Aura »
-- posé par le serveur, attributs Aura = palier 1..5, AuraColor, AuraFx). Qualité réduite sur téléphone
-- et avec les graphismes bas ; une aura trop loin n'est pas animée ; la sienne, en vue 1re personne,
-- ne garde que les effets au sol.
local CollectionService = game:GetService("CollectionService")
local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local UserInputService = game:GetService("UserInputService")
local Effects = require(script.Effects)
local Orbit = require(game:GetService("ReplicatedStorage").Shared.Visual.Orbit)

local Aura = {}
local FAR = 300 -- studs
local live: { [Model]: any } = {}

local function lowQuality(): boolean
	if UserInputService.TouchEnabled and not UserInputService.KeyboardEnabled then
		return true
	end
	local ok, level = pcall(function()
		return UserSettings():GetService("UserGameSettings").SavedQualityLevel.Value
	end)
	return ok and level > 0 and level <= 4
end

local function remove(m: Model)
	local a = live[m]
	if a then
		live[m] = nil
		a.fx.destroy()
	end
end

local function add(m: Instance)
	if not m:IsA("Model") or live[m] then
		return
	end
	local tier = m:GetAttribute("Aura")
	if type(tier) ~= "number" or tier < 1 then
		return
	end
	local folder = Instance.new("Folder")
	folder.Name = "Aura_" .. m.Name
	folder.Parent = workspace
	local color = m:GetAttribute("AuraColor")
	local fx = Effects.build(folder, if typeof(color) == "Color3" then color else Color3.new(1, 1, 1), math.clamp(tier, 1, 5), m:GetAttribute("AuraFx"), lowQuality())
	-- couteau « Légende » : ses éléments tournent autour du héros, en plus de l'aura
	local legend = m:GetAttribute("Legend")
	if Orbit.has(legend) then
		local orbit = Orbit.build(folder, legend, not lowQuality())
		local step, destroy = fx.step, fx.destroy
		fx.step = function(t, dt, cf)
			step(t, dt, cf)
			orbit.step(t, cf * CFrame.new(0, 0.5, 0), 3.2)
		end
		fx.destroy = function()
			orbit.destroy()
			destroy()
		end
	end
	live[m] = { folder = folder, fx = fx }
end

function Aura.init()
	CollectionService:GetInstanceAddedSignal("Aura"):Connect(function(m)
		task.wait() -- attributs posés avec le tag
		add(m)
	end)
	CollectionService:GetInstanceRemovedSignal("Aura"):Connect(remove)
	for _, m in CollectionService:GetTagged("Aura") do
		add(m)
	end
	local t = 0
	RunService.RenderStepped:Connect(function(dt)
		t += dt
		local cam = workspace.CurrentCamera
		local me = Players.LocalPlayer.Character
		for m, a in live do
			local root = m.Parent and m:FindFirstChild("HumanoidRootPart") :: BasePart?
			if not root or m:GetAttribute("Dead") then
				remove(m)
				continue
			end
			local far = (root.Position - cam.CFrame.Position).Magnitude > FAR
			a.folder.Parent = if far then nil else workspace
			if not far then
				a.fx.step(t, dt, root.CFrame)
				if m == me then
					local head = m:FindFirstChild("Head") :: BasePart?
					a.fx.firstPerson(head ~= nil and (head.Position - cam.CFrame.Position).Magnitude < 2)
				end
			end
		end
	end)
end

return Aura

--!strict
-- Salon (serveur public), comme le menu du web : pas de personnage libre. Le décor est une vraie carte vue
-- du ciel (MenuWorld) ; chaque groupe a son île vitrine au-dessus (Stages), où ses membres sont posés
-- immobiles, habillés de leur héros, face à la caméra fixe du client. Chaque changement de groupe
-- (arrivée, départ, expulsion) replace tout le monde.
local Players = game:GetService("Players")
local Stages = require(script.Parent.Stages) :: any
local MenuWorld = require(script.Parent.MenuWorld) :: any
local PartyService = require(script.Parent.PartyService)
local LockerService = require(script.Parent.LockerService) :: any
local Guns = require(script.Parent.Parent.Combat.Guns) :: any
local Cosmetic = require(script.Parent.Parent.Combat.Cosmetic) :: any
local ProfileService = require(script.Parent.Parent.ProfileService) :: any

local Lobby = {}

local stageOf: { [any]: number } = {} -- groupe → numéro d'île
local queued = false
local ready = false -- carte et modèles chargés
local PARK = CFrame.new(0, 3000, 0) -- en attendant : très haut, hors de vue

-- île libre la plus basse
local function freeStage(): number
	local used = {}
	for _, k in stageOf do
		used[k] = true
	end
	local k = 1
	while used[k] do
		k += 1
	end
	return k
end

-- replace chaque joueur sur l'île de son groupe, dans l'ordre des membres (le chef d'abord)
local function restage()
	queued = false
	if not ready then
		return
	end
	local live = {}
	for _, p in Players:GetPlayers() do
		local g = PartyService.groupOf(p.UserId)
		if g then
			live[g] = true
		end
	end
	for g in stageOf do
		if not live[g] then
			stageOf[g] = nil
		end
	end
	for g in live do
		local k = stageOf[g] or freeStage()
		stageOf[g] = k
		local order = { g.leader }
		for _, uid in g.members do
			if uid ~= g.leader then
				table.insert(order, uid)
			end
		end
		for i, uid in order do
			local p = Players:GetPlayerByUserId(uid)
			if p then
				p:SetAttribute("Stage", k)
				p:SetAttribute("Slot", i - 1)
				if p.Character then
					Stages.pose(p.Character, k, i - 1)
				end
			end
		end
	end
end

local function later()
	if not queued then
		queued = true
		task.defer(restage)
	end
end

function Lobby.init()
	Players.CharacterAutoLoads = false

	local function spawn(p: Player)
		if not p.Parent then
			return
		end
		p:LoadCharacterAsync()
		local char = p.Character
		if not char then
			return
		end
		-- immobile dès l'apparition (pas de chute dans le Vide), posé sur son île par restage
		local root = char:FindFirstChild("HumanoidRootPart") :: BasePart?
		if root then
			root.Anchored = true
			char:PivotTo(PARK)
		end
		local hum = char:FindFirstChildOfClass("Humanoid")
		if hum then
			hum.DisplayDistanceType = Enum.HumanoidDisplayDistanceType.None
			hum.HealthDisplayType = Enum.HumanoidHealthDisplayType.AlwaysOff
		end
		local prof = ProfileService.wait(p, 8)
		if prof and char.Parent then
			Cosmetic.dress(char, prof.p.equip.skin)
			Cosmetic.aura(char, Cosmetic.of(prof))
		end
		later()
	end

	PartyService.onChange(later)
	PartyService.init()
	-- nouveau héros équipé dans le casier : le personnage est rhabillé sur place
	LockerService.init(function(p: Player)
		spawn(p)
	end, function(p: Player)
		PartyService.refresh(p.UserId)
	end)
	Players.PlayerAdded:Connect(spawn)
	Players.PlayerRemoving:Connect(later)
	for _, p in Players:GetPlayers() do
		task.spawn(spawn, p)
	end
	task.spawn(function()
		MenuWorld.build()
		Stages.init()
		Guns.build() -- modèles d'armes pour l'aperçu des skins dans le casier
		ready = true
		restage()
	end)
end

return Lobby

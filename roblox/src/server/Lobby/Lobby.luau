--!strict
-- Salon (serveur public) : île du salon, apparition des personnages autour de la fontaine, groupes d'amis.
-- Un joueur qui tombe de l'île revient sur la place ; après une mort, il réapparaît au bout de 2 s.
local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local LobbyWorld = require(script.Parent.LobbyWorld) :: any
local PartyService = require(script.Parent.PartyService)
local LockerService = require(script.Parent.LockerService) :: any
local Guns = require(script.Parent.Parent.Combat.Guns) :: any
local Cosmetic = require(script.Parent.Parent.Combat.Cosmetic) :: any
local ProfileService = require(script.Parent.Parent.ProfileService) :: any

local FALL_Y = -60 -- studs : en dessous, on est tombé de l'île

local Lobby = {}

function Lobby.init()
	local spawns: { CFrame } = LobbyWorld.build()
	Guns.build() -- modèles d'armes pour l'aperçu des skins dans le casier
	local function spawnAt(): CFrame
		return spawns[math.random(1, #spawns)]
	end

	local function spawn(p: Player, at: CFrame?)
		if not p.Parent then
			return
		end
		p:LoadCharacterAsync()
		local char = p.Character
		if not char then
			return
		end
		char:PivotTo(at or spawnAt())
		local prof = ProfileService.wait(p, 8)
		if prof then
			Cosmetic.dress(char, prof.p.equip.skin)
			Cosmetic.aura(char, Cosmetic.of(prof))
		end
		local hum = char:FindFirstChildOfClass("Humanoid")
		if hum then
			hum.Died:Once(function()
				task.delay(2, spawn, p, nil)
			end)
		end
	end

	PartyService.init()
	-- nouveau héros équipé dans le casier : le personnage est rechargé sur place avec sa tenue
	LockerService.init(function(p: Player)
		local char = p.Character
		spawn(p, if char then char:GetPivot() else nil)
	end)
	Players.PlayerAdded:Connect(function(p)
		spawn(p, nil)
	end)
	for _, p in Players:GetPlayers() do
		task.spawn(spawn, p, nil)
	end

	-- chute de l'île : retour sur la place
	local acc = 0
	RunService.Heartbeat:Connect(function(dt: number)
		acc += dt
		if acc < 0.5 then
			return
		end
		acc = 0
		for _, p in Players:GetPlayers() do
			local char = p.Character
			local root = char and char:FindFirstChild("HumanoidRootPart") :: BasePart?
			if char and root and root.Position.Y < FALL_Y then
				root.AssemblyLinearVelocity = Vector3.zero
				char:PivotTo(spawnAt())
		local prof = ProfileService.wait(p, 8)
		if prof then
			Cosmetic.dress(char, prof.p.equip.skin)
			Cosmetic.aura(char, Cosmetic.of(prof))
		end
			end
		end
	end)
end

return Lobby

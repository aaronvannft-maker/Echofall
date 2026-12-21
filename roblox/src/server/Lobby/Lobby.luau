--!strict
-- Salon (serveur public) : île du salon, apparition des personnages autour de la fontaine, groupes d'amis.
-- Un joueur qui tombe de l'île revient sur la place ; après une mort, il réapparaît au bout de 2 s.
local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local LobbyWorld = require(script.Parent.LobbyWorld) :: any
local PartyService = require(script.Parent.PartyService)

local FALL_Y = -60 -- studs : en dessous, on est tombé de l'île

local Lobby = {}

function Lobby.init()
	local spawns: { CFrame } = LobbyWorld.build()
	local function spawnAt(): CFrame
		return spawns[math.random(1, #spawns)]
	end

	local function spawn(p: Player)
		if not p.Parent then
			return
		end
		p:LoadCharacterAsync()
		local char = p.Character
		if not char then
			return
		end
		char:PivotTo(spawnAt())
		local hum = char:FindFirstChildOfClass("Humanoid")
		if hum then
			hum.Died:Once(function()
				task.delay(2, spawn, p)
			end)
		end
	end

	PartyService.init()
	Players.PlayerAdded:Connect(spawn)
	for _, p in Players:GetPlayers() do
		task.spawn(spawn, p)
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
			end
		end
	end)
end

return Lobby

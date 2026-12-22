--!nonstrict
-- Émotes : le serveur relaie l'émote d'un joueur à tous (personnage + clé), une par seconde au plus,
-- seulement s'il est en vie, au sol et hors véhicule. Chaque client joue la pose sur ce personnage.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Emotes = require(ReplicatedStorage.Shared.Logic.Emotes)
local Actors = require(script.Parent.Combat.Actors)
local Remotes = require(script.Parent.Remotes)

local EmoteRelay = {}
local remote = Remotes.event("Emote")
local last: { [Player]: number } = {}

function EmoteRelay.init()
	remote.OnServerEvent:Connect(function(p: Player, k)
		if not Emotes.valid(k) then
			return
		end
		local a = Actors.ofPlayer(p)
		if not a or a.st ~= "alive" or a.drop ~= nil or a.veh or not a.model then
			return
		end
		local now = os.clock()
		if now - (last[p] or 0) < 1 then
			return
		end
		last[p] = now
		remote:FireAllClients(a.model, k)
	end)
	game:GetService("Players").PlayerRemoving:Connect(function(p)
		last[p] = nil
	end)
end

return EmoteRelay

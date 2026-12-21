--!strict
-- Canaux réseau de la partie, créés par le serveur dans ReplicatedStorage.Remotes.
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Net = {}
local folder = ReplicatedStorage:WaitForChild("Remotes")

function Net.event(name: string): RemoteEvent
	return folder:WaitForChild(name) :: RemoteEvent
end

-- demande au serveur (tir, rechargement, ramassage…)
function Net.act(action: string, ...: any)
	Net.event("Act"):FireServer(action, ...)
end

return Net

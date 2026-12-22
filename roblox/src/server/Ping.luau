--!nonstrict
-- Marquage (ping), comme le serveur du web (case 'ping') : relayé aux coéquipiers seulement, avec le genre
-- de marque (ennemi repéré, butin, « allons ici »). Deux par seconde au plus.
local Actors = require(script.Parent.Combat.Actors)
local Remotes = require(script.Parent.Remotes)

local KINDS = { enemy = true, loot = true, go = true }
local Ping = {}

function Ping.init()
	local ev = Remotes.event("Ping")
	ev.OnServerEvent:Connect(function(p, k, at)
		local a = Actors.ofPlayer(p)
		if not a or typeof(at) ~= "Vector3" or not KINDS[k] or os.clock() - (a.pingT or 0) < 0.5 then
			return
		end
		a.pingT = os.clock()
		for _, o in Actors.all() do
			if o.team == a.team and o.player and o.player.Parent then
				ev:FireClient(o.player, { a = a.id, name = a.name, k = k, at = at })
			end
		end
	end)
end

return Ping

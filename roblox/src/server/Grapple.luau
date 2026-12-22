--!nonstrict
-- Ancre (grappin) : le client tire et se déplace lui-même (son personnage lui appartient) ; le serveur
-- pose le point d'ancrage sur l'attribut « Gp » du personnage pour que tout le monde voie la corde,
-- et compte les utilisations (statistique et défi « Utilise l'Ancre N fois »).
local Scale = require(game:GetService("ReplicatedStorage").Shared.World.Scale)
local Actors = require(script.Parent.Combat.Actors)
local Remotes = require(script.Parent.Remotes)

local S = Scale.S
local RANGE = 70 -- mètres : portée de l'ancre (60) avec une marge pour le décalage de la caméra
local GrappleRelay = {}

function GrappleRelay.init()
	Remotes.event("Grapple").OnServerEvent:Connect(function(p, at)
		local a = Actors.ofPlayer(p)
		if not a or not a.model then
			return
		end
		if at == nil then
			a.model:SetAttribute("Gp", nil)
			return
		end
		if typeof(at) ~= "Vector3" or a.st ~= "alive" or not a.root or (at - a.root.Position).Magnitude > RANGE * S then
			return
		end
		a.model:SetAttribute("Gp", at)
		a.grapples = (a.grapples or 0) + 1
		-- au cas où le client ne lâche jamais : la traction dure 1,8 s au plus
		task.delay(2.5, function()
			if a.model and a.model:GetAttribute("Gp") == at then
				a.model:SetAttribute("Gp", nil)
			end
		end)
	end)
end

return GrappleRelay

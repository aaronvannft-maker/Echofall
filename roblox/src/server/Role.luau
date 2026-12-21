--!strict
-- Rôle de ce serveur et données d'arrivée des joueurs.
-- Un serveur réservé (créé quand un chef de groupe lance la partie) est une partie ; tout autre serveur
-- (public, ou serveur privé acheté par un joueur) est un salon.
local Role = {}

function Role.isMatch(): boolean
	return game.PrivateServerId ~= "" and game.PrivateServerOwnerId == 0
end

export type Join = {
	teleport: any?, -- données envoyées par un de nos serveurs (retour de partie, rejoindre par code, départ en partie)
	launch: string?, -- données d'une invitation Roblox (le code du groupe)
	referrer: number?, -- joueur qui a envoyé l'invitation
}

-- Les données de téléportation ne sont gardées que si elles viennent de ce lieu (donc d'un de nos serveurs).
function Role.joinOf(player: Player): Join
	local ok, data = pcall(player.GetJoinData, player)
	local jd: any = data -- ReferredByPlayerId manque aux définitions de types
	if not ok or type(jd) ~= "table" then
		return {}
	end
	return {
		teleport = if jd.SourcePlaceId == game.PlaceId then jd.TeleportData else nil,
		launch = if type(jd.LaunchData) == "string" then jd.LaunchData else nil,
		referrer = if type(jd.ReferredByPlayerId) == "number" then jd.ReferredByPlayerId else nil,
	}
end

return Role

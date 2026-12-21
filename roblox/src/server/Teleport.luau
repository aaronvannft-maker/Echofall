--!strict
-- Téléportations entre serveurs du lieu : vers une nouvelle partie (serveur réservé), vers le serveur d'un
-- groupe (rejoindre par code), retour au salon. Trois essais espacés si l'appel échoue tout de suite ;
-- les échecs plus tardifs arrivent par TeleportService.TeleportInitFailed.
local HttpService = game:GetService("HttpService")
local TeleportService = game:GetService("TeleportService")

local Teleport = {}

local function send(players: { Player }, opts: TeleportOptions, data: any): boolean
	opts:SetTeleportData(data)
	for attempt = 1, 3 do
		local ok, err = pcall(TeleportService.TeleportAsync, TeleportService, game.PlaceId, players, opts)
		if ok then
			return true
		end
		warn(string.format("[ECHOFALL] téléportation refusée (essai %d) : %s", attempt, tostring(err)))
		task.wait(attempt * 1.5)
	end
	return false
end

-- Tout le groupe part ensemble sur un nouveau serveur de partie.
function Teleport.toNewMatch(players: { Player }, data: any): boolean
	local opts = Instance.new("TeleportOptions")
	opts.ReservedServerId = HttpService:GenerateGUID(false)
	return send(players, opts, data)
end

-- Vers le serveur de partie formé par la recherche (plusieurs groupes, même identifiant).
function Teleport.toMatch(players: { Player }, matchId: string, data: any): boolean
	local opts = Instance.new("TeleportOptions")
	opts.ReservedServerId = matchId
	return send(players, opts, data)
end

-- Vers un serveur précis (celui du groupe qu'on rejoint).
function Teleport.toServer(players: { Player }, jobId: string, data: any): boolean
	local opts = Instance.new("TeleportOptions")
	opts.ServerInstanceId = jobId
	return send(players, opts, data)
end

-- Retour au salon : un serveur public, tous les joueurs de la liste ensemble.
function Teleport.toLobby(players: { Player }, data: any): boolean
	local opts = Instance.new("TeleportOptions")
	opts.ForcePublicServer = true
	return send(players, opts, data)
end

return Teleport

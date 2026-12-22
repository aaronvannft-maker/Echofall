--!strict
-- ECHOFALL (Roblox) : point d'entrée du serveur. Un serveur réservé joue une partie ; tous les autres sont des salons.
-- Le rôle est publié pour les clients (attribut Role de ReplicatedStorage : "lobby" ou "match").
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Data.Config) :: any
local Role = require(script.Role)

local role = if Role.isMatch() then "match" else "lobby"
ReplicatedStorage:SetAttribute("Role", role)
print(string.format("[ECHOFALL] serveur v%s démarré (%s)", Config.VERSION, if role == "match" then "partie" else "salon"))
local ProfileService = require(script.ProfileService) :: any
ProfileService.init()
local SettingsService = require(script.SettingsService) :: any
SettingsService.init()
local Purchases = require(script.Shop.Purchases) :: any
Purchases.init()
if role == "match" then
	(require(script.Match) :: any).init()
else
	require(script.Lobby.Lobby).init()
end

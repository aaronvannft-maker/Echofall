--!strict
-- ECHOFALL (Roblox) : point d'entrée du serveur.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Data.Config) :: any
local Match = require(script.Match) :: any

print(string.format("[ECHOFALL] serveur v%s démarré", Config.VERSION))
Match.init()

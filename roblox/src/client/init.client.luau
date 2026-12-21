--!strict
-- ECHOFALL (Roblox) : point d'entrée du client.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Data.Config) :: any
local HexFx = require(script.HexFx)

print(string.format("[ECHOFALL] client v%s prêt", Config.VERSION))
HexFx.init()

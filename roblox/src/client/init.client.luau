--!strict
-- ECHOFALL (Roblox) : point d'entrée du client. Salon : panneau du groupe ; partie : effets des secteurs.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Data.Config) :: any

local role = ReplicatedStorage:GetAttribute("Role")
while role == nil do
	ReplicatedStorage:GetAttributeChangedSignal("Role"):Wait()
	role = ReplicatedStorage:GetAttribute("Role")
end
print(string.format("[ECHOFALL] client v%s prêt (%s)", Config.VERSION, tostring(role)))
local Aura = require(script.Aura) :: any
task.spawn(Aura.init) -- auras des héros (salon et partie)
if role == "match" then
	require(script.HexFx).init()
	require(script.Match).init()
else
	require(script.Lobby.PartyGui).init()
	require(script.Lobby.Locker).init()
end

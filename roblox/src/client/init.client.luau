--!strict
-- ECHOFALL (Roblox) : point d'entrée du client. Salon : menus du web (principal, rejoindre, salon) ;
-- partie : effets des secteurs et interface de partie.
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
local Sfx = require(script.Sfx) :: any
task.spawn(Sfx.init)
-- paramètres du joueur (profil) : appliqués partout, écran ⚙ dans le salon et en partie
local Settings = require(script.Settings) :: any
Settings.init()
local SettingsApply = require(script.SettingsApply) :: any
SettingsApply.init()
local SettingsScreen = require(script.Ui.SettingsScreen) :: any
SettingsScreen.build()
if role == "match" then
	Sfx.music(true, 0.2)
	require(script.HexFx).init()
	require(script.Match).init()
else
	Sfx.music(true, 0.35)
	local Locker = require(script.Lobby.Locker) :: any
	Locker.init()
	-- boutons des menus vers les écrans du jeu ; faux : écran pas encore disponible
	local screens: { [string]: () -> () } = {
		locker = function()
			Locker.open("heroes")
		end,
		shop = function()
			Locker.open("shop")
		end,
		cases = function()
			Locker.open("cases")
		end,
		profile = function()
			Locker.openPass()
		end,
		settings = function()
			SettingsScreen.toggle(true)
		end,
	}
	require(script.Lobby.Menu).init(function(key: string): boolean
		local f = screens[key]
		if f then
			f()
		end
		return f ~= nil
	end)
end

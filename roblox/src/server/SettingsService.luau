--!nonstrict
-- Paramètres du joueur (Shared/Logic/Settings) gardés dans son profil, donc partagés entre le salon et les
-- parties : GetSettings les donne au client, SaveSettings les remplace après nettoyage (une fois par
-- demi-seconde au plus). Le profil est écrit avec le reste, à la sauvegarde suivante.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Settings = require(ReplicatedStorage.Shared.Logic.Settings)
local ProfileService = require(script.Parent.ProfileService)
local Remotes = require(script.Parent.Remotes)

local SettingsService = {}
local GAP = 0.5
local lastSave: { [Player]: number } = {}

function SettingsService.of(p: Player)
	local prof = ProfileService.wait(p, 10)
	return Settings.clean(prof and prof.p.settings)
end

-- couleur du joueur, visible des autres (étiquettes de nom du salon)
local function showColor(p: Player, s: any)
	p:SetAttribute("PColor", s.pcolor)
end

function SettingsService.save(p: Player, raw: any): boolean
	local prof = ProfileService.get(p)
	if not prof or os.clock() - (lastSave[p] or 0) < GAP then
		return false
	end
	lastSave[p] = os.clock()
	prof.p.settings = Settings.clean(raw)
	showColor(p, prof.p.settings)
	return true
end

function SettingsService.init()
	Remotes.func("GetSettings").OnServerInvoke = SettingsService.of
	Remotes.event("SaveSettings").OnServerEvent:Connect(SettingsService.save)
	local function arrive(p: Player)
		showColor(p, SettingsService.of(p))
	end
	game:GetService("Players").PlayerAdded:Connect(arrive)
	for _, p in game:GetService("Players"):GetPlayers() do
		task.spawn(arrive, p)
	end
	game:GetService("Players").PlayerRemoving:Connect(function(p)
		lastSave[p] = nil
	end)
end

return SettingsService

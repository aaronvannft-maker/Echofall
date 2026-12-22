--!nonstrict
-- Paramètres du joueur chez lui (logique partagée : Shared/Logic/Settings). Lus dans son profil au
-- démarrage (GetSettings), modifiés par l'écran ⚙, renvoyés au serveur une seconde après le dernier
-- changement (SaveSettings). Les modules lisent Settings.get au moment de s'en servir, ou écoutent changed.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Logic = require(ReplicatedStorage.Shared.Logic.Settings)

local Settings = {}
local values = Logic.defaults()
local ev = Instance.new("BindableEvent")
local saveAt = 0

Settings.Logic = Logic
Settings.changed = ev.Event -- (clé modifiée, ou "*" pour tout)
Settings.capturing = false -- l'écran attend une touche : les commandes du jeu sont suspendues

function Settings.get(k: string): any
	return values[k]
end

local function save()
	local at = os.clock()
	saveAt = at
	task.delay(1, function()
		if saveAt == at then
			ReplicatedStorage:WaitForChild("Remotes"):WaitForChild("SaveSettings"):FireServer(values)
		end
	end)
end

function Settings.set(k: string, v: any)
	values[k] = v
	values = Logic.clean(values)
	ev:Fire(k)
	save()
end

function Settings.reset()
	values = Logic.defaults()
	ev:Fire("*")
	save()
end

function Settings.init()
	task.spawn(function()
		local fn = ReplicatedStorage:WaitForChild("Remotes"):WaitForChild("GetSettings") :: RemoteFunction
		for _ = 1, 5 do
			local ok, raw = pcall(fn.InvokeServer, fn)
			if ok then
				values = Logic.clean(raw)
				ev:Fire("*")
				return
			end
			task.wait(2)
		end
	end)
end

return Settings

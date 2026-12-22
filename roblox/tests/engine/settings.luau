-- Dans le vrai moteur : le serveur démarre avec le service des paramètres (canaux GetSettings et
-- SaveSettings créés), et des réglages reçus sont nettoyés avant d'entrer dans un profil.
local RS = game:GetService("ReplicatedStorage")
local SSS = game:GetService("ServerScriptService")
local out = { warnings = {} }
game:GetService("LogService").MessageOut:Connect(function(msg, kind)
	if (kind == Enum.MessageType.MessageWarning or kind == Enum.MessageType.MessageError) and #out.warnings < 8 then
		table.insert(out.warnings, string.sub(msg, 1, 200))
	end
end)
local ok, err = pcall(function()
	local SettingsService = require(SSS:WaitForChild("Server", 10).SettingsService)
	SettingsService.init() -- le banc d'essai ne lance pas les scripts du serveur : on branche à la main
	local remotes = RS:WaitForChild("Remotes", 10)
	out.get = remotes:FindFirstChild("GetSettings") ~= nil
	out.save = remotes:FindFirstChild("SaveSettings") ~= nil
	local Settings = require(RS.Shared.Logic.Settings)
	local c = Settings.clean({ fov = 85, master = 2, binds = { grapple = "Q", pulse = "F" }, crosshair = "dot" })
	out.clean = { c.fov, c.master, c.binds.grapple, c.binds.pulse, c.crosshair }
	out.service = type(SettingsService.of) == "function"
	-- les noms de touches par défaut sont tous des touches Roblox
	local bad = {}
	for _, list in { Settings.KEYS, Settings.PAD } do
		for action, name in list do
			local okKey = pcall(function()
				return (Enum.KeyCode :: any)[name]
			end)
			if not okKey then
				table.insert(bad, action)
			end
		end
	end
	out.badKeys = bad
end)
out.ok = ok
out.err = if ok then nil else tostring(err)
return game:GetService("HttpService"):JSONEncode(out)

-- Écrans du salon (menu principal, rejoindre, salon, réglages du salon) pour comparaison avec le web.
-- Usage : lune run tools/uishot/screens/menu.luau <main|join|salon|cfg|locker[-ws|-gloves|-glider]> <largeur> <hauteur> <sortie.json>
local process = require("@lune/process")
local roblox = require("@lune/roblox")
local Instance, UDim2 = roblox.Instance, roblox.UDim2
local Shim = require("../shim")

local which, w, h, out = process.args[1], tonumber(process.args[2]), tonumber(process.args[3]), process.args[4]
-- onglet du casier ou de la boutique : locker-ws, shop-cases…
local base, tab = string.match(which, "^(%a+)%-(%a+)$")
if base then
	which = base
end
Shim.setup({ w = w, h = h, touch = h <= 500, keyboard = h > 500, inset = 58 })

local Profile = Shim.shared("Logic/Profile")
local LobbyCfg = Shim.shared("Logic/LobbyCfg")
local Locker = Shim.client("Lobby/Locker")
local prof = Profile.new(nil, {})
Locker.profile = function()
	return prof
end

local gui = Instance.new("ScreenGui")
gui.Name = "Menu"
gui.IgnoreGuiInset = true
gui.Parent = Shim.playerGui
local root = Instance.new("Frame")
root.Name = "Ecrans"
root.BackgroundTransparency = 1
root.Size = UDim2.fromScale(1, 1)
root.Parent = gui

local state = {
	code = "GNJH6",
	leader = 1,
	members = { { id = 1, name = "Asko", ready = false, level = 1, title = "Voyageur", color = 1 } },
	max = 4,
	cfg = LobbyCfg.defaults(),
}
local ctx = {
	gui = gui,
	compact = h <= 500,
	call = function()
		return true, nil
	end,
	go = function() end,
	state = function()
		return state
	end,
	toast = function() end,
	open = function() end,
	back = function() end,
	click = function() end,
}
local mods = {
	main = "Lobby/Menu/Main",
	join = "Lobby/Menu/Join",
	salon = "Lobby/Menu/Salon",
	cfg = "Lobby/Menu/Salon",
	locker = "Lobby/Menu/Casier",
	shop = "Lobby/Menu/Boutique",
	howto = "Lobby/Menu/Aide",
	arsenal = "Lobby/Menu/Arsenal",
	profile = "Lobby/Menu/Profil",
	account = "Lobby/Menu/Compte",
}
local scr = Shim.client(mods[which]).build(ctx, root)
scr.frame.Visible = true
scr.refresh(state)
if scr.shown then
	scr.shown(tab)
end
if which == "cfg" then
	local panel = scr.frame:FindFirstChild("Reglages", true)
	panel.Visible = true
end
Shim.dump(gui, out)

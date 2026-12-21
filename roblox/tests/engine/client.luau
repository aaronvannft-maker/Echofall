-- Modules du joueur dans le vrai moteur (lancé par scripts/engine.mjs). Les sessions d'exécution n'ont
-- pas de client : on charge chaque module et on construit le HUD sur le serveur pour attraper les
-- erreurs d'exécution (chemins de require, propriétés, appels) que l'analyseur ne voit pas.
local RS = game:GetService("ReplicatedStorage")
local SSS = game:GetService("ServerScriptService")
local StarterPlayer = game:GetService("StarterPlayer")
local HttpService = game:GetService("HttpService")
local out = { loaded = {}, errors = {} }

local function try(name: string, fn: () -> any)
	local ok, err = pcall(fn)
	if not ok then
		out.errors[name] = tostring(err)
	end
	return ok
end

local ok, err = pcall(function()
	local Remotes = require(SSS.Server.Remotes)
	for _, n in { "Act", "Inv", "Hit", "Hurt", "Feed", "Shot", "Proj", "Boom", "Kb", "Got", "Toast", "Drop", "Result" } do
		Remotes.event(n)
	end
	local Models = require(SSS.Server.World.Models)
	Models.load(60, { "gun_strate", "gun_eventail", "cargo_ship" })
	require(SSS.Server.Combat.Guns).build()
	local Client = StarterPlayer.StarterPlayerScripts.Client
	local Match = Client.Match
	local mods = {}
	for _, m in Match:GetDescendants() do
		if m:IsA("ModuleScript") then
			if try(m.Name, function()
				mods[m.Name] = require(m)
			end) then
				table.insert(out.loaded, m.Name)
			end
		end
	end
	try("Match(init)", function()
		require(Match)
	end)
	local gui = Instance.new("ScreenGui")
	gui.Parent = workspace -- pas de PlayerGui sur le serveur : on construit hors écran
	for _, name in { "Crosshair", "Vitals", "Loadout", "Feed", "Banner", "Touch", "EndScreen" } do
		try("build " .. name, function()
			mods[name].build(gui)
		end)
	end
	try("Crosshair.update", function()
		mods.Crosshair.update(0.03, true)
		mods.Crosshair.hit(true, false)
		mods.Crosshair.hurt(nil)
	end)
	try("Loadout.update", function()
		mods.State.inv.slots[1] = { key = "strate", rar = 3, mag = 12 }
		mods.State.inv.active = 1
		mods.Loadout.update()
		mods.State.receive({ slots = { { key = "eventail", rar = 1, mag = 4 }, false }, active = 1, ammo = { shells = 12 }, items = { kit = 2 }, armor = 1, reloadLeft = 1 })
		mods.Loadout.update()
	end)
	try("Feed", function()
		mods.Feed.kill({ k = "A", v = "B", w = "strate", head = true, mine = true })
		mods.Feed.kill({ v = "B", w = "void" })
		mods.Feed.toast("test")
	end)
	try("Banner", function()
		mods.Banner.set("titre", "sous-titre")
		mods.Banner.prompt("Ramasser", Color3.new(1, 0, 0))
	end)
	try("EndScreen", function()
		mods.EndScreen.result({ place = 1, kills = 3, dmg = 420, win = true, n = 12 })
	end)
	try("Viewmodel", function()
		mods.Viewmodel.set("strate", 3)
		mods.Viewmodel.kick(0.5)
		mods.Viewmodel.update(1 / 60, true, true, 0.5)
		mods.Viewmodel.set("fists", 0)
		mods.Viewmodel.update(1 / 60, false, false, 0)
		out.muzzle = tostring(mods.Viewmodel.muzzle())
	end)
	try("Fx", function()
		mods.Fx.tracer(Vector3.zero, Vector3.new(0, 0, -30), Color3.new(1, 1, 0))
		mods.Fx.boom("orage", Vector3.new(0, 5, 0))
		mods.Fx.boom("brume", Vector3.new(0, 5, 0))
		mods.Fx.damage(Vector3.new(0, 5, 0), 42, true, false)
	end)
	try("Lang", function()
		local Lang = require(RS.Shared.Lang)
		out.item = Lang.item("w", "strate", 3, 1)
		out.plate = Lang.item("r", "", 2, 1)
	end)
	out.hudChildren = #gui:GetDescendants()
end)
out.ok, out.err = ok, if ok then nil else tostring(err)
print("[client]", ok, err)
return HttpService:JSONEncode(out)

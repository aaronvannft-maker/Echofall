--!nonstrict
-- Bac à sable chez le joueur : relie l'outil de construction et la course (Builder) à leur affichage (Race)
-- et, en créatif, le menu [B] (Creative) aux demandes envoyées au serveur (Build, BuildCode). Hors bac à
-- sable, rien n'est branché.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Builder = require(script.Parent.Builder)
local Controls = require(script.Parent.Controls)
local Net = require(script.Parent.Net)
local Race = require(script.Parent.Hud.Race)
local Creative = require(script.Parent.Hud.Creative)
local Feed = require(script.Parent.Hud.Feed)
local Banner = require(script.Parent.Hud.Banner)

local Sandbox = {}
local active = false
local creative = false

local function code(action: string, arg: string?): any
	local fn = ReplicatedStorage:WaitForChild("Remotes"):WaitForChild("BuildCode") :: RemoteFunction
	local ok, res = pcall(fn.InvokeServer, fn, action, arg, Builder.yawQ())
	return if ok then res else nil
end

-- can() : à pied, en vie, aux commandes ; canMenu() : aucun autre écran ouvert
function Sandbox.init(gui: ScreenGui, can: () -> boolean, canMenu: () -> boolean)
	if ReplicatedStorage:GetAttribute("Mode") ~= "sandbox" then
		return
	end
	active = true
	creative = ReplicatedStorage:GetAttribute("Creative") == true
	Race.build(gui)
	Builder.init(creative, can, {
		race = Race.update,
		hint = Race.hint,
		toast = Feed.toast,
		banner = function(t, s)
			Banner.flash(t, s, 2.5)
		end,
	})
	if not creative then
		return
	end
	local build = Net.event("Build")
	Creative.build(gui, {
		spawn = function(k, key, rar)
			build:FireServer("spawn", k, key, rar)
		end,
		tool = Builder.setTool,
		export = function()
			return code("export")
		end,
		import = function(text)
			return code("import", text)
		end,
		clear = function()
			build:FireServer("clear")
		end,
		count = Builder.count,
	})
	Controls.on("creative", function(down)
		if down and (Creative.isOpen() or canMenu()) then
			Creative.toggle()
		end
	end)
end

function Sandbox.update(blocked: boolean)
	if active then
		Builder.update(blocked or Creative.isOpen())
	end
end

-- outil de construction en main : l'arme est rangée, le tir pose les pièces
function Sandbox.building(): boolean
	return active and Builder.tool() ~= nil
end

function Sandbox.menuOpen(): boolean
	return active and creative and Creative.isOpen()
end

function Sandbox.close()
	if active and creative then
		Creative.toggle(false)
		Builder.setTool(nil)
	end
end

return Sandbox

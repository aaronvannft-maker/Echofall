--!nonstrict
-- Écran Comment jouer (#scr-howto du web, HOWTO et renderControlsHelp de src/ui.js) : le principe, huit
-- cartes (Chute, Écho, Ancre, Résonance, Courants, Véhicules, Modes, Fusion), mouvement, bouclier,
-- multijoueur, puis les contrôles avec les touches choisies par le joueur. Cadre commun : Sheet.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Lang = require(ReplicatedStorage.Shared.Lang)
local SettingsLogic = require(ReplicatedStorage.Shared.Logic.Settings) :: any
local Settings = require(script.Parent.Parent.Parent.Settings) :: any
local Keys = require(script.Parent.Parent.Parent.Ui.Keys)
local Sheet = require(script.Parent.Sheet)

local Aide = {}

local CARDS = { "fall", "echo", "anchor", "reso", "wind", "veh", "modes", "fuse" }

-- textes des contrôles avec les touches du joueur
local function controls(): { { title: string, text: string } }
	local kb = SettingsLogic.effective(SettingsLogic.KEYS, Settings.get("binds") or {})
	local pad = SettingsLogic.effective(SettingsLogic.PAD, Settings.get("padBinds") or {})
	local K = function(a: string)
		return Keys.kbd(kb[a])
	end
	local P = function(a: string)
		return Keys.kbd(pad[a])
	end
	local move = Keys.kbd("W") .. Keys.kbd("A") .. Keys.kbd("S") .. Keys.kbd("D")
	return {
		{
			title = Lang.t("hw_kb"),
			text = Lang.t("hw_kb_p", move, K("jump"), K("sprint"), K("crouch"), K("reload"), K("interact"), K("grapple"), K("pulse"),
				K("slot1"), K("slot2"), K("slot3"), K("heal1"), K("shield2"), K("grenade"), K("smoke"), K("map"), K("inventory"), K("emote"), K("settings")),
		},
		{ title = Lang.t("hw_touch"), text = Lang.t("hw_touch_p") },
		{
			title = Lang.t("hw_pad"),
			text = Lang.t("hw_pad_p", P("fire"), P("ads"), P("jump"), P("crouch"), P("padAction"), P("swap"), P("grapple"), P("grenade"),
				P("pulse"), P("healBest"), P("shieldBest"), P("padPing"), P("padInv"), P("map")),
		},
	}
end

function Aide.build(ctx: any, root: Frame): any
	local S = Sheet.build(ctx, root, {
		name = "Aide",
		title = Lang.t("hw_title"),
		buttons = { { text = Lang.t("hw_ok"), onClick = function()
			ctx.back()
		end } },
	})

	local function render()
		S.clear()
		S.h3(Lang.t("hw_rule"))
		S.p(Lang.t("hw_rule_p"))
		local cards = {}
		for _, k in CARDS do
			table.insert(cards, { title = Lang.t("hw_" .. k), text = Lang.t("hw_" .. k .. "_p") })
		end
		S.cards(cards)
		for _, k in { "move", "shield", "multi" } do
			S.h3(Lang.t("hw_" .. k))
			S.p(Lang.t("hw_" .. k .. "_p"))
		end
		S.h3(Lang.t("hw_ctrl"))
		S.cards(controls())
	end

	return {
		frame = S.frame,
		refresh = function() end,
		shown = function()
			render()
			S.scroll.CanvasPosition = Vector2.zero
		end,
	}
end

return Aide

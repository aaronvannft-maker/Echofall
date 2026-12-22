--!nonstrict
-- Bac à sable créatif, comme le web (src/ui.js : raceHud, buildHint) : chrono du tour en cours sous le
-- minuteur (« 12,3 · porte 1/3 », meilleur tour de la partie et dernier tour), et rappel des commandes de
-- l'outil de construction en bas de l'écran (pièce choisie, poser, tourner, supprimer, ranger).
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local UserInputService = game:GetService("UserInputService")
local Lang = require(ReplicatedStorage.Shared.Lang)
local Pieces = require(ReplicatedStorage.Shared.Logic.Pieces)
local Style = require(script.Parent.Parent.Parent.Ui.Style)

local Race = {}
local host, chrono, detail
local hintHost, hintText

function Race.build(gui: ScreenGui)
	host = Instance.new("Frame")
	host.AnchorPoint = Vector2.new(0.5, 0)
	host.Position = UDim2.new(0.5, 0, 0, 78)
	host.Size = UDim2.fromOffset(260, 62)
	host.BackgroundColor3 = Style.C.ink
	host.BackgroundTransparency = 0.25
	host.Visible = false
	Style.corner(host, 10)
	Style.stroke(host, Color3.fromHex(Pieces.COLORS.gate), 2)
	host.Parent = gui
	chrono = Style.text(host, "", 28, Color3.fromHex("#ffcf3d"))
	chrono.Size = UDim2.new(1, 0, 0, 32)
	chrono.Position = UDim2.fromOffset(0, 4)
	detail = Style.text(host, "", 14, Style.C.muted)
	detail.Size = UDim2.new(1, 0, 0, 18)
	detail.Position = UDim2.fromOffset(0, 38)

	hintHost = Instance.new("Frame")
	hintHost.AnchorPoint = Vector2.new(0.5, 1)
	hintHost.Position = UDim2.new(0.5, 0, 1, -150)
	hintHost.Size = UDim2.fromOffset(560, 34)
	hintHost.BackgroundColor3 = Style.C.ink
	hintHost.BackgroundTransparency = 0.3
	hintHost.Visible = false
	Style.corner(hintHost, 10)
	hintHost.Parent = gui
	hintText = Style.text(hintHost, "", 15)
	hintText.Size = UDim2.fromScale(1, 1)
	hintText.RichText = true
end

-- r : { t (s), cp, n, best (ms)?, last (ms)? } pendant un tour, nil sinon
function Race.update(r)
	host.Visible = r ~= nil
	if not r then
		return
	end
	chrono.Text = "⏱ " .. Pieces.fmtMs(r.t * 1000)
	local parts = { Lang.t("race_gate", r.cp, r.n) }
	if r.best then
		table.insert(parts, Lang.t("race_best", Pieces.fmtMs(r.best)))
	end
	if r.last then
		table.insert(parts, Lang.t("race_last", Pieces.fmtMs(r.last)))
	end
	detail.Text = table.concat(parts, "  ·  ")
end

-- k : pièce choisie (nil : outil rangé)
function Race.hint(k: string?)
	hintHost.Visible = k ~= nil
	if not k then
		return
	end
	local touch = UserInputService.TouchEnabled and not UserInputService.KeyboardEnabled
	local pad = UserInputService.GamepadEnabled and not UserInputService.KeyboardEnabled
	local keys = if touch then "hint_touch" elseif pad then "hint_pad" else "hint_kb"
	hintText.Text = string.format('<font color="%s">%s %s</font>  ·  %s', Pieces.COLORS[k], Pieces.DEF[k].ico, Lang.t("pc_" .. k), Lang.t(keys))
end

return Race

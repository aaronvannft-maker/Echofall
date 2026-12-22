--!nonstrict
-- Fin de partie pour le joueur : « ÉLIMINÉ » à sa mort, puis le résultat (place, éliminations, dégâts)
-- et « VICTOIRE ! » pour l'équipe gagnante, avant le retour au salon avec son groupe.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local TweenService = game:GetService("TweenService")
local Lang = require(ReplicatedStorage.Shared.Lang)
local Style = require(script.Parent.Parent.Parent.Ui.Style)
local Sfx = require(script.Parent.Parent.Parent.Sfx)

local EndScreen = {}
local host: Frame
local title: TextLabel
local place: TextLabel
local stats: TextLabel
local foot: TextLabel

function EndScreen.build(gui: ScreenGui)
	host = Instance.new("Frame")
	host.Size = UDim2.fromScale(1, 1)
	host.BackgroundColor3 = Style.C.ink
	host.BackgroundTransparency = 1
	host.Visible = false
	host.ZIndex = 80
	host.Parent = gui
	title = Style.text(host, "", 72)
	title.AnchorPoint = Vector2.new(0.5, 0.5)
	title.Position = UDim2.fromScale(0.5, 0.36)
	title.Size = UDim2.fromOffset(900, 90)
	place = Style.text(host, "", 34, Style.C.gold)
	place.AnchorPoint = Vector2.new(0.5, 0.5)
	place.Position = UDim2.fromScale(0.5, 0.48)
	place.Size = UDim2.fromOffset(900, 40)
	stats = Style.text(host, "", 22, Style.C.muted)
	stats.AnchorPoint = Vector2.new(0.5, 0.5)
	stats.Position = UDim2.fromScale(0.5, 0.55)
	stats.Size = UDim2.fromOffset(900, 60)
	foot = Style.text(host, "", 18, Style.C.muted)
	foot.AnchorPoint = Vector2.new(0.5, 0.5)
	foot.Position = UDim2.fromScale(0.5, 0.68)
	foot.Size = UDim2.fromOffset(900, 52)
end

local function show(t: string, color: Color3, dim: number)
	host.Visible = true
	title.Text = t
	title.TextColor3 = color
	title.TextSize = 110
	TweenService:Create(title, TweenInfo.new(0.35, Enum.EasingStyle.Back), { TextSize = 72 }):Play()
	TweenService:Create(host, TweenInfo.new(0.5), { BackgroundTransparency = dim }):Play()
end

-- note : ligne sous le titre à la place de la place (arène : « Tu reviens à la prochaine manche »)
function EndScreen.eliminated(placeN: number?, total: number?, note: string?)
	show(Lang.t("eliminated"), Style.C.danger, 0.75)
	place.Text = note or (if placeN then Lang.t("place", placeN, total or placeN) else "")
	stats.Text = ""
	foot.Text = ""
	task.delay(3, function()
		if title.Text == Lang.t("eliminated") then
			host.Visible = false
		end
	end)
end

function EndScreen.hide()
	host.Visible = false
end

-- r = { place, kills, dmg, win, n, arena = { mon score, score adverse } | nil }
function EndScreen.result(r)
	local ar = type(r.arena) == "table" and r.arena
	local lost = if ar then Lang.t(if ar[1] == ar[2] then "ar_tie" else "ar_defeat") else Lang.t("eliminated")
	show(if r.win then Lang.t("victory") else lost, if r.win then Style.C.gold else Style.C.danger, 0.45)
	Sfx.play(if r.win then "win" else "hurt")
	place.Text = if ar then Lang.t("ar_final", ar[1] or 0, ar[2] or 0) else Lang.t("place", r.place or 0, r.n or 0)
	stats.Text = Lang.t("stats", r.kills or 0, r.dmg or 0)
	stats.TextColor3 = Style.C.muted
	local w = r.reward
	foot.Text = if type(w) == "table" then Lang.t("reward", w.gained or 0, w.coins or 0) .. (if (w.cases or 0) > 0 then " · " .. Lang.t("reward_cases", w.cases) else "") .. "\n" .. Lang.t("back_lobby") else Lang.t("back_lobby")
	-- classé : gain ou perte de cote et nouveau rang
	local rk = type(w) == "table" and w.ranked
	if type(rk) == "table" then
		local d = tonumber(rk.delta) or 0
		stats.Text ..= "\n" .. Lang.t("elo_line", (if d >= 0 then "+" else "") .. d, tostring(rk.label), tonumber(rk.elo) or 0) .. (if rk.promoted then "  " .. Lang.t("promoted") elseif rk.demoted then "  " .. Lang.t("demoted") else "")
		stats.TextColor3 = if d >= 0 then Style.C.gold else Style.C.danger
		if rk.promoted then
			Sfx.play("forge")
		end
	end
end

return EndScreen

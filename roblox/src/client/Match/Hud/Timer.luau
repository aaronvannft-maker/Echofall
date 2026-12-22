--!nonstrict
-- Minuteur de la chute des secteurs, en haut au centre (comme le web) : « Prochaine Chute » au calme,
-- « Effondrement » en orange qui pulse pendant l'alerte, puis « Éveil du Vide » et « Le Vide dévore ».
-- Calendrier publié par le serveur (attribut Schedule : JSON des phases, en secondes depuis le départ).
local HttpService = game:GetService("HttpService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Lang = require(ReplicatedStorage.Shared.Lang)
local Style = require(script.Parent.Parent.Parent.Ui.Style)
local TimerInfo = require(script.Parent.TimerInfo)

local Timer = {}
local host, label, value
local cache: { raw: string?, sc: any? } = { raw = nil, sc = nil }

local COLORS = {
	calm = Color3.new(1, 1, 1),
	warn = Color3.fromHex("#ff9a3d"),
	void = Color3.fromHex("#b26bff"),
}

function Timer.build(gui: ScreenGui)
	host = Instance.new("Frame")
	host.AnchorPoint = Vector2.new(0.5, 0)
	host.Position = UDim2.new(0.5, 0, 0, 12)
	host.Size = UDim2.fromOffset(220, 58)
	host.BackgroundColor3 = Style.C.ink
	host.BackgroundTransparency = 0.3
	host.Visible = false
	Style.corner(host, 10)
	Style.stroke(host, Style.C.ink, 2)
	host.Parent = gui
	label = Style.text(host, "", 15)
	label.Size = UDim2.new(1, 0, 0, 20)
	label.Position = UDim2.fromOffset(0, 4)
	value = Style.text(host, "", 28)
	value.Size = UDim2.new(1, 0, 0, 30)
	value.Position = UDim2.fromOffset(0, 24)
end

Timer.info = TimerInfo

local function schedule()
	local raw = ReplicatedStorage:GetAttribute("Schedule")
	if raw ~= cache.raw then
		cache.raw = raw
		cache.sc = if type(raw) == "string" then HttpService:JSONDecode(raw) else nil
	end
	return cache.sc
end

function Timer.update()
	local sc = schedule()
	local start = ReplicatedStorage:GetAttribute("MatchStart")
	local playing = ReplicatedStorage:GetAttribute("Phase") == "playing"
	if ReplicatedStorage:GetAttribute("Mode") == "sandbox" then
		-- bac à sable : pas de Chute, pas de fin (comme le web : « ∞ »)
		host.Visible = playing
		label.Text = Lang.t(if ReplicatedStorage:GetAttribute("Creative") then "sb_label_cr" else "sb_label")
		value.Text = "∞"
		value.TextColor3 = COLORS.calm
		return
	end
	host.Visible = sc ~= nil and start ~= nil and playing
	if not host.Visible then
		return
	end
	local key, left, state = Timer.info(sc, workspace:GetServerTimeNow() - start)
	label.Text = Lang.t(key)
	value.Text = if state == "void" then "∞" else string.format("%d:%02d", math.floor(left / 60), math.floor(left % 60))
	local c = COLORS[state]
	if state == "warn" then
		-- pulsation pendant l'alerte
		c = c:Lerp(Color3.new(1, 1, 1), (math.sin(os.clock() * 8) + 1) * 0.2)
	end
	value.TextColor3 = c
	label.TextColor3 = c
end

return Timer

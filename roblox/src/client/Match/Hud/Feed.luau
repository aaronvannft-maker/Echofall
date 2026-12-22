--!nonstrict
-- Fil des éliminations (haut gauche) et messages courts (haut centre : fusion, refus de soin, alertes).
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local TweenService = game:GetService("TweenService")
local Lang = require(ReplicatedStorage.Shared.Lang)
local Style = require(script.Parent.Parent.Parent.Ui.Style)

local Feed = {}
local list: Frame
local toasts: Frame

function Feed.build(gui: ScreenGui)
	list = Instance.new("Frame")
	list.BackgroundTransparency = 1
	list.Position = UDim2.fromOffset(20, 16)
	list.Size = UDim2.fromOffset(420, 200)
	list.Parent = gui
	local layout = Instance.new("UIListLayout")
	layout.Padding = UDim.new(0, 4)
	layout.SortOrder = Enum.SortOrder.LayoutOrder
	layout.Parent = list
	toasts = Style.toastHost(gui)
end

local order = 0
-- e = { k = tueur, v = victime, w = arme ou "void"/"storm", head, mine (c'est moi le tueur), me (c'est moi la victime) }
function Feed.kill(e)
	order += 1
	local text
	if e.w == "void" then
		text = Lang.t("feed_void", e.v)
	elseif e.w == "storm" then
		text = Lang.t("feed_storm", e.v)
	elseif e.w == "lava" then
		text = Lang.t("feed_lava", e.v)
	elseif e.w == "fade" then
		text = Lang.t("feed_fade", e.v)
	elseif e.w == "disperse" then
		text = Lang.t("feed_disperse", e.k or "?", e.v)
	elseif not e.k or e.k == e.v then
		text = Lang.t("feed_self", e.v)
	else
		text = string.format("%s  ›  %s%s  ›  %s%s", e.k, Lang.weapon(e.w or "fists"), if e.head then " ◎" else "", e.v, if e.echo then " (" .. Lang.t("echo_tag") .. ")" else "")
	end
	local pill = Style.text(list, text, 16, if e.mine then Style.C.gold elseif e.me then Style.C.danger else Style.C.txt)
	pill.LayoutOrder = order
	pill.Size = UDim2.new(0, 0, 0, 26)
	pill.AutomaticSize = Enum.AutomaticSize.X
	pill.BackgroundColor3 = Style.C.ink
	pill.BackgroundTransparency = 0.35
	Style.corner(pill, 6)
	local pad = Instance.new("UIPadding")
	pad.PaddingLeft = UDim.new(0, 8)
	pad.PaddingRight = UDim.new(0, 8)
	pad.Parent = pill
	task.delay(6, function()
		TweenService:Create(pill, TweenInfo.new(0.4), { TextTransparency = 1, BackgroundTransparency = 1, TextStrokeTransparency = 1 }):Play()
		task.wait(0.45)
		pill:Destroy()
	end)
	local kids = {}
	for _, c in list:GetChildren() do
		if c:IsA("TextLabel") then
			table.insert(kids, c)
		end
	end
	if #kids > 6 then
		table.sort(kids, function(a, b)
			return a.LayoutOrder < b.LayoutOrder
		end)
		kids[1]:Destroy()
	end
end

function Feed.toast(text: string, color: Color3?)
	Style.toast(toasts, text, color)
end

return Feed

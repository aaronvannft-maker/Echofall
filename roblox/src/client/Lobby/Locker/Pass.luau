--!nonstrict
-- Fenêtre du passe de combat : 50 paliers côte à côte, ligne gratuite en haut, ligne payante en bas.
-- Un palier atteint brille et se réclame d'un clic ; la ligne payante se débloque en Robux.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local MarketplaceService = game:GetService("MarketplaceService")
local Players = game:GetService("Players")
local Lang = require(ReplicatedStorage.Shared.Lang)
local BattlePass = require(ReplicatedStorage.Shared.Logic.BattlePass)
local Cases = require(ReplicatedStorage.Shared.Logic.Cases)
local Cosmetics = require(ReplicatedStorage.Shared.Data.Cosmetics)
local Products = require(ReplicatedStorage.Shared.Data.Products)
local Style = require(script.Parent.Parent.Parent.Ui.Style)
local Showcase = require(script.Parent.Parent.Parent.Ui.Showcase)

local Pass = {}
local COL_W, CARD_H = 128, 168
local GREEN = Color3.fromHex("#84ff94")
local PREMIUM = Color3.fromHex("#ff5ea8")

local function label(parent: Instance, text: string, size: number, color: Color3?, align: Enum.TextXAlignment?): TextLabel
	local t = Style.text(parent, text, size, color)
	t.TextXAlignment = align or Enum.TextXAlignment.Center
	t.TextWrapped = true
	return t
end

-- texte et couleur d'une récompense
local function describe(r): (string, Color3)
	if r.skin then
		local sk = Cases.skinById(r.skin)
		local R = Cosmetics.COS_RAR[sk.rar] or Cosmetics.COS_RAR.commun
		return sk.name, Color3.fromHex(R.color)
	elseif r.case then
		local C = Cosmetics.CASES[r.case]
		return C.name, Color3.fromHex(C.color)
	end
	return Lang.t("coins", tostring(r.coins)), Style.C.gold
end

-- call(action, ...) : envoie une action au serveur ; getProf() : profil courant
function Pass.new(gui: ScreenGui, call: (string, ...any) -> any?, getProf: () -> any)
	local win = Instance.new("Frame")
	win.Visible = false
	win.AnchorPoint = Vector2.new(0.5, 0.5)
	win.Position = UDim2.fromScale(0.5, 0.5)
	win.Size = UDim2.fromOffset(1060, 560)
	win.BackgroundColor3 = Style.C.p3
	Style.corner(win, 18)
	Style.stroke(win, Style.C.ink, 4)
	win.Parent = gui
	local title = label(win, Lang.t("bp_title"), 30, Style.C.gold, Enum.TextXAlignment.Left)
	title.Position = UDim2.fromOffset(20, 10)
	title.Size = UDim2.fromOffset(700, 36)
	local season = label(win, BattlePass.NAME, 16, Style.C.muted, Enum.TextXAlignment.Left)
	season.Position = UDim2.fromOffset(22, 44)
	season.Size = UDim2.fromOffset(500, 20)
	local closeBtn, closeHolder = Style.button(win, "✕", "danger", UDim2.fromOffset(48, 48), 22)
	closeHolder.Position = UDim2.new(1, -62, 0, 10)
	closeBtn.Activated:Connect(function()
		win.Visible = false
	end)
	local tierText = label(win, "", 22, Color3.new(1, 1, 1), Enum.TextXAlignment.Left)
	tierText.Position = UDim2.fromOffset(20, 72)
	tierText.Size = UDim2.fromOffset(240, 26)
	local bar = Instance.new("Frame")
	bar.BackgroundColor3 = Style.C.ink
	bar.Position = UDim2.fromOffset(260, 80)
	bar.Size = UDim2.fromOffset(460, 12)
	Style.corner(bar, 6)
	bar.Parent = win
	local fill = Instance.new("Frame")
	fill.BackgroundColor3 = Style.C.gold
	fill.Size = UDim2.fromScale(0, 1)
	Style.corner(fill, 6)
	fill.Parent = bar
	local buyBtn, buyHolder = Style.button(win, Lang.t("bp_unlock", Products.products.pass1.price), "green", UDim2.fromOffset(280, 48), 20)
	buyHolder.Position = UDim2.new(1, -350, 0, 62)
	buyBtn.Activated:Connect(function()
		MarketplaceService:PromptProductPurchase(Players.LocalPlayer, Products.products.pass1.id)
	end)
	-- étiquettes des deux lignes
	local freeTag = label(win, Lang.t("bp_free"), 16, Color3.new(1, 1, 1))
	freeTag.Rotation = -90
	freeTag.Position = UDim2.fromOffset(-50, 210)
	freeTag.Size = UDim2.fromOffset(150, 24)
	local paidTag = label(win, Lang.t("bp_paid"), 16, PREMIUM)
	paidTag.Rotation = -90
	paidTag.Position = UDim2.fromOffset(-50, 400)
	paidTag.Size = UDim2.fromOffset(150, 24)
	local scroll = Instance.new("ScrollingFrame")
	scroll.BackgroundColor3 = Style.C.ink
	scroll.BackgroundTransparency = 0.4
	scroll.Position = UDim2.fromOffset(40, 116)
	scroll.Size = UDim2.new(1, -60, 1, -136)
	scroll.ScrollingDirection = Enum.ScrollingDirection.X
	scroll.ScrollBarThickness = 10
	scroll.CanvasSize = UDim2.fromOffset(BattlePass.TIERS * COL_W + 20, 0)
	Style.corner(scroll, 12)
	scroll.Parent = win

	local function card(parent: Instance, track: string, tier: number, y: number, prof)
		local r = BattlePass.reward(track, tier)
		local c = Instance.new("TextButton")
		c.Text = ""
		c.AutoButtonColor = false
		c.Position = UDim2.fromOffset(4, y)
		c.Size = UDim2.fromOffset(COL_W - 8, CARD_H)
		c.BackgroundColor3 = if track == "p" then Color3.fromHex("#3a1a4a") else Color3.fromHex("#2a1a5c")
		Style.corner(c, 12)
		c.Parent = parent
		if not r then
			c.BackgroundTransparency = 0.6
			return
		end
		local text, color = describe(r)
		local why = BattlePass.why(prof.p, track, tier)
		local claimed = BattlePass.state(prof.p).got[track .. tier] == true
		local ready = why == nil
		Style.stroke(c, if ready then Style.C.gold else color, if ready then 4 else 2)
		if r.skin then
			local box = Instance.new("Frame")
			box.BackgroundTransparency = 1
			box.Position = UDim2.fromOffset(4, 4)
			box.Size = UDim2.new(1, -8, 0, 92)
			box.Parent = c
			Showcase.view(box, { kind = "skin", id = r.skin }, 0.15)
		else
			local ico = label(c, if r.case then "▣" else "◆", 48, color)
			ico.Position = UDim2.fromOffset(0, 12)
			ico.Size = UDim2.new(1, 0, 0, 70)
		end
		local name = label(c, text, 14, color)
		name.Position = UDim2.fromOffset(4, 98)
		name.Size = UDim2.new(1, -8, 0, 36)
		local st = label(c, if claimed then "✓" elseif ready then Lang.t("bp_claim") elseif track == "p" and not BattlePass.state(prof.p).paid then "🔒 R$" else "🔒", 14, if claimed then GREEN elseif ready then Style.C.gold else Style.C.muted)
		st.Position = UDim2.new(0, 0, 1, -28)
		st.Size = UDim2.new(1, 0, 0, 24)
		if not ready and not claimed then
			c.BackgroundTransparency = 0.35
		end
		c.Activated:Connect(function()
			if ready then
				call("claim", track, tier)
			elseif track == "p" and not BattlePass.state(prof.p).paid then
				MarketplaceService:PromptProductPurchase(Players.LocalPlayer, Products.products.pass1.id)
			end
		end)
	end

	local function redraw()
		local prof = getProf()
		if not prof or not win.Visible then
			return
		end
		local tier = BattlePass.tier(prof.p)
		tierText.Text = Lang.t("bp_tier", tier, BattlePass.TIERS)
		fill.Size = UDim2.fromScale(BattlePass.progress(prof.p), 1)
		buyHolder.Visible = not BattlePass.state(prof.p).paid
		for _, c in scroll:GetChildren() do
			if c:IsA("GuiObject") then
				c:Destroy()
			end
		end
		for t = 1, BattlePass.TIERS do
			local col = Instance.new("Frame")
			col.BackgroundTransparency = 1
			col.Position = UDim2.fromOffset(10 + (t - 1) * COL_W, 0)
			col.Size = UDim2.new(0, COL_W, 1, 0)
			col.Parent = scroll
			local num = label(col, tostring(t), 18, if t <= tier then Style.C.gold else Style.C.muted)
			num.Position = UDim2.fromOffset(0, 6)
			num.Size = UDim2.new(1, 0, 0, 22)
			card(col, "f", t, 32, prof)
			card(col, "p", t, 32 + CARD_H + 12, prof)
		end
		-- on se place sur le palier en cours
		scroll.CanvasPosition = Vector2.new(math.max(0, (tier - 2) * COL_W), 0)
	end

	return {
		open = function()
			win.Visible = true
			redraw()
		end,
		redraw = redraw,
		visible = function(): boolean
			return win.Visible
		end,
	}
end

return Pass

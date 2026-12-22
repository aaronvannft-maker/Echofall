--!nonstrict
-- Écran Boutique (#scr-shop du web, src/ui.js renderShop) : à gauche le panneau « Boutique » (Éclats du
-- joueur, onglets Skins / Armes / Couteaux / Caisses, et Robux propre à Roblox, une phrase d'aide, grille
-- de cartes avec leur prix) ; en bas à droite l'objet choisi (rareté, nom, description, étiquettes, chances
-- des caisses, Retour / Acheter, Équiper ou Ouvrir). Le héros choisi est montré dans la vitrine 3D.
-- Cadre commun : LockerLayout.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local TextService = game:GetService("TextService")
local Lang = require(ReplicatedStorage.Shared.Lang)
local SettingsLogic = require(ReplicatedStorage.Shared.Logic.Settings) :: any
local Settings = require(script.Parent.Parent.Parent.Settings) :: any
local Locker = require(script.Parent.Parent.Locker) :: any
local ShopCatalog = require(script.Parent.Parent.Locker.ShopCatalog) :: any
local Blocky = require(script.Parent.Parent.Parent.Ui.Blocky)
local Button = require(script.Parent.Parent.Parent.Ui.BlockyButton)
local LockerLayout = require(script.Parent.LockerLayout)
local Vitrine = require(script.Parent.Vitrine)
local Camera = require(script.Parent.Camera)

local C = Blocky.C
local Boutique = {}

local GEM = Color3.fromHex("#7ff6ff")
local METRICS = {
	compact = { coinsPx = 14, coinsPadX = 8, coinsPadY = 2, hintPx = 11, oddsPx = 11, oddsPad = 5, oddsGap = 1 },
	normal = { coinsPx = 18, coinsPadX = 12, coinsPadY = 4, hintPx = 13, oddsPx = 13, oddsPad = 8, oddsGap = 3 },
}

-- pastille des Éclats (.coins) : ◆ lumineux puis le nombre
local function coinsPill(parent: Instance, K: any, h: number): TextLabel
	local f = Instance.new("Frame")
	f.Name = "Eclats"
	f.BorderSizePixel = 0
	f.BackgroundColor3 = Color3.new(1, 1, 1)
	f.AutomaticSize = Enum.AutomaticSize.X
	f.AnchorPoint = Vector2.new(1, 0)
	f.Position = UDim2.new(1, 0, 0, 0)
	f.Size = UDim2.fromOffset(0, h)
	Blocky.corner(f, 12)
	Blocky.vgrad(f, { { 0, Color3.fromRGB(14, 6, 36), 0.7 }, { 1, Color3.fromRGB(40, 20, 90), 0.7 } })
	Blocky.border(f, 3, Color3.new(1, 1, 1), 0.3)
	local p = Instance.new("UIPadding")
	p.PaddingLeft, p.PaddingRight = UDim.new(0, K.coinsPadX + 3), UDim.new(0, K.coinsPadX + 3)
	p.Parent = f
	Blocky.list(f, 5, true)
	local gem = Blocky.text(f, { text = "◆", px = K.coinsPx, color = GEM, size = UDim2.new(0, 0, 1, 0), auto = Enum.AutomaticSize.X, order = 1 })
	gem.TextStrokeColor3 = GEM
	gem.TextStrokeTransparency = 0.6
	local n = Blocky.text(f, { text = "", px = K.coinsPx, kind = "display", size = UDim2.new(0, 0, 1, 0), auto = Enum.AutomaticSize.X, order = 2 })
	f.Parent = parent
	return n
end

-- nombre avec espaces des milliers (toLocaleString('fr-FR'))
local function thousands(n: number): string
	local s = tostring(math.floor(n))
	local out = string.reverse((string.gsub(string.reverse(s), "(%d%d%d)", "%1 ")))
	return (string.gsub(out, "^ ", ""))
end

function Boutique.build(ctx: any, root: Frame): any
	local K = if ctx.compact then METRICS.compact else METRICS.normal
	local tab = "skins"
	local sel: any = nil
	local current: any = nil
	local render: () -> () = function() end

	local L = LockerLayout.build(ctx, root, {
		name = "Boutique",
		title = Lang.t("sh_title"),
		tabs = {
			{ "skins", Lang.t("sh_tab_skins") }, { "ws", Lang.t("sh_tab_ws") }, { "knives", Lang.t("sh_tab_knives") },
			{ "cases", Lang.t("sh_tab_cases") }, { "robux", Lang.t("sh_tab_robux") },
		},
		tabPadX = 10,
		onTab = function(v)
			tab = v
			sel = nil
			render()
		end,
		action = function()
			local act = current and current.button.act
			if not act or not current.button.enabled then
				return
			end
			ctx.click()
			if act.kind == "equip" then
				Locker.call("equip", act.what, act.id, act.w)
			elseif act.kind == "buy" then
				Locker.call("buy", act.what, act.id)
			elseif act.kind == "open" then
				Locker.openCase(act.case)
			elseif act.kind == "robux" then
				Locker.robux(act.item)
			end
		end,
	})
	local frame = L.frame
	local M = L.M
	-- à droite de la ligne du titre (.coins : margin-left auto), hors de sa liste
	local coins = coinsPill(L.body, K, L.h2H)

	-- phrase d'aide sous les onglets
	local hint = Blocky.text(L.body, { text = "", px = K.hintPx, color = C.muted, wrap = true, xa = Enum.TextXAlignment.Left, ya = Enum.TextYAlignment.Top, size = UDim2.new(1, 0, 0, 0), pos = UDim2.fromOffset(0, L.tabsBottom - 2) })
	hint.LineHeight = 1.15
	hint.Name = "Aide"

	-- aucune caisse : encadré pointillé
	local empty = Instance.new("Frame")
	empty.Name = "Vide"
	empty.BackgroundColor3 = C.deep
	empty.BackgroundTransparency = 0.55
	empty.Size = UDim2.new(1, 0, 0, 0)
	empty.AutomaticSize = Enum.AutomaticSize.Y
	empty.Visible = false
	Blocky.corner(empty, 16)
	Blocky.border(empty, 3, Color3.new(1, 1, 1), 0.3)
	local ep = Instance.new("UIPadding")
	ep.PaddingTop, ep.PaddingBottom, ep.PaddingLeft, ep.PaddingRight = UDim.new(0, 18), UDim.new(0, 18), UDim.new(0, 18), UDim.new(0, 18)
	ep.Parent = empty
	Blocky.list(empty, 6, false, Enum.HorizontalAlignment.Center)
	Blocky.text(empty, { text = Lang.t("sh_empty"), px = 20, kind = "display", color = C.gold, shadow = 2, size = UDim2.new(1, 0, 0, 24), order = 1 })
	local ed = Blocky.text(empty, { text = Lang.t("sh_empty_desc"), px = 14, color = C.muted, wrap = true, size = UDim2.new(1, 0, 0, 0), auto = Enum.AutomaticSize.Y, order = 2 })
	ed.LineHeight = 1.3
	empty.Parent = L.body

	-- chances d'une caisse (.sh-odds)
	local odds = Instance.new("Frame")
	odds.Name = "Chances"
	odds.BackgroundColor3 = C.deep
	odds.BackgroundTransparency = 0.5
	odds.LayoutOrder = 3
	odds.Visible = false
	Blocky.corner(odds, 14)
	Blocky.border(odds, 2, Color3.new(1, 1, 1), 0.2)
	local op = Instance.new("UIPadding")
	op.PaddingTop, op.PaddingBottom = UDim.new(0, K.oddsPad), UDim.new(0, K.oddsPad)
	op.PaddingLeft, op.PaddingRight = UDim.new(0, 10), UDim.new(0, 10)
	op.Parent = odds
	Blocky.list(odds, K.oddsGap)
	odds.Parent = L.side
	local lineH = Blocky.ts(K.oddsPx) + 3

	-- achat direct en Robux d'un skin de boutique (Roblox)
	local robuxBtn = Button.new(L.side, { text = "", variant = "blue", m = L.btn, size = UDim2.new(1, 0, 0, L.btnH), order = 8, onClick = function()
		if current and current.robux then
			ctx.click()
			Locker.robux(current.robux.item)
		end
	end })
	robuxBtn.holder.Size = UDim2.new(1, 0, 0, L.btnH + L.btn.slab)
	robuxBtn.holder.Visible = false

	local function showOdds(list: { any }?)
		for _, c in odds:GetChildren() do
			if c:IsA("GuiObject") then
				c:Destroy()
			end
		end
		odds.Visible = list ~= nil
		if not list then
			return
		end
		Blocky.text(odds, { text = Lang.t("sh_odds"), px = K.oddsPx + 3, kind = "display", xa = Enum.TextXAlignment.Left, size = UDim2.new(1, 0, 0, lineH + 1), order = 0 })
		for i, o in list do
			local r = Blocky.box(odds, UDim2.new(1, 0, 0, lineH), i, "Ligne")
			Blocky.text(r, { text = o[1], px = K.oddsPx, color = Color3.fromHex(o[2]), shadow = 1, xa = Enum.TextXAlignment.Left, size = UDim2.fromScale(1, 1) })
			Blocky.text(r, { text = (string.gsub(tostring(o[3]), "%.", ",")) .. " %", px = K.oddsPx, xa = Enum.TextXAlignment.Right, size = UDim2.fromScale(1, 1) })
		end
		odds.Size = UDim2.new(1, 0, 0, (#list + 1) * lineH + 1 + #list * K.oddsGap + 2 * K.oddsPad)
	end

	local function vitrine(prof: any)
		local skin = if tab == "skins" and type(sel) == "number" then sel else prof.p.equip.skin
		Camera.glider(false)
		Vitrine.set({ color = Color3.fromHex(Settings.get("pcolor") or SettingsLogic.CHOICE.pcolor[1]), skin = skin })
	end

	render = function()
		local prof = Locker.profile()
		if not prof or not frame.Visible then
			return
		end
		L.tabs.set(tab)
		L.tabs.badge("cases", #prof.p.cases)
		coins.Text = Lang.t("sh_coins", thousands(prof.p.coins or 0))
		local items = ShopCatalog.items(prof, tab)
		local found = false
		for _, it in items do
			found = found or it.id == sel
		end
		if not found then
			sel = if items[1] then items[1].id else nil
		end

		-- phrase d'aide : la grille commence sous elle
		hint.Text = Lang.t("sh_hint_" .. tab)
		local hintH = math.ceil(TextService:GetTextSize(hint.Text, Blocky.ts(K.hintPx), Enum.Font.FredokaOne, Vector2.new(L.innerW, 1e4)).Y * 1.15)
		hint.Size = UDim2.new(1, 0, 0, hintH)
		local gridTop = L.tabsBottom - 2 + hintH + (if ctx.compact then 5 else 8)
		L.setGridTop(gridTop)
		empty.Position = UDim2.fromOffset(0, gridTop)
		empty.Visible = tab == "cases" and #items == 0

		-- grille : reconstruite quand la liste ou ce qui est possédé change
		local sig = tab
		local entries = {}
		for _, it in items do
			sig ..= it.price and it.price.text or (it.sub or "")
			table.insert(entries, {
				color = it.color, name = it.name, thumb = it.thumb, case = if it.case then it.color else nil, icon = it.robuxIcon, sub = it.sub,
				price = if it.price then it.price.text else nil, priceKind = if it.price then it.price.kind else nil,
				onClick = function()
					sel = it.id
					ctx.click()
					render()
				end,
			})
		end
		local handles = L.cards(sig, entries, if tab == "ws" or tab == "knives" then "wide" elseif tab == "cases" then "cases" else nil)
		current = nil
		for i, it in items do
			if it.id == sel then
				current = it
			end
			handles[i].set(it.id == sel, false)
		end
		if not current then
			L.show({ rar = "", rarColor = C.muted, name = Lang.t("sh_tab_cases"), text = "", tags = {} })
			showOdds(nil)
			robuxBtn.holder.Visible = false
			L.setAction(Lang.t("sh_open"), false)
			L.fit()
			vitrine(prof)
			return
		end

		-- objet choisi
		L.show({ rar = current.rar.label, rarColor = current.rar.color, name = current.name, text = current.desc, tags = current.tags, excl = Lang.t("sh_excl") })
		showOdds(current.odds)
		robuxBtn.holder.Visible = current.robux ~= nil
		if current.robux then
			robuxBtn.setText(current.robux.text)
		end
		L.setAction(current.button.text, current.button.enabled)
		L.fit()
		vitrine(prof)
	end
	L.height(odds, function()
		return odds.Size.Y.Offset
	end)
	L.height(robuxBtn.holder, function()
		return L.btnH + L.btn.slab
	end)

	local conn = Locker.changed:Connect(function()
		render()
	end)
	frame.Destroying:Connect(function()
		conn:Disconnect()
	end)

	return {
		frame = frame,
		refresh = function()
			render()
		end,
		-- arg : onglet à ouvrir ("skins", "ws", "knives", "cases", "robux")
		shown = function(arg: string?)
			if arg then
				tab = arg
			end
			sel = nil
			L.resetCards()
			render()
		end,
		hidden = function()
			local prof = Locker.profile()
			Vitrine.leave(if prof then prof.p.equip.skin else -1)
		end,
	}
end

return Boutique

--!nonstrict
-- Casier du salon : bandeau en haut à gauche (niveau, XP, Éclats, bouton CASIER) et fenêtre à onglets
-- (Caisses, Héros, Armes, Couteaux). À gauche la liste, à droite l'objet choisi en 3D et son action.
-- Le serveur applique tout (Locker) et renvoie le profil ; la fenêtre se redessine à chaque réponse.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local MarketplaceService = game:GetService("MarketplaceService")
local Players = game:GetService("Players")
local Lang = require(ReplicatedStorage.Shared.Lang)
local Cases = require(ReplicatedStorage.Shared.Logic.Cases)
local Profile = require(ReplicatedStorage.Shared.Logic.Profile)
local Ranked = require(ReplicatedStorage.Shared.Logic.Ranked)
local Style = require(script.Parent.Parent.Ui.Style)
local Showcase = require(script.Parent.Parent.Ui.Showcase)
local Catalog = require(script.Catalog)
local Reveal = require(script.Reveal)
local Pass = require(script.Pass)

local Locker = {}
local changedEv = Instance.new("BindableEvent")
Locker.changed = changedEv.Event -- profil reçu ou modifié (achat, équipement, caisse)
Locker.open = function(_t: string?) end
Locker.openPass = function() end
Locker.profile = function(): any
	return nil
end
local TABS = { { "cases", "tab_cases" }, { "heroes", "tab_heroes" }, { "weapons", "tab_ws" }, { "knives", "tab_knives" }, { "shop", "tab_shop" } }
local GREEN = Color3.fromHex("#84ff94")

local function sep(n: number): string
	local s = tostring(math.floor(n))
	return (s:reverse():gsub("(%d%d%d)", "%1 "):reverse():gsub("^ ", ""))
end

local function label(parent: Instance, text: string, size: number, color: Color3?, align: Enum.TextXAlignment?): TextLabel
	local t = Style.text(parent, text, size, color)
	t.TextXAlignment = align or Enum.TextXAlignment.Left
	t.TextWrapped = true
	return t
end

function Locker.init()
	local remotes = ReplicatedStorage:WaitForChild("Remotes")
	local fn = remotes:WaitForChild("Locker") :: RemoteFunction
	local shopFn = remotes:WaitForChild("Shop") :: RemoteFunction
	local profileEv = remotes:WaitForChild("Profile") :: RemoteEvent
	local gui = Instance.new("ScreenGui")
	gui.Name = "Casier"
	gui.ResetOnSpawn = false
	gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
	gui.DisplayOrder = 5
	Style.autoScale(gui)
	local toasts = Style.toastHost(gui)
	local prof = nil
	local tab = "cases"
	local selected: string? = nil -- clé de l'objet choisi
	local redraw: () -> () = function() end
	local pass = nil

	local function call(action: string, ...): any?
		local ok, resp = pcall(fn.InvokeServer, fn, action, ...)
		if not ok or type(resp) ~= "table" then
			Style.toast(toasts, Lang.t("err_?"), Style.C.danger)
			return nil
		end
		if resp.profile then
			prof = Profile.new(resp.profile.raw, { all = resp.profile.all })
		end
		if not resp.ok and resp.err then
			Style.toast(toasts, resp.err, Style.C.danger)
		end
		redraw()
		return resp
	end

	-- ---------- bandeau ----------
	local chip = Instance.new("Frame")
	chip.BackgroundColor3 = Style.C.p3
	chip.Position = UDim2.fromOffset(16, 16)
	chip.Size = UDim2.fromOffset(300, 168)
	Style.corner(chip, 14)
	Style.stroke(chip, Style.C.ink, 3)
	chip.Parent = gui
	local lvl = label(chip, "", 22, Style.C.gold)
	lvl.Position = UDim2.fromOffset(12, 6)
	lvl.Size = UDim2.fromOffset(120, 26)
	local coins = label(chip, "", 22, Style.C.gold, Enum.TextXAlignment.Right)
	coins.Position = UDim2.fromOffset(130, 6)
	coins.Size = UDim2.fromOffset(158, 26)
	local bar = Instance.new("Frame")
	bar.BackgroundColor3 = Style.C.ink
	bar.Position = UDim2.fromOffset(12, 34)
	bar.Size = UDim2.fromOffset(276, 8)
	Style.corner(bar, 4)
	bar.Parent = chip
	local fill = Instance.new("Frame")
	fill.BackgroundColor3 = Style.C.gold
	fill.Size = UDim2.fromScale(0, 1)
	Style.corner(fill, 4)
	fill.Parent = bar
	-- rang classé (palier, division, cote), couleur du palier
	local rank = label(chip, "", 18, Color3.new(1, 1, 1))
	rank.Position = UDim2.fromOffset(12, 46)
	rank.Size = UDim2.fromOffset(276, 22)
	local openBtn, openHolder = Style.button(chip, Lang.t("locker"), "primary", UDim2.fromOffset(276, 42), 20)
	openHolder.Position = UDim2.fromOffset(12, 72)
	local passBtn, passHolder = Style.button(chip, Lang.t("bp_button"), "blue", UDim2.fromOffset(276, 42), 18)
	passHolder.Position = UDim2.fromOffset(12, 120)

	-- ---------- fenêtre ----------
	local win = Instance.new("Frame")
	win.Visible = false
	win.AnchorPoint = Vector2.new(0.5, 0.5)
	win.Position = UDim2.fromScale(0.5, 0.5)
	win.Size = UDim2.fromOffset(1020, 600)
	win.BackgroundColor3 = Style.C.p3
	Style.corner(win, 18)
	Style.stroke(win, Style.C.ink, 4)
	win.Parent = gui
	local title = label(win, Lang.t("locker"), 34, Style.C.gold)
	title.Position = UDim2.fromOffset(20, 10)
	title.Size = UDim2.fromOffset(300, 40)
	local closeBtn, closeHolder = Style.button(win, "✕", "danger", UDim2.fromOffset(48, 48), 22)
	closeHolder.Position = UDim2.new(1, -62, 0, 10)
	local tabRow = Instance.new("Frame")
	tabRow.BackgroundTransparency = 1
	tabRow.Position = UDim2.fromOffset(20, 64)
	tabRow.Size = UDim2.new(1, -40, 0, 48)
	tabRow.Parent = win
	local tl = Instance.new("UIListLayout")
	tl.FillDirection = Enum.FillDirection.Horizontal
	tl.Padding = UDim.new(0, 10)
	tl.Parent = tabRow
	local list = Instance.new("ScrollingFrame")
	list.BackgroundColor3 = Style.C.ink
	list.BackgroundTransparency = 0.4
	list.Position = UDim2.fromOffset(20, 124)
	list.Size = UDim2.new(1, -380, 1, -144)
	list.ScrollBarThickness = 8
	list.AutomaticCanvasSize = Enum.AutomaticSize.Y
	list.CanvasSize = UDim2.new()
	Style.corner(list, 12)
	list.Parent = win
	local grid = Instance.new("UIGridLayout")
	grid.CellSize = UDim2.fromOffset(186, 76)
	grid.CellPadding = UDim2.fromOffset(10, 10)
	grid.SortOrder = Enum.SortOrder.LayoutOrder
	grid.Parent = list
	local pad = Instance.new("UIPadding")
	pad.PaddingTop, pad.PaddingLeft, pad.PaddingRight, pad.PaddingBottom = UDim.new(0, 10), UDim.new(0, 10), UDim.new(0, 10), UDim.new(0, 10)
	pad.Parent = list
	local detail = Instance.new("Frame")
	detail.BackgroundColor3 = Style.C.p1
	detail.Position = UDim2.new(1, -346, 0, 124)
	detail.Size = UDim2.new(0, 326, 1, -144)
	Style.corner(detail, 14)
	Style.stroke(detail, Style.C.ink, 3)
	detail.Parent = win

	local tabButtons = {}
	for i, t in TABS do
		local b, h = Style.button(tabRow, Lang.t(t[2]), if t[1] == "shop" then "green" else "base", UDim2.fromOffset(150, 46), 18)
		h.LayoutOrder = i
		tabButtons[t[1]] = b
		b.Activated:Connect(function()
			tab, selected = t[1], nil
			redraw()
		end)
	end

	local function entriesOf(): { any }
		if not prof then
			return {}
		end
		return if tab == "cases" then Catalog.cases(prof) elseif tab == "heroes" then Catalog.heroes(prof) elseif tab == "weapons" then Catalog.weapons(prof) elseif tab == "shop" then Catalog.shop(prof) else Catalog.knives(prof)
	end
	local function keyOf(e): string
		return if e.case then "case:" .. e.case elseif e.product then "product:" .. e.product else e.item.kind .. ":" .. e.item.id
	end

	local function stateText(e): (string, Color3)
		if e.case then
			return Lang.t("case_count", e.count), Style.C.gold
		elseif e.product then
			return if e.owned then Lang.t("active") else Lang.t("robux", e.robux), if e.owned then GREEN else GREEN
		elseif e.state == "equipped" then
			return Lang.t("equipped"), GREEN
		elseif e.state == "buy" then
			return Lang.t("buy", e.price), Style.C.gold
		elseif e.state == "locked" then
			return "🔒 " .. (e.hint or Lang.t("locked")), Style.C.muted
		end
		return "", Style.C.muted
	end

	local function openCase(kind: string)
		for i, c in prof.p.cases do
			if c.kind == kind then
				local resp = call("open", i)
				if resp and resp.ok and resp.result then
					win.Visible = false
					Reveal.play(gui, resp.result, function()
						win.Visible = true
					end)
				end
				return
			end
		end
	end

	local function showDetail(e)
		detail:ClearAllChildren()
		Style.corner(detail, 14)
		Style.stroke(detail, Style.C.ink, 3)
		if not e then
			local none = label(detail, if tab == "cases" then Lang.t("no_cases") else "", 18, Style.C.muted, Enum.TextXAlignment.Center)
			none.Position = UDim2.fromOffset(16, 16)
			none.Size = UDim2.new(1, -32, 1, -32)
			return
		end
		local name = label(detail, e.name, 24, e.color)
		name.Position = UDim2.fromOffset(16, 12)
		name.Size = UDim2.new(1, -32, 0, 56)
		local y = 72
		if e.item then
			local box = Instance.new("Frame")
			box.BackgroundColor3 = Style.C.ink
			box.BackgroundTransparency = 0.5
			box.Position = UDim2.fromOffset(16, y)
			box.Size = UDim2.new(1, -32, 0, 220)
			Style.corner(box, 12)
			box.Parent = detail
			Showcase.view(box, e.item)
			y += 228
		else
			-- caisse : les chances de chaque catégorie, comme sur le web
			local head = label(detail, Lang.t("odds_title"), 18, Style.C.muted)
			head.Position = UDim2.fromOffset(16, y)
			head.Size = UDim2.new(1, -32, 0, 22)
			y += 26
			for _, o in Cases.odds(e.case) do
				local line = label(detail, string.format("%s  —  %s %%", o[1], tostring(o[3])), 16, Color3.fromHex(o[2]))
				line.Position = UDim2.fromOffset(16, y)
				line.Size = UDim2.new(1, -32, 0, 20)
				y += 22
			end
			y += 6
		end
		if e.desc or e.hint then
			local d = label(detail, e.desc or e.hint, 15, Style.C.muted)
			d.Position = UDim2.fromOffset(16, y)
			d.Size = UDim2.new(1, -32, 0, 60)
			d.TextYAlignment = Enum.TextYAlignment.Top
		end
		local text, variant = nil, "green"
		if e.product then
			if not e.owned then
				text = Lang.t("robux", e.robux)
			end
		elseif e.case then
			text, variant = Lang.t("open"), "primary"
		elseif e.state == "equip" then
			text = Lang.t("equip")
		elseif e.state == "buy" then
			text, variant = Lang.t("buy", e.price), "primary"
		end
		local sk = e.item and e.item.kind == "skin" and e.state == "buy" and Cases.skinById(e.item.id)
		local robux = sk and Catalog.skinRobux(sk)
		if robux then
			local rb, rh = Style.button(detail, Lang.t("robux", robux), "green", UDim2.new(1, -32, 0, 48), 22)
			rh.Position = UDim2.new(0, 16, 1, -130)
			rb.Activated:Connect(function()
				local ok, id = pcall(shopFn.InvokeServer, shopFn, e.item.id)
				if ok and id then
					MarketplaceService:PromptProductPurchase(Players.LocalPlayer, id)
				end
			end)
		end
		if text then
			local b, h = Style.button(detail, text, variant, UDim2.new(1, -32, 0, 56), 24)
			h.Position = UDim2.new(0, 16, 1, -70)
			b.Activated:Connect(function()
				if e.product and e.pass then
					MarketplaceService:PromptGamePassPurchase(Players.LocalPlayer, e.product)
				elseif e.product then
					MarketplaceService:PromptProductPurchase(Players.LocalPlayer, e.product)
				elseif e.case then
					openCase(e.case)
				elseif e.state == "equip" then
					call("equip", e.item.kind, e.item.id, e.weapon)
				else
					call("buy", e.item.kind, e.item.id)
				end
			end)
		end
	end

	redraw = function()
		changedEv:Fire(prof)
		if prof then
			local info = prof:info()
			lvl.Text = Lang.t("level", info.level)
			coins.Text = Lang.t("coins", sep(prof:coins()))
			fill.Size = UDim2.fromScale(math.clamp(info.into / math.max(1, info.need), 0, 1), 1)
			local r = prof.p.ranked
			local t = Ranked.tierOf(r)
			rank.Text = string.format("🏆 %s · %d ELO", Ranked.rankLabel(r), r.elo)
			rank.TextColor3 = if t and t.color then Color3.fromHex(t.color) else Color3.new(1, 1, 1)
		end
		if pass then
			pass.redraw()
		end
		for key, b in tabButtons do
			b.TextColor3 = if key == tab then Style.C.gold else Color3.new(1, 1, 1)
		end
		if not win.Visible then
			return
		end
		for _, c in list:GetChildren() do
			if c:IsA("GuiObject") then
				c:Destroy()
			end
		end
		local entries = entriesOf()
		local current = nil
		for i, e in entries do
			local key = keyOf(e)
			if key == selected or (selected == nil and i == 1) then
				current, selected = e, key
			end
			local c = Instance.new("TextButton")
			c.AutoButtonColor = true
			c.Text = ""
			c.LayoutOrder = i
			c.BackgroundColor3 = if key == selected then Style.C.p1 else Color3.fromHex("#2a1a5c")
			Style.corner(c, 10)
			Style.stroke(c, if key == selected then Style.C.gold else e.color, if key == selected then 3 else 2)
			local stripe = Instance.new("Frame")
			stripe.BackgroundColor3 = e.color
			stripe.Size = UDim2.new(0, 6, 1, -12)
			stripe.Position = UDim2.fromOffset(6, 6)
			Style.corner(stripe, 3)
			stripe.Parent = c
			local n = label(c, e.name, 15)
			n.Position = UDim2.fromOffset(18, 4)
			n.Size = UDim2.new(1, -24, 0, 40)
			local st, col = stateText(e)
			local s = label(c, st, 13, col)
			s.Position = UDim2.new(0, 18, 1, -26)
			s.Size = UDim2.new(1, -24, 0, 22)
			s.TextTruncate = Enum.TextTruncate.AtEnd
			c.Parent = list
			c.Activated:Connect(function()
				selected = key
				redraw()
			end)
		end
		showDetail(current)
	end

	pass = Pass.new(gui, call, function()
		return prof
	end)
	passBtn.Activated:Connect(function()
		win.Visible = false
		pass.open()
		call("get")
	end)
	openBtn.Activated:Connect(function()
		win.Visible = not win.Visible
		call("get")
	end)
	closeBtn.Activated:Connect(function()
		win.Visible = false
	end)
	-- le menu du salon remplace le bandeau : il ouvre la fenêtre sur un onglet, ou le passe de combat
	chip.Visible = false
	Locker.open = function(t: string?)
		if t then
			tab = t
			selected = nil
		end
		win.Visible = true
		call("get")
	end
	Locker.openPass = function()
		win.Visible = false
		pass.open()
		call("get")
	end
	Locker.profile = function()
		return prof
	end
	-- profil changé par le serveur (achat Robux, VIP)
	profileEv.OnClientEvent:Connect(function(snap)
		prof = Profile.new(snap.raw, { all = snap.all })
		redraw()
	end)
	task.spawn(call, "get")
end

return Locker

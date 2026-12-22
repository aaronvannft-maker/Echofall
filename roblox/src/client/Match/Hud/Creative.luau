--!nonstrict
-- Menu du mode créatif, comme le web (src/ui.js : renderCreative) : [B], le bouton tactile 🛠 ou un appui
-- long sur la croix droite de la manette. Rareté choisie, armes (avec 3 paquets de munitions), véhicules,
-- pièces de construction (choisir une pièce ferme le menu et sort l'outil), code de circuit à copier ou à
-- coller (« EFC1-… », compatible avec le jeu web), munitions, soins et plaque. La souris est libérée.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local GuiService = game:GetService("GuiService")
local Config = require(ReplicatedStorage.Shared.Data.Config)
local Lang = require(ReplicatedStorage.Shared.Lang)
local Pieces = require(ReplicatedStorage.Shared.Logic.Pieces)
local Style = require(script.Parent.Parent.Parent.Ui.Style)
local Sfx = require(script.Parent.Parent.Parent.Sfx)

local Creative = {}
local VEH = { { "car", "🚙" }, { "boat", "🚤" }, { "heli", "🚁" } }
local overlay: Frame
local body: ScrollingFrame
local closeBtn: TextButton
local open = false
local rar = 3
local actions -- { spawn(k, key, rar), tool(k), export() -> string?, import(code) -> number?, clear(), count() -> number }
local order = 0

local function add(inst: GuiObject)
	order += 1
	inst.LayoutOrder = order
	inst.Parent = body
end

local function rarityColor(r: number): Color3
	return Color3.fromHex(Config.RARITY[r + 1].color)
end

local function heading(text: string)
	local h = Style.text(body, text, 18, Style.C.gold)
	h.Size = UDim2.new(1, 0, 0, 24)
	h.TextXAlignment = Enum.TextXAlignment.Left
	add(h)
end

local function note(text: string)
	local t = Style.text(body, text, 13, Style.C.muted)
	t.Size = UDim2.new(1, 0, 0, 0)
	t.AutomaticSize = Enum.AutomaticSize.Y
	t.TextWrapped = true
	t.TextXAlignment = Enum.TextXAlignment.Left
	add(t)
	return t
end

-- grille de tuiles (4 par ligne)
local function grid(): Frame
	local g = Instance.new("Frame")
	g.BackgroundTransparency = 1
	g.Size = UDim2.new(1, 0, 0, 0)
	g.AutomaticSize = Enum.AutomaticSize.Y
	local l = Instance.new("UIGridLayout")
	l.CellSize = UDim2.new(0.25, -6, 0, 52)
	l.CellPadding = UDim2.fromOffset(6, 6)
	l.SortOrder = Enum.SortOrder.LayoutOrder
	l.Parent = g
	add(g)
	return g
end

-- tuile : icône ou couleur à gauche, nom, petite ligne en dessous
local function tile(parent: Frame, n: number, mark: string, markColor: Color3, name: string, sub: string?, border: Color3?, onClick: () -> ())
	local b = Instance.new("TextButton")
	b.LayoutOrder = n
	b.Text = ""
	b.AutoButtonColor = true
	b.BackgroundColor3 = Style.C.ink
	b.BackgroundTransparency = 0.2
	Style.corner(b, 10)
	Style.stroke(b, border or Color3.fromRGB(80, 64, 140), 2)
	local m = Style.text(b, mark, 22, markColor)
	m.Size = UDim2.new(0, 34, 1, 0)
	m.Position = UDim2.fromOffset(4, 0)
	local t = Style.text(b, name, 14)
	t.Position = UDim2.fromOffset(40, if sub then 7 else 0)
	t.Size = UDim2.new(1, -44, 0, if sub then 20 else 52)
	t.TextXAlignment = Enum.TextXAlignment.Left
	t.TextTruncate = Enum.TextTruncate.AtEnd
	if sub then
		local s = Style.text(b, sub, 11, Style.C.muted)
		s.Position = UDim2.fromOffset(40, 27)
		s.Size = UDim2.new(1, -44, 0, 16)
		s.TextXAlignment = Enum.TextXAlignment.Left
	end
	b.Activated:Connect(function()
		Sfx.play("ui")
		onClick()
	end)
	b.Parent = parent
	return b
end

local function row(): Frame
	local r = Instance.new("Frame")
	r.BackgroundTransparency = 1
	r.Size = UDim2.new(1, 0, 0, 40)
	local l = Instance.new("UIListLayout")
	l.FillDirection = Enum.FillDirection.Horizontal
	l.Padding = UDim.new(0, 8)
	l.VerticalAlignment = Enum.VerticalAlignment.Center
	l.SortOrder = Enum.SortOrder.LayoutOrder
	l.Parent = r
	add(r)
	return r
end

local render

local function rarityRow()
	local r = row()
	for i = 1, #Config.RARITY do
		local on = i - 1 == rar
		local b, holder = Style.button(r, Lang.rarity(i - 1), if on then "primary" else "base", UDim2.fromOffset(110, 34), 14)
		holder.LayoutOrder = i
		Style.stroke(b, rarityColor(i - 1), if on then 3 else 1)
		b.Activated:Connect(function()
			rar = i - 1
			Sfx.play("ui")
			render()
		end)
	end
end

local function shareRow()
	local r = row()
	r.Size = UDim2.new(1, 0, 0, 44)
	local field = Style.field(r, UDim2.new(1, -420, 0, 38), 14)
	field.LayoutOrder = 2
	field.PlaceholderText = Lang.t("cr_paste_ph")
	field.TextTruncate = Enum.TextTruncate.AtEnd
	local status = note(Lang.t("cr_count", actions.count()))
	local copy, ch = Style.button(r, Lang.t("cr_copy"), "blue", UDim2.fromOffset(130, 38), 13)
	ch.LayoutOrder = 1
	copy.Activated:Connect(function()
		Sfx.play("ui")
		local code = actions.export()
		if not code or code == "" then
			status.Text = Lang.t("cr_none")
			return
		end
		-- Roblox n'écrit pas dans le presse-papiers : le code est sélectionné, prêt pour Ctrl+C
		field.Text = code
		field:CaptureFocus()
		field.SelectionStart = 1
		field.CursorPosition = #code + 1
		status.Text = Lang.t("cr_copied")
	end)
	local paste, ph = Style.button(r, Lang.t("cr_build"), "green", UDim2.fromOffset(130, 38), 13)
	ph.LayoutOrder = 3
	paste.Activated:Connect(function()
		Sfx.play("ui")
		local n = actions.import(field.Text)
		status.Text = if n and n > 0 then Lang.t("cr_built", n) else Lang.t("cr_bad")
		if n and n > 0 then
			Creative.toggle(false)
		end
	end)
	local clear, clh = Style.button(r, Lang.t("cr_clear"), "danger", UDim2.fromOffset(140, 38), 13)
	clh.LayoutOrder = 4
	clear.Activated:Connect(function()
		Sfx.play("ui")
		actions.clear()
		status.Text = Lang.t("cr_cleared")
	end)
end

render = function()
	for _, ch in body:GetChildren() do
		if ch:IsA("GuiObject") then
			ch:Destroy()
		end
	end
	order = 0
	rarityRow()
	heading(Lang.t("cr_weapons"))
	local g = grid()
	for i, key in Config.WEAPON_KEYS do
		tile(g, i, "✦", rarityColor(rar), Lang.weapon(key), Lang.t("wc_" .. key), rarityColor(rar), function()
			actions.spawn("w", key, rar)
		end)
	end
	local n
	heading(Lang.t("cr_vehicles"))
	g = grid()
	for i, v in VEH do
		tile(g, i, v[2], Style.C.txt, Lang.t("veh_" .. v[1]), nil, nil, function()
			actions.spawn("v", v[1], 0)
			Creative.toggle(false)
		end)
	end
	heading(Lang.t("cr_build_h"))
	note(Lang.t("cr_build_d"))
	g = grid()
	for i, k in Pieces.KEYS do
		tile(g, i, Pieces.DEF[k].ico, Color3.fromHex(Pieces.COLORS[k]), Lang.t("pc_" .. k), nil, Color3.fromHex(Pieces.COLORS[k]), function()
			Creative.toggle(false)
			actions.tool(k)
		end)
	end
	shareRow()
	heading(Lang.t("cr_supplies"))
	g = grid()
	n = 0
	for _, k in Config.AMMO_KEYS do
		n += 1
		tile(g, n, "■", Color3.fromHex(Config.AMMO[k].color), Lang.t("a_" .. k), nil, nil, function()
			actions.spawn("a", k, 0)
		end)
	end
	for _, k in Config.ITEM_KEYS do
		local I = Config.ITEMS[k]
		n += 1
		tile(g, n, I.icon, Color3.fromHex(I.color), Lang.t("i_" .. k), nil, nil, function()
			actions.spawn("i", k, 1)
		end)
	end
	n += 1
	tile(g, n, "⬢", rarityColor(rar), Lang.t("plate", Lang.rarity(rar)), nil, rarityColor(rar), function()
		actions.spawn("r", "plaque", rar)
	end)
end

function Creative.build(gui: ScreenGui, a)
	actions = a
	overlay = Instance.new("Frame")
	overlay.Size = UDim2.fromScale(1, 1)
	overlay.BackgroundColor3 = Color3.new(0, 0, 0)
	overlay.BackgroundTransparency = 0.45
	overlay.Visible = false
	overlay.ZIndex = 40
	overlay.Parent = gui
	local modal = Instance.new("TextButton")
	modal.Size = UDim2.fromScale(1, 1)
	modal.BackgroundTransparency = 1
	modal.Text = ""
	modal.Modal = true -- libère la souris en 1re personne
	modal.Parent = overlay
	local panel = Style.panel(overlay, 760)
	panel.AnchorPoint = Vector2.new(0.5, 0.5)
	panel.Position = UDim2.fromScale(0.5, 0.5)
	local title = Style.text(panel, Lang.t("cr_title"), 28, Style.C.txt)
	title.Size = UDim2.new(1, 0, 0, 34)
	title.LayoutOrder = 1
	body = Instance.new("ScrollingFrame")
	body.BackgroundTransparency = 1
	body.BorderSizePixel = 0
	body.Size = UDim2.new(1, 0, 0, 470)
	body.CanvasSize = UDim2.new()
	body.AutomaticCanvasSize = Enum.AutomaticSize.Y
	body.ScrollBarThickness = 6
	body.LayoutOrder = 2
	body.Parent = panel
	local list = Instance.new("UIListLayout")
	list.Padding = UDim.new(0, 8)
	list.SortOrder = Enum.SortOrder.LayoutOrder
	list.Parent = body
	local pad = Instance.new("UIPadding")
	pad.PaddingRight = UDim.new(0, 10)
	pad.Parent = body
	local b, holder = Style.button(panel, Lang.t("inv_close"), "primary", UDim2.fromOffset(180, 44), 18)
	holder.LayoutOrder = 3
	closeBtn = b
	b.Activated:Connect(function()
		Creative.toggle(false)
	end)
end

function Creative.isOpen(): boolean
	return open
end

function Creative.toggle(on: boolean?)
	local want = if on == nil then not open else on
	if want == open then
		return
	end
	open = want
	overlay.Visible = open
	Sfx.play("ui")
	if open then
		render()
		GuiService.SelectedObject = closeBtn
	elseif GuiService.SelectedObject and GuiService.SelectedObject:IsDescendantOf(overlay) then
		GuiService.SelectedObject = nil
	end
end

return Creative

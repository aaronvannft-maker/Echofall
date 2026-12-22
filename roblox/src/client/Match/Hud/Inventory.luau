--!nonstrict
-- Écran d'inventaire, comme le web (src/ui.js : renderInv) : [TAB], la croix droite de la manette ou le
-- bouton tactile 🎒. À gauche les deux armes (rareté, description, dégâts, cadence, chargeur) et l'armure ;
-- à droite les munitions et les objets. On peut utiliser un objet ou lâcher une arme, un paquet de munitions
-- ou un objet devant soi. L'écran libère la souris (bouton « Modal ») et se met à jour à chaque envoi.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local GuiService = game:GetService("GuiService")
local Config = require(ReplicatedStorage.Shared.Data.Config)
local Lang = require(ReplicatedStorage.Shared.Lang)
local Style = require(script.Parent.Parent.Parent.Ui.Style)
local Sfx = require(script.Parent.Parent.Parent.Sfx)
local State = require(script.Parent.Parent.State)

local Inventory = {}
local overlay: Frame
local left: Frame
local right: Frame
local closeBtn: TextButton
local open = false
local actions: { use: (string) -> (), drop: (string, any) -> (), leave: () -> (), settings: () -> () }
local leaveHold: Frame

local function rarityColor(r: number): Color3
	local R = Config.RARITY[r + 1]
	return if R then Color3.fromHex(R.color) else Color3.fromRGB(85, 85, 85)
end

local function column(parent: Instance, x: number): Frame
	local f = Instance.new("Frame")
	f.BackgroundTransparency = 1
	f.Position = UDim2.fromOffset(x, 0)
	f.Size = UDim2.new(0.5, -8, 0, 0)
	f.AutomaticSize = Enum.AutomaticSize.Y
	local list = Instance.new("UIListLayout")
	list.Padding = UDim.new(0, 6)
	list.SortOrder = Enum.SortOrder.LayoutOrder
	list.Parent = f
	f.Parent = parent
	return f
end

local order = 0
local function add(inst: GuiObject, parent: Instance)
	order += 1
	inst.LayoutOrder = order
	inst.Parent = parent
end

local function heading(parent: Frame, text: string)
	local h = Style.text(parent, text, 18, Style.C.gold)
	h.Size = UDim2.new(1, 0, 0, 24)
	h.TextXAlignment = Enum.TextXAlignment.Left
	add(h, parent)
end

-- carte arrondie, bordée de la couleur de rareté
local function card(parent: Frame, color: Color3, height: number): Frame
	local c = Instance.new("Frame")
	c.Size = UDim2.new(1, 0, 0, height)
	c.BackgroundColor3 = Style.C.ink
	c.BackgroundTransparency = 0.25
	Style.corner(c, 10)
	Style.stroke(c, color, 2)
	add(c, parent)
	return c
end

local function line(parent: Instance, text: string, size: number, color: Color3?, y: number, h: number?): TextLabel
	local t = Style.text(parent, text, size, color)
	t.Position = UDim2.fromOffset(10, y)
	t.Size = UDim2.new(1, -20, 0, h or size + 4)
	t.TextXAlignment = Enum.TextXAlignment.Left
	t.TextWrapped = true
	return t
end

local function small(parent: Instance, text: string, variant: string, x: number, onClick: () -> ())
	local b, holder = Style.button(parent, text, variant, UDim2.fromOffset(82, 30), 14)
	holder.AnchorPoint = Vector2.new(1, 0.5)
	holder.Position = UDim2.new(1, x, 0.5, 0)
	b.Activated:Connect(function()
		Sfx.play("ui")
		onClick()
	end)
end

local function weaponCard(i: number, s)
	if not s then
		local c = card(left, Color3.fromRGB(70, 60, 110), 40)
		line(c, Lang.t("inv_empty", i), 15, Style.C.muted, 10)
		return
	end
	local W = Config.WEAPONS[s.key]
	local R = Config.RARITY[s.rar + 1]
	local c = card(left, rarityColor(s.rar), 118)
	line(c, Lang.weapon(s.key) .. "  ·  " .. Lang.rarity(s.rar), 17, rarityColor(s.rar), 6)
	line(c, Lang.t("wd_" .. s.key), 13, Style.C.muted, 28, 34)
	local dmg = tostring(math.round(W.dmg * R.mult)) .. (if W.pellets then "×" .. W.pellets else "")
	line(c, Lang.t("inv_stats", dmg, W.rpm, s.mag, W.mag), 13, Style.C.txt, 66)
	local holder = Instance.new("Frame")
	holder.BackgroundTransparency = 1
	holder.Position = UDim2.new(0, 0, 1, -38)
	holder.Size = UDim2.new(1, -8, 0, 34)
	holder.Parent = c
	small(holder, Lang.t("inv_drop"), "danger", 0, function()
		actions.drop("w", i)
	end)
end

local function render()
	for _, col in { left, right } do
		for _, ch in col:GetChildren() do
			if ch:IsA("GuiObject") then
				ch:Destroy()
			end
		end
	end
	local inv = State.inv
	order = 0
	heading(left, Lang.t("inv_weapons"))
	weaponCard(1, inv.slots[1])
	weaponCard(2, inv.slots[2])
	heading(left, Lang.t("inv_armor"))
	if inv.armor >= 0 then
		local c = card(left, rarityColor(inv.armor), 52)
		line(c, Lang.t("plate", Lang.rarity(inv.armor)), 16, rarityColor(inv.armor), 6)
		line(c, Lang.t("inv_plate_d", Config.ARMOR_MAX[inv.armor + 1]), 13, Style.C.muted, 28)
	else
		local c = card(left, Color3.fromRGB(85, 85, 85), 52)
		line(c, Lang.t("inv_noplate"), 16, Style.C.txt, 6)
		line(c, Lang.t("inv_noplate_d"), 13, Style.C.muted, 28)
	end
	heading(right, Lang.t("inv_ammo"))
	for _, k in Config.AMMO_KEYS do
		local A = Config.AMMO[k]
		local n = inv.ammo[k] or 0
		local c = card(right, Color3.fromRGB(60, 45, 110), 40)
		local t = line(c, "■  " .. Lang.t("a_" .. k), 15, Style.C.txt, 10)
		t.RichText = true
		t.Text = string.format('<font color="%s">■</font>  %s   <b>%d / %d</b>', A.color, Lang.t("a_" .. k), n, A.max)
		if n > 0 then
			small(c, Lang.t("inv_drop"), "danger", -6, function()
				actions.drop("a", k)
			end)
		end
	end
	heading(right, Lang.t("inv_items"))
	for _, k in Config.ITEM_KEYS do
		local I = Config.ITEMS[k]
		local n = inv.items[k] or 0
		local c = card(right, Color3.fromRGB(60, 45, 110), 48)
		local t = line(c, "", 15, Style.C.txt, 4)
		t.RichText = true
		t.Text = string.format('<font color="%s">%s</font>  %s   <b>%d / %d</b>', I.color, I.icon, Lang.t("i_" .. k), n, I.max)
		line(c, Lang.t("id_" .. k), 12, Style.C.muted, 26).Size = UDim2.new(1, -190, 0, 16)
		if n > 0 then
			small(c, Lang.t("inv_drop"), "danger", -6, function()
				actions.drop("i", k)
			end)
			if I.kind ~= "throw" then
				small(c, Lang.t("inv_use"), "green", -94, function()
					Inventory.toggle(false)
					actions.use(k)
				end)
			end
		end
	end
end

-- use(objet) : se soigner ; drop(genre, emplacement ou clé) : lâcher ; leave : retour au salon (bac à
-- sable) ; settings : ouvrir les paramètres (le seul accès au tactile et à la manette en partie)
function Inventory.build(gui: ScreenGui, use: (string) -> (), drop: (string, any) -> (), leave: () -> (), settings: () -> ())
	actions = { use = use, drop = drop, leave = leave, settings = settings }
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
	local panel = Style.panel(overlay, 720)
	panel.AnchorPoint = Vector2.new(0.5, 0.5)
	panel.Position = UDim2.fromScale(0.5, 0.5)
	local title = Style.text(panel, Lang.t("inv_title"), 28, Style.C.txt)
	title.Size = UDim2.new(1, 0, 0, 34)
	title.LayoutOrder = 1
	local body = Instance.new("Frame")
	body.BackgroundTransparency = 1
	body.Size = UDim2.new(1, 0, 0, 0)
	body.AutomaticSize = Enum.AutomaticSize.Y
	body.LayoutOrder = 2
	body.Parent = panel
	left = column(body, 0)
	right = column(body, 0)
	right.AnchorPoint = Vector2.new(1, 0)
	right.Position = UDim2.fromScale(1, 0)
	local row = Instance.new("Frame")
	row.BackgroundTransparency = 1
	row.Size = UDim2.new(1, 0, 0, 44)
	row.LayoutOrder = 3
	row.Parent = panel
	local list = Instance.new("UIListLayout")
	list.FillDirection = Enum.FillDirection.Horizontal
	list.HorizontalAlignment = Enum.HorizontalAlignment.Center
	list.Padding = UDim.new(0, 12)
	list.Parent = row
	local b, holder = Style.button(row, Lang.t("inv_close"), "primary", UDim2.fromOffset(180, 44), 18)
	holder.LayoutOrder = 1
	closeBtn = b
	b.Activated:Connect(function()
		Inventory.toggle(false)
	end)
	local sb, sh = Style.button(row, Lang.t("st_open"), "base", UDim2.fromOffset(170, 44), 16)
	sh.LayoutOrder = 0
	sb.Activated:Connect(function()
		Inventory.toggle(false)
		actions.settings()
	end)
	-- bac à sable : la partie ne finit jamais, on repart au salon d'ici (la souris est libre)
	local lb
	lb, leaveHold = Style.button(row, Lang.t("inv_leave"), "danger", UDim2.fromOffset(200, 44), 16)
	leaveHold.LayoutOrder = 2
	lb.Activated:Connect(function()
		lb.Active = false
		lb.Text = "…"
		actions.leave()
	end)
	State.changed:Connect(function()
		if open then
			render()
		end
	end)
end

function Inventory.isOpen(): boolean
	return open
end

function Inventory.toggle(on: boolean?)
	local want = if on == nil then not open else on
	if want == open then
		return
	end
	open = want
	overlay.Visible = open
	Sfx.play("ui")
	if open then
		leaveHold.Visible = ReplicatedStorage:GetAttribute("Mode") == "sandbox"
		render()
		GuiService.SelectedObject = closeBtn -- manette : la sélection part du bouton Fermer
	elseif GuiService.SelectedObject and GuiService.SelectedObject:IsDescendantOf(overlay) then
		GuiService.SelectedObject = nil
	end
end

return Inventory

--!nonstrict
-- Écran Paramètres, comme celui du web (src/ui.js : renderSettings), en cinq onglets : commandes, touches du
-- clavier, boutons de la manette, image et son, viseur et boutons tactiles. Chaque ligne règle une valeur
-- de Settings (◀ ▶ pour les nombres et les listes, Oui/Non, ou une touche à réaffecter : on clique puis on
-- appuie sur la nouvelle touche ; si elle servait déjà, les deux actions échangent leurs touches).
-- Ouvert par le bouton ⚙ du salon, la touche [P] en partie ou le bouton de l'inventaire.
local GuiService = game:GetService("GuiService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local UserInputService = game:GetService("UserInputService")
local Lang = require(ReplicatedStorage.Shared.Lang)
local Settings = require(script.Parent.Parent.Settings)
local Style = require(script.Parent.Style)

local Logic = Settings.Logic
local SettingsScreen = {}
local TABS = { "controls", "keys", "pad", "video", "hud" }
local gui: ScreenGui
local overlay: Frame
local body: ScrollingFrame
local tabFaces: { [string]: TextButton } = {}
local closeBtn: TextButton
local tab = "controls"
local open = false
local order = 0
local waiting: { action: string, pad: boolean }? = nil
local capturedAt = 0 -- à la manette, le bouton A qui vient d'être capturé ne doit pas relancer l'attente

-- noms lisibles des touches et boutons
local KEY_LABELS = {
	One = "1",
	Two = "2",
	Three = "3",
	Four = "4",
	Five = "5",
	Six = "6",
	Seven = "7",
	Eight = "8",
	Nine = "9",
	Zero = "0",
	LeftShift = "Maj G",
	RightShift = "Maj D",
	LeftControl = "Ctrl G",
	RightControl = "Ctrl D",
	LeftAlt = "Alt G",
	Space = "Espace",
	Tab = "Tab",
	ButtonR2 = "R2",
	ButtonL2 = "L2",
	ButtonR1 = "R1",
	ButtonL1 = "L1",
	ButtonR3 = "R3",
	ButtonL3 = "L3",
	ButtonA = "A",
	ButtonB = "B",
	ButtonX = "X",
	ButtonY = "Y",
	ButtonSelect = "Select",
	DPadUp = "Croix ↑",
	DPadDown = "Croix ↓",
	DPadLeft = "Croix ←",
	DPadRight = "Croix →",
}

local function keyLabel(name: string): string
	return KEY_LABELS[name] or name
end

local function add(inst: GuiObject)
	order += 1
	inst.LayoutOrder = order
	inst.Parent = body
end

local function heading(text: string)
	local h = Style.text(body, text, 18, Style.C.gold)
	h.Size = UDim2.new(1, 0, 0, 26)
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
end

-- ligne : libellé à gauche, réglage à droite (rend le cadre du réglage)
local function row(label: string): Frame
	local r = Instance.new("Frame")
	r.BackgroundColor3 = Style.C.ink
	r.BackgroundTransparency = 0.45
	r.Size = UDim2.new(1, 0, 0, 44)
	Style.corner(r, 10)
	local l = Style.text(r, label, 15)
	l.Position = UDim2.fromOffset(12, 0)
	l.Size = UDim2.new(1, -250, 1, 0)
	l.TextXAlignment = Enum.TextXAlignment.Left
	l.TextTruncate = Enum.TextTruncate.AtEnd
	local ctl = Instance.new("Frame")
	ctl.BackgroundTransparency = 1
	ctl.AnchorPoint = Vector2.new(1, 0.5)
	ctl.Position = UDim2.new(1, -8, 0.5, 0)
	ctl.Size = UDim2.fromOffset(230, 36)
	ctl.Parent = r
	add(r)
	return ctl
end

local render

local function small(parent: Instance, text: string, variant: string, size: UDim2, pos: UDim2, onClick: () -> ()): TextButton
	local b, holder = Style.button(parent, text, variant, size, 15)
	holder.Position = pos
	b.Activated:Connect(onClick)
	return b
end

local function valueText(k: string, v: any): string
	if k == "fov" then
		return string.format("%d°", v)
	elseif k == "crossSize" or k == "buttonSize" then
		return string.format("×%.1f", v)
	elseif Logic.NUM[k] then
		return string.format("%d %%", math.floor(v * 100 + 0.5))
	elseif k == "crosshair" then
		return Lang.t("ch_" .. v)
	end
	return ""
end

-- ◀ valeur ▶ (nombres et listes)
local function stepper(k: string)
	local ctl = row(Lang.t("set_" .. k))
	local v = Settings.get(k)
	small(ctl, "◀", "base", UDim2.fromOffset(44, 36), UDim2.fromOffset(0, 0), function()
		Settings.set(k, Logic.step(k, Settings.get(k), -1))
		render()
	end)
	local shown = Style.text(ctl, valueText(k, v), 16)
	shown.Position = UDim2.fromOffset(48, 0)
	shown.Size = UDim2.new(1, -96, 1, 0)
	if k == "crossColor" then
		local sw = Instance.new("Frame")
		sw.AnchorPoint = Vector2.new(0.5, 0.5)
		sw.Position = UDim2.fromScale(0.5, 0.5)
		sw.Size = UDim2.fromOffset(60, 22)
		sw.BackgroundColor3 = Color3.fromHex(v)
		Style.corner(sw, 6)
		Style.stroke(sw, Style.C.ink, 2)
		sw.Parent = shown
	end
	small(ctl, "▶", "base", UDim2.fromOffset(44, 36), UDim2.new(1, -44, 0, 0), function()
		Settings.set(k, Logic.step(k, Settings.get(k), 1))
		render()
	end)
end

local function toggle(k: string)
	local ctl = row(Lang.t("set_" .. k))
	local on = Settings.get(k)
	small(ctl, Lang.t(if on then "st_on" else "st_off"), if on then "green" else "base", UDim2.fromOffset(120, 36), UDim2.new(1, -120, 0, 0), function()
		Settings.set(k, not Settings.get(k))
		render()
	end)
end

-- touche d'une action ; cliquer attend la nouvelle touche
local function bind(action: string, pad: boolean)
	local ctl = row(Lang.t("act_" .. action))
	local defaults = if pad then Logic.PAD else Logic.KEYS
	local eff = Logic.effective(defaults, Settings.get(if pad then "padBinds" else "binds"))
	local isWaiting = waiting and waiting.action == action and waiting.pad == pad
	local custom = eff[action] ~= defaults[action]
	small(ctl, if isWaiting then "…" else keyLabel(eff[action]), if isWaiting then "primary" elseif custom then "blue" else "base", UDim2.fromOffset(150, 36), UDim2.new(1, -150, 0, 0), function()
		if os.clock() - capturedAt < 1 then
			return
		end
		waiting = { action = action, pad = pad }
		Settings.capturing = true
		render()
	end)
end

render = function()
	for _, ch in body:GetChildren() do
		if ch:IsA("GuiObject") then
			ch:Destroy()
		end
	end
	order = 0
	for _, t in TABS do
		local f = tabFaces[t]
		f.TextColor3 = if t == tab then Style.C.gold else Style.C.txt
	end
	if tab == "controls" then
		stepper("fov")
		for _, k in { "adsHold", "crouchToggle", "sprintToggle", "autoSprint" } do
			toggle(k)
		end
		note(Lang.t("st_sens"))
		note(Lang.t("st_move"))
	elseif tab == "keys" or tab == "pad" then
		local pad = tab == "pad"
		if waiting then
			note(Lang.t(if pad then "st_press_pad" else "st_press"))
		end
		for _, g in (if pad then Logic.PAD_GROUPS else Logic.KEY_GROUPS) do
			heading(Lang.t(g[1]))
			for _, action in g[2] do
				bind(action, pad)
			end
		end
	elseif tab == "video" then
		for _, k in { "shadows", "effects", "showFps", "reduceMotion" } do
			toggle(k)
		end
		for _, k in { "master", "sfx", "music" } do
			stepper(k)
		end
	else
		for _, k in { "crosshair", "crossColor", "crossSize", "touchOpacity", "buttonSize" } do
			stepper(k)
		end
	end
end

-- touche reçue pendant l'attente : clavier pour l'onglet Clavier, manette pour l'onglet Manette
local function onInput(input: InputObject)
	local w = waiting
	if not w then
		return
	end
	local name = input.KeyCode.Name
	local isPad = string.sub(input.UserInputType.Name, 1, 7) == "Gamepad"
	local done = false
	if w.pad and isPad and (string.sub(name, 1, 6) == "Button" or string.sub(name, 1, 4) == "DPad") then
		Settings.set("padBinds", Logic.rebind(Logic.PAD, Settings.get("padBinds"), w.action, name))
		done = true
	elseif not w.pad and input.UserInputType == Enum.UserInputType.Keyboard then
		if input.KeyCode ~= Enum.KeyCode.Backspace and input.KeyCode ~= Enum.KeyCode.Escape then
			Settings.set("binds", Logic.rebind(Logic.KEYS, Settings.get("binds"), w.action, name))
		end
		done = true
	end
	if done then
		waiting = nil
		capturedAt = os.clock()
		task.delay(0.1, function() -- la touche relâchée ne doit pas déclencher l'action dans le jeu
			Settings.capturing = waiting ~= nil
		end)
		render()
	end
end

function SettingsScreen.build()
	gui = Instance.new("ScreenGui")
	gui.Name = "Settings"
	gui.ResetOnSpawn = false
	gui.DisplayOrder = 60
	gui.IgnoreGuiInset = true
	gui.Parent = Players.LocalPlayer:WaitForChild("PlayerGui")
	Style.autoScale(gui)
	overlay = Instance.new("Frame")
	overlay.Size = UDim2.fromScale(1, 1)
	overlay.BackgroundColor3 = Color3.new(0, 0, 0)
	overlay.BackgroundTransparency = 0.45
	overlay.Visible = false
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
	local title = Style.text(panel, Lang.t("st_title"), 28)
	title.Size = UDim2.new(1, 0, 0, 34)
	title.LayoutOrder = 1
	local tabs = Instance.new("Frame")
	tabs.BackgroundTransparency = 1
	tabs.Size = UDim2.new(1, 0, 0, 40)
	tabs.LayoutOrder = 2
	tabs.Parent = panel
	for i, t in TABS do
		local b, holder = Style.button(tabs, Lang.t("st_tab_" .. t), "base", UDim2.new(1 / #TABS, -6, 1, 0), 14)
		holder.Position = UDim2.new((i - 1) / #TABS, 3, 0, 0)
		b.TextWrapped = true
		tabFaces[t] = b
		b.Activated:Connect(function()
			tab = t
			waiting = nil
			Settings.capturing = false
			render()
		end)
	end
	body = Instance.new("ScrollingFrame")
	body.BackgroundTransparency = 1
	body.BorderSizePixel = 0
	body.Size = UDim2.new(1, 0, 0, 420)
	body.CanvasSize = UDim2.new()
	body.AutomaticCanvasSize = Enum.AutomaticSize.Y
	body.ScrollBarThickness = 6
	body.LayoutOrder = 3
	body.Parent = panel
	local list = Instance.new("UIListLayout")
	list.Padding = UDim.new(0, 6)
	list.SortOrder = Enum.SortOrder.LayoutOrder
	list.Parent = body
	local pad = Instance.new("UIPadding")
	pad.PaddingRight = UDim.new(0, 10)
	pad.Parent = body
	local bottom = Instance.new("Frame")
	bottom.BackgroundTransparency = 1
	bottom.Size = UDim2.new(1, 0, 0, 44)
	bottom.LayoutOrder = 4
	bottom.Parent = panel
	local reset, rh = Style.button(bottom, Lang.t("st_defaults"), "danger", UDim2.fromOffset(170, 44), 16)
	rh.Position = UDim2.fromScale(0, 0)
	reset.Activated:Connect(function()
		waiting = nil
		Settings.reset()
		render()
	end)
	local close, ch = Style.button(bottom, Lang.t("st_close"), "primary", UDim2.fromOffset(180, 44), 18)
	ch.AnchorPoint = Vector2.new(1, 0)
	ch.Position = UDim2.fromScale(1, 0)
	closeBtn = close
	close.Activated:Connect(function()
		SettingsScreen.toggle(false)
	end)
	UserInputService.InputBegan:Connect(onInput)
	Settings.changed:Connect(function(k)
		if open and k == "*" then
			render()
		end
	end)
end

-- bouton ⚙ en haut à gauche (salon)
function SettingsScreen.gear()
	local g = Instance.new("ScreenGui")
	g.Name = "SettingsGear"
	g.ResetOnSpawn = false
	g.Parent = gui.Parent
	Style.autoScale(g)
	local b, holder = Style.button(g, Lang.t("st_open"), "base", UDim2.fromOffset(170, 44), 16)
	holder.Position = UDim2.fromOffset(16, 16)
	b.Activated:Connect(function()
		SettingsScreen.toggle()
	end)
end

function SettingsScreen.isOpen(): boolean
	return open
end

function SettingsScreen.toggle(on: boolean?)
	local want = if on == nil then not open else on
	if want == open then
		return
	end
	open = want
	overlay.Visible = open
	waiting = nil
	Settings.capturing = false
	if open then
		render()
		GuiService.SelectedObject = closeBtn
	elseif GuiService.SelectedObject and GuiService.SelectedObject:IsDescendantOf(overlay) then
		GuiService.SelectedObject = nil
	end
end

return SettingsScreen

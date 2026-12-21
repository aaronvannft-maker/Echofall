--!nonstrict
-- Armes et objets : les deux emplacements d'arme + poings (bas droite) avec munitions et rechargement,
-- la rangée d'objets (soins, boucliers, grenades) au centre avec leurs touches, la barre du soin en cours.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local UserInputService = game:GetService("UserInputService")
local Config = require(ReplicatedStorage.Shared.Data.Config)
local Rarity = require(ReplicatedStorage.Shared.Logic.Rarity)
local Lang = require(ReplicatedStorage.Shared.Lang)
local Style = require(script.Parent.Parent.Parent.Ui.Style)
local State = require(script.Parent.Parent.State)
local Net = require(script.Parent.Parent.Net)

local Loadout = {}
local ITEMS = { { "pansement", "4" }, { "kit", "5" }, { "cellule", "6" }, { "batterie", "7" }, { "onde", "G" }, { "brume", "T" } }
local slots = {}
local items = {}
local ammoText, reserveText, progress, progressFill, progressText

local function box(parent: Instance, size: UDim2, pos: UDim2): Frame
	local f = Instance.new("Frame")
	f.Size = size
	f.Position = pos
	f.BackgroundColor3 = Style.C.p3
	f.BackgroundTransparency = 0.2
	Style.corner(f, 8)
	Style.stroke(f, Style.C.ink, 2)
	f.Parent = parent
	return f
end

function Loadout.build(gui: ScreenGui)
	local touch = UserInputService.TouchEnabled and not UserInputService.KeyboardEnabled
	local host = Instance.new("Frame")
	host.BackgroundTransparency = 1
	host.AnchorPoint = Vector2.new(1, 1)
	host.Position = if touch then UDim2.new(1, -24, 0, 150) else UDim2.new(1, -24, 1, -22)
	host.Size = UDim2.fromOffset(330, 120)
	host.Parent = gui
	for i = 1, 3 do
		local f = box(host, UDim2.fromOffset(104, 62), UDim2.fromOffset((i - 1) * 112, 58))
		local name = Style.text(f, "", 15)
		name.Position = UDim2.fromOffset(0, 6)
		name.TextWrapped = true
		local mag = Style.text(f, "", 14, Style.C.muted)
		mag.Position = UDim2.fromOffset(0, 36)
		local key = Style.text(f, tostring(i), 13, Style.C.muted)
		key.Size = UDim2.fromOffset(16, 16)
		key.Position = UDim2.fromOffset(4, 2)
		local band = Instance.new("Frame")
		band.Size = UDim2.new(1, -8, 0, 4)
		band.Position = UDim2.new(0, 4, 1, -8)
		band.BorderSizePixel = 0
		band.Parent = f
		local hitbox = Instance.new("TextButton")
		hitbox.BackgroundTransparency = 1
		hitbox.Text = ""
		hitbox.Size = UDim2.fromScale(1, 1)
		hitbox.Parent = f
		hitbox.Activated:Connect(function()
			Net.act("switch", i)
		end)
		slots[i] = { frame = f, name = name, mag = mag, band = band }
	end
	ammoText = Style.text(host, "", 38)
	ammoText.Size = UDim2.fromOffset(200, 44)
	ammoText.Position = UDim2.fromOffset(130, 4)
	ammoText.TextXAlignment = Enum.TextXAlignment.Right
	reserveText = Style.text(host, "", 18, Style.C.muted)
	reserveText.Size = UDim2.fromOffset(120, 24)
	reserveText.Position = UDim2.fromOffset(0, 18)
	reserveText.TextXAlignment = Enum.TextXAlignment.Right

	local row = Instance.new("Frame")
	row.BackgroundTransparency = 1
	row.AnchorPoint = Vector2.new(0.5, 1)
	row.Position = UDim2.new(0.5, 0, 1, -18)
	row.Size = UDim2.fromOffset(#ITEMS * 62, 58)
	row.Parent = gui
	for i, it in ITEMS do
		local def = Config.ITEMS[it[1]]
		local f = box(row, UDim2.fromOffset(56, 56), UDim2.fromOffset((i - 1) * 62, 0))
		local icon = Style.text(f, def and def.icon or "?", 24, Color3.fromHex(def and def.color or "#ffffff"))
		icon.Position = UDim2.fromOffset(0, 6)
		local n = Style.text(f, "0", 14)
		n.Position = UDim2.fromOffset(0, 32)
		local key = Style.text(f, it[2], 12, Style.C.muted)
		key.Size = UDim2.fromOffset(14, 14)
		key.Position = UDim2.fromOffset(3, 1)
		key.Visible = not touch
		local hitbox = Instance.new("TextButton")
		hitbox.BackgroundTransparency = 1
		hitbox.Text = ""
		hitbox.Size = UDim2.fromScale(1, 1)
		hitbox.Parent = f
		hitbox.Activated:Connect(function()
			if def and def.kind == "throw" then
				Net.act("throw", it[1], workspace.CurrentCamera.CFrame.LookVector)
			else
				Net.act("use", it[1])
			end
		end)
		items[it[1]] = { frame = f, n = n }
	end

	progress = box(gui, UDim2.fromOffset(240, 26), UDim2.new(0.5, -120, 0.62, 0))
	progress.Visible = false
	progressFill = Instance.new("Frame")
	progressFill.BackgroundColor3 = Style.C.gold
	progressFill.BorderSizePixel = 0
	progressFill.Size = UDim2.fromScale(0, 1)
	Style.corner(progressFill, 8)
	progressFill.Parent = progress
	progressText = Style.text(progress, "", 16)
	progressText.Size = UDim2.fromScale(1, 1)
	progressText.ZIndex = 3
end

local useStart = 0
function Loadout.update()
	local inv = State.inv :: any
	for i = 1, 3 do
		local s = slots[i]
		local w = if i <= 2 then inv.slots[i] else nil
		local active = inv.active == i
		s.frame.BackgroundColor3 = if active then Style.C.p1 else Style.C.p3
		if i == 3 then
			s.name.Text = Lang.weapon("fists")
			s.mag.Text = ""
			s.band.BackgroundColor3 = Style.C.muted
		elseif w then
			s.name.Text = Lang.weapon(w.key)
			s.mag.Text = tostring(w.mag) .. " / " .. tostring(Config.WEAPONS[w.key].mag)
			s.band.BackgroundColor3 = Rarity.color(w.rar)
		else
			s.name.Text = "—"
			s.mag.Text = ""
			s.band.BackgroundColor3 = Style.C.ink
		end
	end
	local w = inv.slots[inv.active]
	local W = w and Config.WEAPONS[w.key]
	ammoText.Visible = W ~= nil and not W.melee
	reserveText.Visible = ammoText.Visible
	if W then
		ammoText.Text = tostring(w.mag)
		ammoText.TextColor3 = if w.mag == 0 then Style.C.danger else Style.C.txt
		reserveText.Text = "/ " .. tostring(inv.ammo[W.ammo] or 0)
	end
	for key, it in items do
		local n = inv.items[key] or 0
		it.n.Text = tostring(n)
		it.frame.BackgroundTransparency = if n > 0 then 0.2 else 0.6
	end
	-- barre de rechargement ou de soin
	local now = os.clock()
	local reloadLeft = (inv.reloadEnd or 0) - now
	local useLeft = (inv.useEnd or 0) - now
	if reloadLeft > 0 and W then
		progress.Visible = true
		progressText.Text = Lang.t("reloading")
		progressFill.Size = UDim2.fromScale(1 - reloadLeft / W.reload, 1)
	elseif useLeft > 0 and inv.useKey then
		if useStart == 0 then
			useStart = useLeft
		end
		progress.Visible = true
		progressText.Text = Lang.t("using", Lang.t("i_" .. inv.useKey))
		progressFill.Size = UDim2.fromScale(1 - useLeft / math.max(useStart, 0.1), 1)
	else
		useStart = 0
		progress.Visible = false
	end
end

return Loadout

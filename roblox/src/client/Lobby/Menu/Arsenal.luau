--!nonstrict
-- Écran Arsenal (#scr-arsenal du web, buildArsenal de src/ui.js) : les quatre raretés (multiplicateur de
-- dégâts, plaque d'armure), la note sur la fusion, une carte par arme (classe, description, barres
-- Dégâts / Cadence / Portée / DPS, munitions et chargeur) et une carte par objet. Cadre commun : Sheet.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Data.Config) :: any
local Lang = require(ReplicatedStorage.Shared.Lang)
local Blocky = require(script.Parent.Parent.Parent.Ui.Blocky)
local Sheet = require(script.Parent.Sheet)

local C = Blocky.C
local Arsenal = {}

local CARD_TXT = Color3.fromHex("#e3d9f6")
local BAR_BG = Color3.fromHex("#0e0624")
local BAR_EDGE = Color3.fromHex("#0d0524")

-- texte traduit s'il existe, sinon le texte du web
local function tr(key: string, web: string): string
	return if Lang.has(key) then Lang.t(key) else web
end


-- barre de stat (.bar : 6 px bord compris, soit 2 px de remplissage cyan à deux tons dans un bord sombre)
local function bar(parent: Instance, v: number, max: number)
	local b = Instance.new("Frame")
	b.Name = "Barre"
	b.BorderSizePixel = 0
	b.BackgroundColor3 = BAR_BG
	b.BackgroundTransparency = 0.3
	b.ClipsDescendants = true
	Blocky.corner(b, 2)
	Blocky.border(b, 2, BAR_EDGE, 0.2)
	local fill = Instance.new("Frame")
	fill.Name = "Plein"
	fill.BorderSizePixel = 0
	fill.BackgroundColor3 = Color3.new(1, 1, 1)
	fill.Size = UDim2.fromScale(math.clamp(v / max, 0.03, 1), 1)
	Blocky.vgrad(fill, { { 0, Color3.fromHex("#9ff8ff") }, { 0.45, Color3.fromHex("#9ff8ff") }, { 0.451, Color3.fromHex("#22c3e6") }, { 1, Color3.fromHex("#22c3e6") } })
	fill.Parent = b
	b.Parent = parent
	return b
end

local function weaponCard(parent: Instance, k: string, cw: number, order: number): Frame
	local W = Config.WEAPONS[k]
	local f = Sheet.box(cw, order, 12, 12)
	Blocky.list(f, 6)
	-- tête : nom à gauche, classe à droite
	local head = Blocky.box(f, UDim2.new(1, 0, 0, 23), 1, "Tete")
	Blocky.text(head, { text = Lang.weapon(k), px = 19, kind = "display", shadow = 2, xa = Enum.TextXAlignment.Left, size = UDim2.fromScale(1, 1) })
	Blocky.text(head, { text = Lang.t("wc_" .. k), px = 13, xa = Enum.TextXAlignment.Right, size = UDim2.fromScale(1, 1), name = "Classe" })
	Blocky.text(f, { text = tr("ars_d_" .. k, W.desc), px = 13, color = CARD_TXT, wrap = true, xa = Enum.TextXAlignment.Left, ya = Enum.TextYAlignment.Top, size = UDim2.new(1, 0, 0, 0), auto = Enum.AutomaticSize.Y, order = 2 })
	-- stats : libellé, barre
	local stats = Blocky.box(f, UDim2.new(1, 0, 0, 0), 3, "Stats")
	stats.AutomaticSize = Enum.AutomaticSize.Y
	Blocky.list(stats, 4)
	local dmg = W.dmg * (W.pellets or 1)
	local rows = {
		{ "ars_dmg", dmg, 100 },
		{ "ars_rate", W.rpm, 900 },
		{ "ars_range", W.range, 420 },
		{ "ars_dps", dmg * W.rpm / 60, 200 },
	}
	for i, r in rows do
		local row = Blocky.box(stats, UDim2.new(1, 0, 0, 15), i, "Stat")
		Blocky.text(row, { text = Lang.t(r[1]), px = 12, color = C.muted, xa = Enum.TextXAlignment.Left, size = UDim2.new(0, 52, 1, 0) })
		local b = bar(row, r[2], r[3])
		b.AnchorPoint = Vector2.new(0, 0.5)
		b.Position = UDim2.new(0, 60, 0.5, 0)
		b.Size = UDim2.new(1, -62, 0, 2)
	end
	local ammo = Config.AMMO[W.ammo]
	local foot = Lang.t("ars_ammo", tr("ars_a_" .. W.ammo, ammo.name), W.mag)
	if W.special then
		foot ..= ' · <font color="#ffb547" family="rbxasset://fonts/families/FredokaOne.json">' .. Lang.t("ars_relic") .. "</font>"
	end
	local spacer = Blocky.box(f, UDim2.new(1, 0, 0, 0), 4, "Marge")
	Blocky.text(f, { text = foot, rich = true, px = 12, color = C.muted, wrap = true, xa = Enum.TextXAlignment.Left, size = UDim2.new(1, 0, 0, 0), auto = Enum.AutomaticSize.Y, order = 5 })
	-- le pied reste en bas quand la rangée étire la carte
	local flex = Instance.new("UIFlexItem")
	flex.FlexMode = Enum.UIFlexMode.Fill
	flex.Parent = spacer
	f.Parent = parent
	return f
end

local function itemCard(parent: Instance, k: string, cw: number, order: number): Frame
	local it = Config.ITEMS[k]
	local f = Sheet.box(cw, order, 10, 10)
	Blocky.list(f, 4)
	Blocky.text(f, { text = it.icon .. " " .. Lang.t("i_" .. k), px = 16, color = Color3.fromHex(it.color), xa = Enum.TextXAlignment.Left, size = UDim2.new(1, 0, 0, 20), order = 1 })
	Blocky.text(f, { text = tr("ars_i_" .. k, it.desc), px = 13, color = C.muted, wrap = true, xa = Enum.TextXAlignment.Left, size = UDim2.new(1, 0, 0, 0), auto = Enum.AutomaticSize.Y, order = 2 })
	f.Parent = parent
	return f
end

-- pastille de rareté (.rar) : lettre colorée, nom, multiplicateur, plaque
local function rarChip(parent: Instance, i: number)
	local r = Config.RARITY[i]
	local f = Sheet.box(0, i, 6, 10)
	f.AutomaticSize = Enum.AutomaticSize.XY
	local text = string.format('<font color="%s" family="rbxasset://fonts/families/FredokaOne.json">%s</font> %s', r.color, r.key, Lang.t("ars_rar_chip", Lang.rarity(i - 1), string.format("%.2f", r.mult), Config.ARMOR_MAX[i]))
	Blocky.text(f, { text = text, rich = true, px = 13, size = UDim2.fromOffset(0, 16), auto = Enum.AutomaticSize.X })
	f.Parent = parent
end

function Arsenal.build(ctx: any, root: Frame): any
	local S = Sheet.build(ctx, root, {
		name = "Arsenal",
		title = Lang.t("ars_title"),
		collapse = true,
		buttons = { { text = Lang.t("lb_back"), onClick = function()
			ctx.back()
		end } },
	})

	S.h3(Lang.t("ars_rar"))
	local chips = Instance.new("Frame")
	chips.Name = "Raretes"
	chips.BackgroundTransparency = 1
	chips.Size = UDim2.new(1, 0, 0, 0)
	chips.AutomaticSize = Enum.AutomaticSize.Y
	Blocky.list(chips, 8, true).Wraps = true
	for i = 1, #Config.RARITY do
		rarChip(chips, i)
	end
	S.add(chips, 0, 0)
	S.p(Lang.t("ars_fuse"), true)
	S.h3(Lang.t("ars_weapons"))
	S.grid(280, 10, #Config.WEAPON_KEYS, function(parent, cw, i)
		return weaponCard(parent, Config.WEAPON_KEYS[i], cw, i)
	end)
	S.h3(Lang.t("ars_items"))
	S.grid(200, 8, #Config.ITEM_KEYS, function(parent, cw, i)
		return itemCard(parent, Config.ITEM_KEYS[i], cw, i)
	end)

	return {
		frame = S.frame,
		refresh = function() end,
		shown = function()
			S.scroll.CanvasPosition = Vector2.zero
		end,
	}
end

return Arsenal

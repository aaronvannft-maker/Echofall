--!nonstrict
-- Contenu de la boutique, calculé depuis le profil avec les règles du web (src/ui.js renderShop) : pour
-- chaque onglet (skins, armes, couteaux, caisses, et l'onglet Robux propre à Roblox) la liste des objets,
-- leur bande de prix, le panneau de droite et l'action de son bouton.
-- Entrée : { id, name, color, thumb?, case?, price = { kind, text }, rar = { label, color }, desc, tags,
--   excl?, button = { text, enabled, act = { kind, … } }, robux? }
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Cases = require(ReplicatedStorage.Shared.Logic.Cases)
local Cosmetics = require(ReplicatedStorage.Shared.Data.Cosmetics)
local SkinsData = require(ReplicatedStorage.Shared.Data.Skins)
local SkinTags = require(ReplicatedStorage.Shared.Data.SkinTags)
local Products = require(ReplicatedStorage.Shared.Data.Products)
local Config = require(ReplicatedStorage.Shared.Data.Config)
local Lang = require(ReplicatedStorage.Shared.Lang)
local Catalog = require(script.Parent.Catalog)

local ShopCatalog = {}

-- bande de prix d'une carte
local function coins(v: number): string
	return Lang.t("coins", tostring(v))
end
local function priceBand(v: number?, own: boolean): any
	if own then
		return { kind = "own", text = Lang.t("sh_owned") }
	elseif v and v > 0 then
		return { kind = "coins", text = coins(v) }
	end
	return { kind = "free", text = Lang.t("sh_free") }
end

-- bouton du panneau : posséder puis équiper, ou acheter
local function equipButton(eq: boolean, act: any): any
	return { text = if eq then Lang.t("lk_equipped") else Lang.t("lk_equip"), enabled = not eq, act = act }
end

-- produit Robux d'achat direct d'un skin de boutique (selon sa rareté)
local function skinRobux(sk): number?
	for _, pr in Products.products do
		if pr.skin == sk.rar then
			return pr.price
		end
	end
	return nil
end

local SKIN_ORDER = { "rare", "epique", "legendaire", "mythique" }
local function skins(prof): { any }
	local list = {}
	for _, k in SkinsData.SKINS do
		if k.shop then
			table.insert(list, k)
		end
	end
	table.sort(list, function(a, b)
		-- les skins gratuits d'abord (prix nul ou absent)
		local pa, pb = if (prof:skinPrice(a) or 0) > 0 then 1 else 0, if (prof:skinPrice(b) or 0) > 0 then 1 else 0
		if pa ~= pb then
			return pa < pb
		end
		local ra, rb = table.find(SKIN_ORDER, a.rar) or 0, table.find(SKIN_ORDER, b.rar) or 0
		if ra ~= rb then
			return ra < rb
		end
		return a.id < b.id
	end)
	local out = {}
	for _, k in list do
		local pr, own = prof:skinPrice(k), prof:ownsSkin(k.id)
		local eq = prof.p.equip.skin == k.id
		local R = Catalog.skinRar(k.rar)
		local button
		if own then
			button = equipButton(eq, { kind = "equip", what = "skin", id = k.id })
		else
			button = { text = if pr and pr > 0 then Lang.t("sh_buy", tostring(pr)) else Lang.t("sh_get_free"), enabled = true, act = { kind = "buy", what = "skin", id = k.id } }
		end
		local robux = if own then nil else skinRobux(k)
		table.insert(out, {
			id = k.id, name = k.name, color = R.color, thumb = { kind = "skin", id = k.id },
			price = priceBand(pr, own), rar = { label = Lang.t("sh_skin", R.label), color = R.color },
			desc = k.desc or "", tags = SkinTags.SKIN_TAGS[k.id] or {}, button = button,
			robux = if robux then { text = Lang.t("sh_robux_skin", robux), item = { skin = k.id } } else nil,
		})
	end
	return out
end

local function weaponSkins(prof): { any }
	local list = {}
	for _, w in Cosmetics.WSKINS do
		if (w.price or 0) > 0 then
			table.insert(list, w)
		end
	end
	table.sort(list, function(a, b)
		local na, nb = Cosmetics.COS_RAR[a.rar].n, Cosmetics.COS_RAR[b.rar].n
		if na ~= nb then
			return na < nb
		end
		if a.w ~= b.w then
			return a.w < b.w
		end
		return a.id < b.id
	end)
	local out = {}
	for _, w in list do
		local own = prof:ownsWs(w.id)
		local eq = (prof.p.equip.ws[w.w] or 0) == w.id
		local R = Catalog.cosRar(w.rar)
		local W = Config.WEAPONS[w.w]
		table.insert(out, {
			id = w.id, name = Catalog.wsName(w), color = R.color, thumb = { kind = "ws", id = w.id, w = w.w },
			price = priceBand(w.price, own), rar = { label = Lang.t("sh_ws", R.label), color = R.color },
			desc = Lang.t("sh_ws_desc", if W then W.cls else "", Cosmetics.FINISHES[w.f].name), tags = Catalog.finTags(w.f),
			button = if own then equipButton(eq, { kind = "equip", what = "ws", id = w.id, w = w.w })
				else { text = Lang.t("sh_buy", tostring(w.price)), enabled = true, act = { kind = "buy", what = "ws", id = w.id } },
		})
	end
	return out
end

local function knives(prof): { any }
	local list = {}
	for _, k in Cosmetics.KNIVES do
		if (k.lvl or 0) == 0 then -- (en JS, 0 compte comme absent)
			table.insert(list, k)
		end
	end
	table.sort(list, function(a, b)
		local sa, sb = if (a.price or 0) > 0 then 0 else 1, if (b.price or 0) > 0 then 0 else 1
		if sa ~= sb then
			return sa < sb
		end
		if (a.price or 0) ~= (b.price or 0) then
			return (a.price or 0) < (b.price or 0)
		end
		local ta, tb = table.find(Cosmetics.KNIFE_KEYS, a.type) or 0, table.find(Cosmetics.KNIFE_KEYS, b.type) or 0
		if ta ~= tb then
			return ta < tb
		end
		return a.id < b.id
	end)
	local mine = prof:knife()
	local out = {}
	for _, k in list do
		local own = prof:knifeUnlocked(k)
		local eq = mine ~= nil and mine.id == k.id
		local G = Catalog.cosRar(if k.grade and Cosmetics.COS_RAR[k.grade] then k.grade else "couteau")
		local T = Cosmetics.KNIFE_TYPES[k.type]
		local forSale = (k.price or 0) > 0
		local tags = Catalog.finTags(k.f)
		table.insert(tags, Lang.t("tag_draw"))
		if not forSale then
			table.insert(tags, Lang.t("sh_excl"))
		end
		local button
		if own then
			button = equipButton(eq, { kind = "equip", what = "knife", id = k.id })
		elseif forSale then
			button = { text = Lang.t("sh_buy", tostring(k.price)), enabled = true, act = { kind = "buy", what = "knife", id = k.id } }
		else
			button = { text = Lang.t("sh_cases_only"), enabled = false }
		end
		table.insert(out, {
			id = k.id, name = Cases.knifeName(k), color = G.color, thumb = { kind = "knife", id = k.id },
			price = if own then priceBand(0, true) elseif forSale then priceBand(k.price, false) else { kind = "excl", text = Lang.t("sh_case_only") },
			excl = not own and not forSale,
			rar = { label = Lang.t("sh_knife", G.label), color = G.color },
			desc = T.name .. " — " .. T.desc, tags = tags, button = button,
		})
	end
	return out
end

-- caisses regroupées par type, avec leur nombre (ordre de CASES dans src/cosmetics.js)
local CASE_ORDER = { "armes", "perso", "couteaux", "mixte" }
local function cases(prof): { any }
	local n = prof:caseCounts()
	local out = {}
	for _, kind in CASE_ORDER do
		local c = n[kind]
		if c and c > 0 then
			local C = Cosmetics.CASES[kind]
			local last = nil
			for i = #prof.p.cases, 1, -1 do
				if prof.p.cases[i].kind == kind then
					last = prof.p.cases[i]
					break
				end
			end
			local color = Color3.fromHex(C.color)
			table.insert(out, {
				id = kind, name = C.name, color = color, case = kind, sub = Lang.t("sh_case_n", c),
				rar = { label = Lang.t("sh_case_stock", c), color = color },
				desc = C.desc .. (if last and last.label then Lang.t("sh_case_last", last.label) else ""), tags = {},
				odds = Cases.odds(kind),
				button = { text = if c > 1 then Lang.t("sh_open_n", c) else Lang.t("sh_open"), enabled = true, act = { kind = "open", case = kind } },
			})
		end
	end
	return out
end

-- Roblox : Pass VIP, packs d'Éclats, caisses, passe de combat
local ROBUX = { "coins500", "coins1400", "coins3400", "coins8000", "caseArmes", "caseHeros", "caseLegend", "caseCouteaux", "pass1" }
local function robux(prof): { any }
	local function entry(key: string, pr: any, isPass: boolean): any
		local color, kind, desc, owned
		if isPass then
			color, kind, desc, owned = Color3.fromHex("#ffcf3d"), "sh_kind_vip", Lang.t("vip_desc"), prof.p.vip == true
		elseif pr.case then
			color, kind, desc = Color3.fromHex(Cosmetics.CASES[pr.case].color), "sh_kind_case", Cosmetics.CASES[pr.case].desc
		elseif pr.pass then
			local bp = prof.p.bp and prof.p.bp[tostring(pr.pass)]
			color, kind, desc, owned = Color3.fromHex("#ff5ea8"), "sh_kind_pass", Lang.t("pass_desc"), bp ~= nil and bp.paid == true
		else
			color, kind, desc = Color3.fromHex("#5ec8ff"), "sh_kind_pack", Lang.t("coins_desc", pr.coins)
		end
		return {
			id = key, name = pr.name, color = color, robuxIcon = kind, case = pr.case,
			price = if owned then priceBand(0, true) else { kind = "robux", text = Lang.t("robux", pr.price) },
			rar = { label = Lang.t("sh_robux_kind", Lang.t(kind)), color = color }, desc = desc, tags = {},
			button = if owned then { text = Lang.t("sh_owned"), enabled = false }
				else { text = Lang.t("sh_robux_buy", pr.price), enabled = true, act = { kind = "robux", item = { product = pr.id, pass = isPass } } },
		}
	end
	local out = { entry("vip", Products.passes.vip, true) }
	for _, key in ROBUX do
		table.insert(out, entry(key, Products.products[key], false))
	end
	return out
end

local LISTS = { skins = skins, ws = weaponSkins, knives = knives, cases = cases, robux = robux }
function ShopCatalog.items(prof, tab: string): { any }
	return (LISTS[tab] or skins)(prof)
end

return ShopCatalog

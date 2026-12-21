--!nonstrict
-- Contenu de chaque onglet du casier, calculé depuis le profil avec la logique partagée du web :
-- pour chaque objet, son nom, sa couleur de rareté et ce qu'on peut en faire (équiper, acheter, verrouillé).
-- Entrée : { item = { kind, id, rar, grade }, name, color, state = "equipped"|"equip"|"buy"|"locked",
--            price?, hint?, weapon? } ; onglet caisses : { case = kind, name, color, count, desc }.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Cases = require(ReplicatedStorage.Shared.Logic.Cases)
local Cosmetics = require(ReplicatedStorage.Shared.Data.Cosmetics)
local SkinsData = require(ReplicatedStorage.Shared.Data.Skins)
local Lang = require(ReplicatedStorage.Shared.Lang)
local Products = require(ReplicatedStorage.Shared.Data.Products)

local Catalog = {}

local function sep(n: number): string
	local s = tostring(math.floor(n))
	return (s:reverse():gsub("(%d%d%d)", "%1 "):reverse():gsub("^ ", ""))
end
local Style_GOLD = Color3.fromHex("#ffcf3d")

local function colorOf(rar: string): Color3
	local R = Cosmetics.COS_RAR[rar] or SkinsData.RARITIES[rar] or Cosmetics.COS_RAR.commun
	return Color3.fromHex(R.color)
end

-- nom affiché d'un objet (vrai nom de l'arme dans la langue du joueur)
function Catalog.nameOf(item): string
	if item.kind == "ws" then
		local ws = Cases.wskinById(item.id)
		return if ws then Lang.weapon(ws.w) .. " | " .. Cosmetics.FINISHES[ws.f].name else "?"
	end
	return Cases.itemName(item)
end

function Catalog.cases(prof): { any }
	local out = {}
	for kind, n in prof:caseCounts() do
		local C = Cosmetics.CASES[kind]
		if C and n > 0 then
			table.insert(out, { case = kind, name = C.name, color = Color3.fromHex(C.color), count = n, desc = C.desc })
		end
	end
	table.sort(out, function(a, b)
		return a.name < b.name
	end)
	return out
end

function Catalog.heroes(prof): { any }
	local out = {}
	local eq = prof.p.equip.skin
	for _, sk in SkinsData.SKINS do
		local e = { item = { kind = "skin", id = sk.id, rar = sk.rar }, name = sk.name, color = colorOf(sk.rar), desc = sk.desc }
		if eq == sk.id then
			e.state = "equipped"
		elseif prof:skinUnlocked(sk) then
			e.state = "equip"
		elseif sk.shop and prof:skinPrice(sk) and prof:skinPrice(sk) > 0 then
			e.state, e.price = "buy", prof:skinPrice(sk)
		else
			e.state, e.hint = "locked", prof:unlockText(sk)
		end
		table.insert(out, e)
	end
	return out
end

function Catalog.weapons(prof): { any }
	local out = {}
	for _, ws in Cosmetics.WSKINS do
		local item = { kind = "ws", id = ws.id, rar = ws.rar }
		local e = { item = item, name = Catalog.nameOf(item), color = colorOf(ws.rar), weapon = ws.w }
		if prof.p.equip.ws[ws.w] == ws.id and prof:ownsWs(ws.id) then
			e.state = "equipped"
		elseif prof:ownsWs(ws.id) then
			e.state = "equip"
		elseif (ws.price or 0) > 0 then
			e.state, e.price = "buy", ws.price
		else
			e.state, e.hint = "locked", Lang.t("case_only")
		end
		table.insert(out, e)
	end
	table.sort(out, function(a, b)
		if a.weapon ~= b.weapon then
			return a.weapon < b.weapon
		end
		return (Cosmetics.COS_RAR[a.item.rar] or { n = 0 }).n < (Cosmetics.COS_RAR[b.item.rar] or { n = 0 }).n
	end)
	return out
end

function Catalog.knives(prof): { any }
	local out = {}
	for _, k in Cosmetics.KNIVES do
		local grade = if k.grade == "ultra" then "ultra" else "couteau"
		local e = { item = { kind = "knife", id = k.id, rar = "couteau", grade = k.grade }, name = Cases.knifeName(k), color = colorOf(grade), desc = Cosmetics.KNIFE_TYPES[k.type].desc }
		if prof.p.equip.knife == k.id and prof:knifeUnlocked(k) then
			e.state = "equipped"
		elseif prof:knifeUnlocked(k) then
			e.state = "equip"
		elseif (k.price or 0) > 0 then
			e.state, e.price = "buy", k.price
		else
			e.state, e.hint = "locked", if k.legend then Lang.t("legend_hint", sep(k.odds)) elseif (k.lvl or 0) > 0 then Lang.t("unlock_lvl", k.lvl) else Lang.t("case_only")
		end
		table.insert(out, e)
	end
	return out
end

-- boutique Robux : Pass VIP, passe de combat, packs d'Éclats, caisses (les skins s'achètent depuis l'onglet Héros)
local SHOP = { "pass1", "coins500", "coins1400", "coins3400", "coins8000", "caseArmes", "caseHeros", "caseLegend", "caseCouteaux" }
function Catalog.shop(prof): { any }
	local vip = Products.passes.vip
	local out = { { product = vip.id, pass = true, name = vip.name, color = Style_GOLD, robux = vip.price, desc = Lang.t("vip_desc"), owned = prof.p.vip == true } }
	for _, key in SHOP do
		local pr = Products.products[key]
		local color = if pr.case then Color3.fromHex(Cosmetics.CASES[pr.case].color) elseif pr.pass then Color3.fromHex("#ff5ea8") else Color3.fromHex("#5ec8ff")
		local desc = if pr.case then Cosmetics.CASES[pr.case].desc elseif pr.pass then Lang.t("pass_desc") else Lang.t("coins_desc", pr.coins)
		local owned = pr.pass ~= nil and prof.p.bp ~= nil and prof.p.bp[tostring(pr.pass)] ~= nil and prof.p.bp[tostring(pr.pass)].paid == true
		table.insert(out, { product = pr.id, name = pr.name, color = color, robux = pr.price, desc = desc, owned = owned })
	end
	return out
end

-- produit Robux d'achat direct d'un skin de héros (selon sa rareté), s'il existe
function Catalog.skinRobux(sk): number?
	for _, pr in Products.products do
		if sk.shop and pr.skin == sk.rar then
			return pr.price
		end
	end
	return nil
end

return Catalog

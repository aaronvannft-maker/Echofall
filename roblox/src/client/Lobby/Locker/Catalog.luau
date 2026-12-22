--!nonstrict
-- Contenu du casier, calculé depuis le profil avec les règles du web (src/ui.js renderLocker) : pour chaque
-- onglet (skins, armes, gants, planeurs) la liste des objets, ce qui est débloqué, le texte du cadenas,
-- la rareté et ce qui est équipé.
-- Entrée : { id, name, rar = { label, color }, ok, lock, desc, tags, thumb = { kind, id, w? }, base? }
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Cases = require(ReplicatedStorage.Shared.Logic.Cases)
local Cosmetics = require(ReplicatedStorage.Shared.Data.Cosmetics)
local SkinsData = require(ReplicatedStorage.Shared.Data.Skins)
local Config = require(ReplicatedStorage.Shared.Data.Config)
local Gear = require(ReplicatedStorage.Shared.Data.Gear)
local Lang = require(ReplicatedStorage.Shared.Lang)

local Catalog = {}

-- rareté affichée : libellé traduit et couleur
local function rarity(key: string, table_: any): any
	local R = table_[key] or table_.commun
	return { label = if Lang.has("rar_" .. key) then Lang.t("rar_" .. key) else R.label, color = Color3.fromHex(R.color), key = key }
end
local function cosRar(key: string): any
	return rarity(key, Cosmetics.COS_RAR)
end
local function skinRar(key: string): any
	return rarity(key, SkinsData.RARITIES)
end

Catalog.cosRar = cosRar
Catalog.skinRar = skinRar

-- nom affiché d'un skin d'arme : vrai nom de l'arme dans la langue du joueur, puis la finition
function Catalog.wsName(ws): string
	return Lang.weapon(ws.w) .. " | " .. Cosmetics.FINISHES[ws.f].name
end

-- étiquettes d'une finition (« Métal poli », « Motif animé »…)
function Catalog.finTags(f: string?): { string }
	local F = f and Cosmetics.FINISHES[f]
	local out = {}
	if not F then
		return out
	end
	if (F.metal or 0) >= 0.8 then
		table.insert(out, Lang.t("tag_metal"))
	end
	if F.anim then
		table.insert(out, Lang.t("tag_anim"))
	end
	if F.glow then
		table.insert(out, Lang.t("tag_glow"))
	end
	if F.fx then
		table.insert(out, Lang.t("tag_fx"))
	end
	return out
end

-- ordre du web : skins débloqués par le jeu, puis boutique, puis exclusifs caisse ; par rareté et niveau
local SKIN_ORDER = { "commun", "rare", "epique", "legendaire", "mythique", "classe" }
local function skinGroup(s): number
	return if s.shop then 1 elseif s.cas then 2 else 0
end

local function skins(prof): { any }
	local list = table.clone(SkinsData.SKINS)
	table.sort(list, function(a, b)
		local ga, gb = skinGroup(a), skinGroup(b)
		if ga ~= gb then
			return ga < gb
		end
		local ra, rb = table.find(SKIN_ORDER, a.rar) or 0, table.find(SKIN_ORDER, b.rar) or 0
		if ra ~= rb then
			return ra < rb
		end
		if (a.lvl or 0) ~= (b.lvl or 0) then
			return (a.lvl or 0) < (b.lvl or 0)
		end
		return a.id < b.id
	end)
	-- Roblox : on peut garder son propre avatar, sans tenue de héros
	local out = { { id = -1, name = Lang.t("lk_avatar"), rar = skinRar("commun"), ok = true, desc = Lang.t("lk_avatar_desc"), tags = {}, thumb = { kind = "skin", id = -1 } } }
	for _, s in list do
		local lock
		if s.cas then
			lock = Lang.t("lk_case_excl")
		elseif s.shop then
			local price = prof:skinPrice(s)
			lock = if price and price > 0 then Lang.t("lk_in_shop", price) else Lang.t("lk_free_shop")
		else
			lock = prof:unlockText(s)
		end
		table.insert(out, { id = s.id, name = s.name, rar = skinRar(s.rar), ok = prof:skinUnlocked(s) or prof:ownsSkin(s.id), lock = lock, desc = s.desc, tags = {}, thumb = { kind = "skin", id = s.id } })
	end
	return out
end

local function weaponSkins(prof, w: string): { any }
	local base = { id = 0, base = true, name = Lang.t("lk_origin", Lang.weapon(w)), rar = cosRar("commun"), ok = true, tags = {}, thumb = { kind = "ws", id = 0, w = w } }
	local list = {}
	for _, s in Cosmetics.WSKINS do
		if s.w == w then
			table.insert(list, s)
		end
	end
	table.sort(list, function(a, b)
		local na, nb = Cosmetics.COS_RAR[a.rar].n, Cosmetics.COS_RAR[b.rar].n
		if na ~= nb then
			return na < nb
		end
		return a.id < b.id
	end)
	local out = { base }
	for _, s in list do
		table.insert(out, {
			id = s.id,
			name = Catalog.wsName(s),
			rar = cosRar(s.rar),
			ok = prof:ownsWs(s.id),
			lock = if (s.price or 0) > 0 then Lang.t("lk_in_shop", s.price) else Lang.t("lk_in_cases"),
			tags = Catalog.finTags(s.f),
			thumb = { kind = "ws", id = s.id, w = w },
		})
	end
	return out
end

local function knives(prof): { any }
	local list = table.clone(Cosmetics.KNIVES)
	table.sort(list, function(a, b)
		local ta, tb = table.find(Cosmetics.KNIFE_KEYS, a.type) or 0, table.find(Cosmetics.KNIFE_KEYS, b.type) or 0
		if ta ~= tb then
			return ta < tb
		end
		local la, lb = if (a.lvl or 0) > 0 then 1 else 0, if (b.lvl or 0) > 0 then 1 else 0
		if la ~= lb then
			return la > lb
		end
		return a.id < b.id
	end)
	local out = { { id = 0, base = true, name = Lang.t("fists"), rar = cosRar("commun"), ok = true, desc = Lang.t("lk_fists_desc"), tags = {}, thumb = { kind = "gloves", id = prof.p.equip.gloves or 0 } } }
	for _, k in list do
		local T = Cosmetics.KNIFE_TYPES[k.type]
		local tags = Catalog.finTags(k.f)
		table.insert(tags, Lang.t("tag_draw"))
		table.insert(out, {
			id = k.id,
			name = Cases.knifeName(k),
			rar = cosRar(k.rar),
			ok = prof:knifeUnlocked(k),
			lock = if (k.lvl or 0) > 0 then Lang.t("lk_level", k.lvl) elseif (k.price or 0) > 0 then Lang.t("lk_in_shop", k.price) else Lang.t("lk_case_excl"),
			desc = T.name .. " — " .. T.desc,
			tags = tags,
			thumb = { kind = "knife", id = k.id },
		})
	end
	return out
end

-- gants et planeurs : débloqués par niveau ; la rareté suit le niveau demandé
local function gearRar(lvl: number): any
	return skinRar(if lvl >= 30 then "legendaire" elseif lvl >= 15 then "epique" elseif lvl > 1 then "rare" else "commun")
end
local function gear(prof, list: { any }, kind: string): { any }
	local out = {}
	for _, d in list do
		table.insert(out, { id = d.id, name = d.name, rar = gearRar(d.lvl or 1), ok = prof:gearUnlocked(d), lock = Lang.t("lk_level", d.lvl or 1), desc = d.desc, tags = {}, thumb = { kind = kind, id = d.id } })
	end
	return out
end

-- type d'objet de l'onglet : l'onglet Armes avec « Mêlée » choisie montre les couteaux
function Catalog.kind(tab: string, weapon: string): string
	return if tab == "ws" and weapon == "melee" then "knife" else tab
end

-- objet équipé pour ce type
function Catalog.equipped(prof, kind: string, weapon: string): number
	local e = prof.p.equip
	if kind == "ws" then
		return e.ws[weapon] or 0
	elseif kind == "knife" then
		local k = prof:knife()
		return if k then k.id else 0
	elseif kind == "glider" then
		return e.glider or 0
	elseif kind == "gloves" then
		return e.gloves or 0
	end
	return e.skin or -1
end

-- liste d'un onglet
function Catalog.items(prof, kind: string, weapon: string): { any }
	if kind == "ws" then
		return weaponSkins(prof, weapon)
	elseif kind == "knife" then
		return knives(prof)
	elseif kind == "glider" then
		return gear(prof, Gear.GLIDERS, "glider")
	elseif kind == "gloves" then
		return gear(prof, Gear.GLOVES, "gloves")
	end
	return skins(prof)
end

-- boutons de choix de l'arme (onglet Armes) : « ★ Mêlée » puis chaque arme, avec le nombre d'objets possédés
function Catalog.weapons(prof): { any }
	local n = 0
	for _, k in Cosmetics.KNIVES do
		if prof:knifeUnlocked(k) then
			n += 1
		end
	end
	local out = { { key = "melee", label = Lang.t("lk_melee"), count = n, melee = true } }
	for _, w in Config.WEAPON_KEYS do
		if w ~= "fists" then
			local c = 0
			for _, s in Cosmetics.WSKINS do
				if s.w == w and prof:ownsWs(s.id) then
					c += 1
				end
			end
			table.insert(out, { key = w, label = Lang.weapon(w), count = c })
		end
	end
	return out
end

-- préfixe de la rareté dans le panneau (« Planeur · Rare »)
function Catalog.kindPrefix(kind: string): string
	return if kind == "skin" then "" else Lang.t("lk_kind_" .. kind)
end

return Catalog

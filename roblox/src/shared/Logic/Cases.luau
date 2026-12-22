--!strict
-- Cosmétiques : recherche d'objets, caisses (chances, tirage), caisses gagnées par niveau et par rang.
-- Port fidèle de src/cosmetics.js (les chances affichées et les tirages sont identiques au web).
local Cosmetics = require("../Data/Cosmetics") :: any
local SkinsData = require("../Data/Skins") :: any
local Config = require("../Data/Config") :: any

local Cases = {}

export type Item = { kind: string, id: number, rar: string, grade: string? }
export type Pool = { t: string, r: string, p: number, items: { Item } }

local byId = function(list: { any }): { [number]: any }
	local m = {}
	for _, x in list do
		m[x.id] = x
	end
	return m
end
local WS_BY_ID, KN_BY_ID, SK_BY_ID = byId(Cosmetics.WSKINS), byId(Cosmetics.KNIVES), byId(SkinsData.SKINS)

function Cases.wskinById(id: number): any
	return WS_BY_ID[id]
end
function Cases.knifeById(id: number): any
	return KN_BY_ID[id]
end
-- héros par ID (comme skinById du web : un ID inconnu retombe sur un héros existant)
function Cases.skinById(id: number): any
	local n = #SkinsData.SKINS
	return SK_BY_ID[id] or SkinsData.SKINS[((math.floor(id) % n) + n) % n + 1]
end
function Cases.finishOf(k: string): any
	return Cosmetics.FINISHES[k] or Cosmetics.FINISHES.acier
end
function Cases.knifeName(k: any): string
	local t = Cosmetics.KNIFE_TYPES[k.type].name
	return "★ " .. t .. (if k.f == "acier" then "" else " | " .. Cosmetics.FINISHES[k.f].name)
end
-- « Fusil d'assaut | Carbone » : nom affiché de l'arme, puis la finition
function Cases.wskinName(s: any): string
	local W = Config.WEAPONS[s.w]
	local w = if W then W.name else s.w
	return w .. " | " .. Cosmetics.FINISHES[s.f].name
end

local function caseSkin(s: any): boolean
	return s.cas == true or (s.shop == true and s.price ~= 0)
end
local BASE = { commun = true, rare = true, epique = true }
local function knGrade(k: any, r: string): boolean
	if r == "*" then
		return true
	elseif r == "base" then
		return BASE[k.grade] == true
	end
	return k.grade == r
end

local function poolItems(t: string, r: string): { Item }
	local out: { Item } = {}
	if t == "ws" then
		for _, w in Cosmetics.WSKINS do
			if w.rar == r then
				table.insert(out, { kind = "ws", id = w.id, rar = w.rar })
			end
		end
	elseif t == "skin" then
		for _, s in SkinsData.SKINS do
			if caseSkin(s) and s.rar == r then
				table.insert(out, { kind = "skin", id = s.id, rar = s.rar })
			end
		end
	else
		for _, k in Cosmetics.KNIVES do
			if (k.lvl or 0) == 0 and not k.legend and knGrade(k, r) then
				table.insert(out, { kind = "knife", id = k.id, rar = "couteau", grade = k.grade })
			end
		end
	end
	return out
end

-- catégories non vides d'une caisse (chances recalculées sur 100 % si l'une est vide)
function Cases.pools(kind: string): { Pool }
	local C = Cosmetics.CASES[kind] or Cosmetics.CASES.armes
	local L: { Pool }, tot = {}, 0
	for _, def in C.pools do
		local items = poolItems(def[1], def[2])
		if #items > 0 then
			table.insert(L, { t = def[1], r = def[2], p = def[3], items = items })
			tot += def[3]
		end
	end
	for _, x in L do
		x.p = x.p / tot * 100
	end
	return L
end

-- tout ce qu'une caisse peut contenir
function Cases.pool(kind: string): { Item }
	local out = {}
	for _, P in Cases.pools(kind) do
		for _, it in P.items do
			table.insert(out, it)
		end
	end
	return out
end

-- chances affichées : { libellé, couleur, % arrondi à 0,1 }
function Cases.odds(kind: string): { { any } }
	local out = {}
	for _, P in Cases.pools(kind) do
		local generic = P.r == "base" or P.r == "*"
		local R = Cosmetics.COS_RAR[if generic then "couteau" else P.r]
		local label
		if P.t == "ws" then
			label = "Skin d’arme " .. R.label
		elseif P.t == "skin" then
			label = "Héros " .. R.label
		else
			label = "★ Couteau" .. (if generic then "" else " " .. R.label)
		end
		local color = if P.t == "knife" and generic then Cosmetics.COS_RAR.couteau.color else R.color
		table.insert(out, { label, color, math.floor(P.p * 10 + 0.5) / 10 })
	end
	return out
end

-- Couteaux « Légende » (Roblox) : un tirage à part à chaque caisse, du plus rare au plus courant.
-- u : nombre au hasard dans [0, 1[. Rend l'objet gagné ou nil (≈ 0,27 % des caisses en tout).
local LEGENDS: { any } = {}
for _, k in Cosmetics.KNIVES do
	if k.legend then
		table.insert(LEGENDS, k)
	end
end
table.sort(LEGENDS, function(a: any, b: any): boolean
	return (a.odds :: number) > (b.odds :: number)
end)
Cases.LEGENDS = LEGENDS
function Cases.legend(u: number): Item?
	local acc = 0
	for _, k in LEGENDS do
		acc += 1 / (k.odds :: number)
		if u < acc then
			return { kind = "knife", id = k.id, rar = "couteau", grade = k.grade, legend = k.legend } :: any
		end
	end
	return nil
end

-- chances d'un objet tiré dans une caisse : sa catégorie et cet objet précis (entre 0 et 1), comme le web
function Cases.chance(kind: string, item: Item): (number, number)
	local k = if item.kind == "knife" then KN_BY_ID[item.id] else nil
	if k and k.legend then
		return 1 / k.odds, 1 / k.odds
	end
	for _, P in Cases.pools(kind) do
		for _, it in P.items do
			if it.kind == item.kind and it.id == item.id then
				return P.p / 100, P.p / 100 / #P.items
			end
		end
	end
	return 1, 1
end

-- nom affiché d'un objet de caisse
function Cases.itemName(item: Item): string
	if item.kind == "ws" then
		local w = WS_BY_ID[item.id]
		return if w then Cases.wskinName(w) else "?"
	elseif item.kind == "knife" then
		local k = KN_BY_ID[item.id]
		return if k then Cases.knifeName(k) else "?"
	end
	local s = SK_BY_ID[item.id]
	return if s then s.name else "?"
end

-- tirage : la catégorie selon les chances, puis un objet de cette catégorie (rnd : () -> [0, 1[)
function Cases.roll(kind: string, rnd: (() -> number)?): Item
	local R = rnd or math.random
	local L = Cases.pools(kind)
	local x = R() * 100
	for _, P in L do
		if x < P.p then
			return P.items[math.floor(R() * #P.items) + 1]
		end
		x -= P.p
	end
	local P = L[#L]
	return P.items[math.floor(R() * #P.items) + 1]
end

-- Caisses gagnées en montant de niveau (rares) : une Caisse d'Arsenal tous les 4 niveaux, des Héros tous les 10,
-- des Couteaux tous les 30 et une Légendaire tous les 50
function Cases.levelKinds(L: number): { string }
	local k = {}
	if L % 4 == 0 then
		table.insert(k, "armes")
	end
	if L % 10 == 0 then
		table.insert(k, "perso")
	end
	if L % 30 == 0 then
		table.insert(k, "couteaux")
	end
	if L % 50 == 0 then
		table.insert(k, "mixte")
	end
	return k
end

-- Caisses gagnées en atteignant la division « step » en classé (1 = Bronze I … 9 = Diamant III, 10 = ECHOMASTER) :
-- une Caisse d'Arsenal par division ; entrer dans un nouveau rang ajoute des Héros, le plus haut rang des Couteaux ;
-- ECHOMASTER donne une Légendaire, des Couteaux, des Héros et deux Arsenal
function Cases.rankKinds(step: number): { string }
	if step >= 10 then
		return { "mixte", "couteaux", "perso", "armes", "armes" }
	end
	local T = math.floor((step - 1) / 3) + 1
	local entry = step % 3 == 1
	local out = {}
	if entry and T >= 3 then
		table.insert(out, "couteaux")
	end
	if entry and T >= 2 then
		table.insert(out, "perso")
	end
	table.insert(out, "armes")
	return out
end

return Cases

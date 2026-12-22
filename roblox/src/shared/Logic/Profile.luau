--!nonstrict
-- Progression d'un joueur : XP, niveaux, défis, maîtrise d'armes, titres, Éclats, casier, caisses.
-- Port de la classe Progress de src/progress.js. Les données (self.p) sont un tableau simple,
-- enregistrable tel quel dans un DataStore. Les dates sont en secondes Unix (UTC).
local PD = require("../Data/ProgressData") :: any
local SkinsData = require("../Data/Skins") :: any
local Cosmetics = require("../Data/Cosmetics") :: any
local RankedData = require("../Data/Ranked") :: any
local Util = require("./Util")
local Cases = require("./Cases")
local Ranked = require("./Ranked")

local Profile = {}
local VIP_BONUS = 1.25 -- Pass VIP (Roblox) : XP et Éclats +25 %
Profile.__index = Profile

local MAX_LVL, MAX_CASES = PD.MAX_LVL, PD.MAX_CASES
local COINS, CASES, DUPE_REFUND, SKIN_PRICE = Cosmetics.COINS, Cosmetics.CASES, Cosmetics.DUPE_REFUND, Cosmetics.SKIN_PRICE
local ALL_CH = table.clone(PD.CH)
for _, c in PD.WEEK_EXTRA do
	table.insert(ALL_CH, c)
end

local function round(v: number): number
	return math.floor(v + 0.5)
end
local function has(list: { any }, v: any): boolean
	return table.find(list, v) ~= nil
end

function Profile.xpToNext(L: number): number
	return 300 + 75 * (L - 1)
end

function Profile.levelInfo(xp: number): { level: number, into: number, need: number }
	local L, rest = 1, xp
	while L < MAX_LVL and rest >= Profile.xpToNext(L) do
		rest -= Profile.xpToNext(L)
		L += 1
	end
	return { level = L, into = rest, need = if L >= MAX_LVL then 1 else Profile.xpToNext(L) }
end

function Profile.masteryOf(kills: number): any
	local t = nil
	for _, m in PD.MASTERY do
		if kills >= m[1] then
			t = m
		end
	end
	return t
end

local function blankStats()
	return { matches = 0, wins = 0, top3 = 0, top10 = 0, kills = 0, deaths = 0, dmg = 0, head = 0, grapple = 0, pulse = 0, relics = 0, echo = 0, seconds = 0, bestKills = 0, bestPlace = 0, contracts = 0, bounties = 0 }
end

function Profile.blank(now: number?): any
	return {
		v = 1,
		xp = 0,
		title = "voyageur",
		lastDay = "",
		stats = blankStats(),
		wk = {},
		ch = nil,
		ranked = Ranked.blank(now),
		coins = 0,
		owned = { skins = {}, ws = {}, knives = {}, gliders = {} },
		cases = {},
		equip = { ws = {}, knife = 0, skin = -1, glider = 0, gloves = 0 },
		welcome = false,
		receipts = {},
		vip = false,
	}
end

-- opts : { all = tout débloqué (créateur du jeu), now = heure (tests) }
function Profile.new(raw: any?, opts: any?): any
	local o = opts or {}
	local self = setmetatable({ all = o.all == true, nowFn = o.now }, Profile)
	self:load(raw)
	return self
end

function Profile:now(): number
	return if self.nowFn then self.nowFn() else os.time()
end

-- complète un profil chargé (ancien ou vide) avec les champs manquants
function Profile:load(raw: any?)
	local b = Profile.blank(self:now())
	local p = if type(raw) == "table" then raw else {}
	for k, v in b do
		if p[k] == nil then
			p[k] = v
		end
	end
	for k, v in blankStats() do
		if p.stats[k] == nil then
			p.stats[k] = v
		end
	end
	for k, v in b.owned do
		if type(p.owned[k]) ~= "table" then
			p.owned[k] = v
		end
	end
	for k, v in b.equip do
		if p.equip[k] == nil then
			p.equip[k] = v
		end
	end
	for k, v in Ranked.blank(self:now()) do
		if p.ranked[k] == nil then
			p.ranked[k] = v
		end
	end
	Ranked.migrate(p.ranked)
	p.coins = math.max(0, math.floor(tonumber(p.coins) or 0))
	local cases = {}
	for _, c in p.cases do
		if type(c) == "table" and CASES[c.kind] then
			table.insert(cases, c)
		end
	end
	while #cases > MAX_CASES do
		table.remove(cases, 1)
	end
	p.cases = cases
	if not p.welcome then
		p.welcome = true
		table.insert(p.cases, 1, { kind = "perso", label = "Cadeau de bienvenue" })
		table.insert(p.cases, 1, { kind = "armes", label = "Cadeau de bienvenue" })
	end
	self.p = p
	self.seasonDone = Ranked.rollSeason(p.ranked, self:now())
	if self.seasonDone and not self.seasonDone.played then
		self.seasonDone = nil
	end
	self:refreshChallenges()
end

function Profile:level(): number
	return Profile.levelInfo(self.p.xp).level
end
function Profile:info()
	return Profile.levelInfo(self.p.xp)
end

function Profile:achieved(a: string): boolean
	local s = self.p.stats
	if a == "win1" then
		return s.wins >= 1
	elseif a == "win10" then
		return s.wins >= 10
	elseif a == "kills50" then
		return s.kills >= 50
	elseif a == "relics10" then
		return s.relics >= 10
	end
	return false
end

function Profile:gearUnlocked(d: any): boolean
	return self.all or self:level() >= ((d and d.lvl) or 1)
end
function Profile:ownsSkin(id: number): boolean
	return self.all or has(self.p.owned.skins, id)
end
function Profile:ownsWs(id: number): boolean
	return self.all or has(self.p.owned.ws, id)
end
function Profile:skinUnlocked(sk: any): boolean
	if self.all then
		return true
	end
	if sk.vip then
		return self.p.vip == true or self:ownsSkin(sk.id)
	elseif sk.shop or sk.cas or sk.pass then
		return self:ownsSkin(sk.id)
	elseif sk.rank then
		return (self.p.ranked.best or 0) >= sk.rank
	elseif sk.ach then
		return self:achieved(sk.ach)
	end
	return self:level() >= (sk.lvl or 1)
end
function Profile:knifeUnlocked(k: any): boolean
	if not k then
		return false
	end
	if self.all then
		return true
	end
	if (k.lvl or 0) > 0 then
		return self:level() >= k.lvl
	end
	return has(self.p.owned.knives, k.id)
end
function Profile:titleUnlocked(t: any): boolean
	if self.all then
		return true
	end
	if t.ach then
		return self:achieved(t.ach)
	end
	return self:level() >= (t.lvl or 1)
end
function Profile:titleName(): string
	for _, t in PD.TITLES do
		if t.id == self.p.title and self:titleUnlocked(t) then
			return t.name
		end
	end
	return PD.TITLES[1].name
end
function Profile:kd(): number
	local s = self.p.stats
	return s.kills / math.max(1, s.deaths or 0)
end
function Profile:tier(): any
	return Ranked.tierOf(self.p.ranked)
end
function Profile:unlockText(o: any): string
	if o.pass then
		return "Passe de combat, saison " .. tostring(o.pass)
	elseif o.vip then
		return "Pass VIP"
	elseif o.cas then
		return "Exclusif caisse (Héros, Légendaire)"
	elseif o.shop then
		return "En boutique"
	elseif o.rank then
		return "Rang " .. Ranked.tier(o.rank).name .. " en classé"
	elseif o.ach then
		return SkinsData.ACH[o.ach]
	end
	return "Niveau " .. tostring(o.lvl)
end

-- ---------------------------------------------------------------- défis
local function chCase(weekly: boolean, i: number, id: string, key: string): string?
	-- caisses rares : un défi du jour sur deux en donne une (3e défi), la victoire de la semaine des Héros
	-- (des Couteaux une semaine sur quatre), le 1er défi de la semaine une Caisse d'Arsenal
	if not weekly then
		local h = Util.hash("c" .. key) % 6
		return if i == 3 and h < 3 then (if h == 0 then "perso" else "armes") else nil
	end
	if id == "win" then
		return if Util.hash("w" .. key) % 4 == 0 then "couteaux" else "perso"
	end
	return if i == 1 then "armes" else nil
end

function Profile:refreshChallenges()
	local now = self:now()
	local d, w = Util.dayKey(now), Util.weekKey(now)
	local ch = self.p.ch or {}
	if ch.day ~= d then
		ch.day = d
		ch.daily = {}
		for _, c in Util.pick(PD.CH, 3, Util.hash("d" .. d)) do
			table.insert(ch.daily, { id = c[1], n = 0, done = false })
		end
	end
	if ch.week ~= w then
		ch.week = w
		ch.weekly = {}
		local list = Util.pick(PD.CH, 2, Util.hash("w" .. w))
		for _, c in PD.WEEK_EXTRA do
			table.insert(list, c)
		end
		for _, c in list do
			table.insert(ch.weekly, { id = c[1], n = 0, done = false })
		end
	end
	self.p.ch = ch
end

function Profile:challenges(): { any }
	self:refreshChallenges()
	local out = {}
	local function fmt(list: { any }, weekly: boolean)
		for i, c in list do
			local def
			for _, x in ALL_CH do
				if x[1] == c.id then
					def = x
				end
			end
			local goal = if weekly then def[5] else def[4]
			table.insert(out, {
				id = c.id,
				n = c.n,
				done = c.done,
				text = (string.gsub(def[2], "N", tostring(goal), 1)),
				goal = goal,
				stat = def[3],
				xp = if weekly then PD.XP_WEEKLY else PD.XP_DAILY,
				coins = if weekly then COINS.weekly else COINS.daily,
				weekly = weekly,
				box = chCase(weekly, i, c.id, if weekly then self.p.ch.week else self.p.ch.day),
			})
		end
	end
	fmt(self.p.ch.daily, false)
	fmt(self.p.ch.weekly, true)
	return out
end

-- ---------------------------------------------------------------- caisses et boutique
function Profile:addCases(list: { any })
	for _, c in list do
		table.insert(self.p.cases, c)
	end
	while #self.p.cases > MAX_CASES do
		table.remove(self.p.cases, 1)
	end
end

function Profile:caseCounts(): { [string]: number }
	local n = {}
	for _, c in self.p.cases do
		n[c.kind] = (n[c.kind] or 0) + 1
	end
	return n
end

function Profile:coins(): number
	return math.floor(self.p.coins)
end

function Profile:skinPrice(sk: any): number?
	if not sk.shop then
		return nil
	end
	if sk.price ~= nil then
		return sk.price
	end
	return SKIN_PRICE[sk.rar] or 0
end

-- achats en Éclats : renvoie un message d'erreur, ou nil si c'est fait
function Profile:buySkin(sk: any): string?
	if not sk or not sk.shop then
		return "Objet introuvable."
	end
	if self:ownsSkin(sk.id) then
		return "Tu possèdes déjà ce skin."
	end
	local price = self:skinPrice(sk) :: number
	if self.p.coins < price then
		return "Pas assez d’Éclats."
	end
	self.p.coins -= price
	table.insert(self.p.owned.skins, sk.id)
	return nil
end
function Profile:buyWs(ws: any): string?
	if not ws or not ws.price or ws.price == 0 then
		return "Ce skin ne s’obtient que dans les caisses."
	end
	if self:ownsWs(ws.id) then
		return "Tu possèdes déjà ce skin."
	end
	if self.p.coins < ws.price then
		return "Pas assez d’Éclats."
	end
	self.p.coins -= ws.price
	table.insert(self.p.owned.ws, ws.id)
	return nil
end
function Profile:buyKnife(k: any): string?
	if not k or (k.lvl or 0) > 0 then
		return "Objet introuvable."
	end
	if not k.price or k.price == 0 then
		return "Ce couteau ne s’obtient que dans les caisses."
	end
	if self:knifeUnlocked(k) then
		return "Tu possèdes déjà ce couteau."
	end
	if self.p.coins < k.price then
		return "Pas assez d’Éclats."
	end
	self.p.coins -= k.price
	table.insert(self.p.owned.knives, k.id)
	return nil
end

-- donne directement un objet (achat en Robux) ; renvoie false s'il était déjà possédé
function Profile:grant(kind: string, id: number): boolean
	local list = if kind == "ws" then self.p.owned.ws elseif kind == "skin" then self.p.owned.skins elseif kind == "glider" then self.p.owned.gliders else self.p.owned.knives
	if has(list, id) then
		return false
	end
	table.insert(list, id)
	return true
end

function Profile:equipWs(weapon: string, id: number)
	if id ~= 0 and not self:ownsWs(id) then
		return
	end
	self.p.equip.ws[weapon] = if id ~= 0 then id else nil
end
function Profile:wsFor(weapon: string): any
	local id = self.p.equip.ws[weapon] or 0
	return if id ~= 0 and self:ownsWs(id) then Cases.wskinById(id) else nil
end
function Profile:equipKnife(id: number)
	if id ~= 0 and not self:knifeUnlocked(Cases.knifeById(id)) then
		return
	end
	self.p.equip.knife = id
end
function Profile:knife(): any
	local k = Cases.knifeById(self.p.equip.knife or 0)
	return if k and self:knifeUnlocked(k) then k else nil
end

-- ouvre la caisse n° i (à partir de 1) ; un doublon est remboursé en Éclats
-- forced : objet déjà tiré à part (couteau « Légende »), à la place du tirage de la caisse
function Profile:openCase(i: number, rnd: (() -> number)?, forced: any?): any
	local c = self.p.cases[i]
	if not c then
		return nil
	end
	local item = forced or Cases.roll(c.kind, rnd)
	local list = if item.kind == "ws" then self.p.owned.ws elseif item.kind == "skin" then self.p.owned.skins else self.p.owned.knives
	local dupe = has(list, item.id)
	local refund = if dupe then DUPE_REFUND[item.rar] or 0 else 0
	if dupe then
		self.p.coins += refund
	else
		table.insert(list, item.id)
	end
	table.remove(self.p.cases, i)
	return { kind = item.kind, id = item.id, rar = item.rar, grade = item.grade, legend = item.legend, dupe = dupe, refund = refund, caseKind = c.kind }
end

function Profile:nextUnlock(): any
	if self.all then
		return nil
	end
	local L, best = self:level(), nil
	for _, k in SkinsData.SKINS do
		if not k.ach and not k.rank and not k.shop and not k.cas and (k.lvl or 1) > L then
			if not best or (k.lvl or 1) < (best.lvl or 1) then
				best = k
			end
		end
	end
	return if best then { name = best.name, lvl = best.lvl, rar = best.rar } else nil
end

-- ---------------------------------------------------------------- fin de manche
-- m : { place, total, mode, ranked, teamSize, field, seconds, kills, deaths, dmg, head, grapple, pulse, relics, echo, ctr, bty, wk = { [arme] = éliminations } }
function Profile:award(m: any): any
	local p, s = self.p, self.p.stats
	local before = Profile.levelInfo(p.xp)
	local lockedSkins, lockedTitles = {}, {}
	for _, k in SkinsData.SKINS do
		if not self:skinUnlocked(k) then
			lockedSkins[k.id] = true
		end
	end
	for _, t in PD.TITLES do
		if not self:titleUnlocked(t) then
			lockedTitles[t.id] = true
		end
	end
	local lines = {}
	local function add(label: string, xp: number)
		if xp > 0 then
			table.insert(lines, { label, round(xp) })
		end
	end
	local function num(v: any): number
		return tonumber(v) or 0
	end
	local n = math.max(2, m.total or 20)
	local place = m.place or n
	local br = m.mode == nil or m.mode == "br" or m.mode == "ranked"
	local seconds, kills, dmg = num(m.seconds), num(m.kills), num(m.dmg)
	add("Participation", 60)
	add(string.format("Survie (%d min %02d)", math.floor(seconds / 60), math.floor(seconds % 60)), math.min(120, seconds / 4))
	if not br then
		if m.mode == "arena" and place == 1 then
			add("Victoire en arène", 160)
		end
	elseif place == 1 then
		add("Victoire !", 300)
	elseif place <= 3 then
		add(string.format("Top 3 (#%d)", place), 140)
	elseif place <= 5 then
		add(string.format("Top 5 (#%d)", place), 90)
	elseif place <= 10 then
		add(string.format("Top 10 (#%d)", place), 45)
	end
	add("Éliminations ×" .. kills, kills * 45)
	add(string.format("Dégâts (%d)", round(dmg)), dmg / 12)
	add("Tirs à la tête ×" .. num(m.head), num(m.head) * 4)
	add("Retour d'Écho ×" .. num(m.echo), num(m.echo) * 60)
	add("Reliquaires ×" .. num(m.relics), num(m.relics) * 40)
	add("Contrats réussis ×" .. num(m.ctr), num(m.ctr) * 70)
	add("Primes encaissées ×" .. num(m.bty), num(m.bty) * 120)
	local today = Util.dayKey(self:now())
	if p.lastDay ~= today then
		add("Première manche du jour", 150)
		p.lastDay = today
	end
	s.matches += 1
	if br then
		if place == 1 then
			s.wins += 1
		end
		if place <= 3 then
			s.top3 += 1
		end
		if place <= 10 then
			s.top10 += 1
		end
	end
	s.kills += kills
	s.deaths += num(m.deaths)
	s.dmg += round(dmg)
	s.head += num(m.head)
	s.grapple += num(m.grapple)
	s.pulse += num(m.pulse)
	s.relics += num(m.relics)
	s.echo += num(m.echo)
	s.contracts += num(m.ctr)
	s.bounties += num(m.bty)
	s.seconds += round(seconds)
	s.bestKills = math.max(s.bestKills, kills)
	if br then
		s.bestPlace = if s.bestPlace > 0 then math.min(s.bestPlace, place) else place
	end
	local masteryUp = {}
	for k, v in m.wk or {} do
		local t0 = Profile.masteryOf(p.wk[k] or 0)
		p.wk[k] = (p.wk[k] or 0) + v
		local t1 = Profile.masteryOf(p.wk[k])
		if t1 and t1 ~= t0 then
			table.insert(masteryUp, { k, t1 })
		end
	end
	local inc = {
		kills = kills,
		dmg = round(dmg),
		top10 = if br and place <= 10 then 1 else 0,
		top3 = if br and place <= 3 then 1 else 0,
		relics = num(m.relics),
		grapple = num(m.grapple),
		pulse = num(m.pulse),
		echo = num(m.echo),
		minutes = seconds / 60,
		head = num(m.head),
		matches = 1,
		wins = if br and place == 1 then 1 else 0,
	}
	local done, newCases, coins = {}, {}, 0
	local dailyLeft0 = 0
	for _, x in p.ch.daily do
		if not x.done then
			dailyLeft0 += 1
		end
	end
	for _, c in self:challenges() do
		local ref
		for _, x in (if c.weekly then p.ch.weekly else p.ch.daily) do
			if x.id == c.id then
				ref = x
			end
		end
		if ref and not ref.done then
			ref.n = math.min(c.goal, ref.n + (inc[c.stat] or 0))
			if ref.n >= c.goal then
				ref.done = true
				table.insert(done, c)
				add("Défi : " .. c.text, c.xp)
				coins += c.coins
				if c.box then
					table.insert(newCases, { kind = c.box, label = "Défi : " .. c.text })
				end
			end
		end
	end
	local allDone = true
	for _, x in p.ch.daily do
		if not x.done then
			allDone = false
		end
	end
	if dailyLeft0 > 0 and allDone then
		coins += COINS.allDaily
	end
	if p.vip then
		coins = round(coins * VIP_BONUS)
	end
	p.coins += coins
	local ranked = nil
	if m.ranked then
		Ranked.rollSeason(p.ranked, self:now())
		ranked = Ranked.apply(p.ranked, { place = place, total = n, teamSize = m.teamSize or 1, kills = kills, seconds = seconds, field = m.field }, self:now())
		add("Partie classée", 40)
		for _, c in ranked.cases do
			table.insert(newCases, c)
		end
	end
	local gained = 0
	for _, l in lines do
		gained += l[2]
	end
	if p.vip then
		local bonus = round(gained * (VIP_BONUS - 1))
		table.insert(lines, { "Bonus VIP (XP +25 %)", bonus })
		gained += bonus
	end
	p.xp += gained
	local after = Profile.levelInfo(p.xp)
	for L = before.level + 1, after.level do
		for _, kind in Cases.levelKinds(L) do
			table.insert(newCases, { kind = kind, label = "Niveau " .. L })
		end
	end
	self:addCases(newCases)
	local newSkins, newTitles = {}, {}
	for _, k in SkinsData.SKINS do
		if lockedSkins[k.id] and self:skinUnlocked(k) then
			table.insert(newSkins, k)
		end
	end
	for _, t in PD.TITLES do
		if lockedTitles[t.id] and self:titleUnlocked(t) then
			table.insert(newTitles, t)
		end
	end
	return { lines = lines, gained = gained, before = before, after = after, newSkins = newSkins, newTitles = newTitles, done = done, masteryUp = masteryUp, ranked = ranked, coins = coins, newCases = newCases }
end

-- garde-fou : TIERS référencé pour que l'analyse de types voie le module
Profile.TIERS = RankedData.TIERS

return Profile

--!strict
-- Classé : ELO, rangs et divisions, saisons, gains de fin de partie. Port fidèle de src/ranked.js
-- (les temps sont en secondes Unix au lieu de millisecondes).
local Data = require("../Data/Ranked") :: any
local Cases = require("./Cases")

local Ranked = {}
local TIERS = Data.TIERS
local ELO0, DEBUT, G = Data.ELO0, Data.DEBUT, Data.ELO_GAIN
local DIV = { "I", "II", "III" }
local BRONZE_FLOOR = 800
local SEASON_EPOCH, SEASON_LEN = 1796601600, 28 * 86400

local function round(v: number): number
	return math.floor(v + 0.5)
end
local function clampN(v: number, a: number, b: number): number
	return math.max(a, math.min(b, v))
end
local function tier(id: number): any
	return TIERS[id + 1]
end
Ranked.tier = tier

function Ranked.seasonNow(now: number?): { n: number, finish: number, daysLeft: number }
	local t = now or os.time()
	local n = math.floor((t - SEASON_EPOCH) / SEASON_LEN) + 1
	local finish = SEASON_EPOCH + n * SEASON_LEN
	return { n = n, finish = finish, daysLeft = math.max(0, math.ceil((finish - t) / 86400)) }
end

function Ranked.blank(now: number?): any
	return { elo = ELO0, peak = ELO0, played = 0, best = 0, wins = 0, history = {}, season = Ranked.seasonNow(now).n, past = {} }
end

function Ranked.tierOf(r: any): any
	local elo = if r and type(r.elo) == "number" and r.elo == r.elo then r.elo else ELO0
	local t = tier(1)
	for _, x in TIERS do
		if x.id > 0 and elo >= x.elo then
			t = x
		end
	end
	return t
end

local function divIndex(r: any, t: any): number
	local lo = if t.id == 1 then BRONZE_FLOOR else t.elo
	local nxt = tier(t.id + 1)
	return math.max(0, math.min(2, math.floor((r.elo - lo) / (nxt.elo - lo) * 3)))
end

function Ranked.rankStep(r: any): number
	local t = Ranked.tierOf(r)
	if t.id == 4 then
		return 10
	end
	return (t.id - 1) * 3 + divIndex(r, t) + 1
end

function Ranked.stepLabel(n: number): string
	if n >= 10 then
		return "ECHOMASTER"
	end
	return tier(math.floor((n - 1) / 3) + 1).name .. " " .. DIV[(n - 1) % 3 + 1]
end

function Ranked.rankLabel(r: any): string
	local t = Ranked.tierOf(r)
	if t.id == 4 then
		return "ECHOMASTER"
	end
	return t.name .. " " .. DIV[divIndex(r, t) + 1]
end

function Ranked.tierProgress(r: any): { k: number, left: number, unit: string }
	local t = Ranked.tierOf(r)
	if t.id == 4 then
		return { k = 1, left = 0, unit = "ELO" }
	end
	local lo = if t.id == 1 then BRONZE_FLOOR else t.elo
	local nxt = tier(t.id + 1)
	return { k = clampN((r.elo - lo) / (nxt.elo - lo), 0, 1), left = nxt.elo - r.elo, unit = "ELO" }
end

function Ranked.rollSeason(r: any, now: number?): any
	local cur = Ranked.seasonNow(now).n
	if not r.season then
		r.season = cur
		return nil
	end
	if r.season >= cur then
		return nil
	end
	local done = { n = r.season, tier = Ranked.tierOf(r).id, elo = r.elo, wins = r.wins or 0, played = r.played }
	local past = { done }
	for i, x in r.past or {} do
		if i < 12 then
			table.insert(past, x)
		end
	end
	r.past = past
	r.elo = round(ELO0 + (r.elo - ELO0) * 0.5)
	r.played, r.wins, r.history, r.season = 0, 0, {}, cur
	r.stepMax = Ranked.rankStep(r)
	return done
end

function Ranked.migrate(r: any): any
	if type(r.elo) ~= "number" then
		r.elo = ELO0
	end
	r.peak = math.max(r.peak or 0, r.elo)
	if type(r.stepMax) ~= "number" then
		r.stepMax = Ranked.rankStep(r)
	end
	return r
end

-- niveau d'un bot classé selon sa cote (0,6 Recrue → 4 Maître), comme eloLvl du web
function Ranked.botLvl(e: number): number
	return math.max(0.6, math.min(4, if e < 1592 then 0.8 + (e - 800) / 360 else 3 + (e - 1592) / 500))
end

-- cote de référence des bots d'une partie classée : la moyenne des joueurs, tirée vers le meilleur
function Ranked.botBase(elos: { number }): number
	if #elos == 0 then
		return ELO0
	end
	local sum, best = 0, -math.huge
	for _, e in elos do
		sum += e
		best = math.max(best, e)
	end
	return round(sum / #elos * 0.65 + best * 0.35)
end

function Ranked.expectVs(me: number, o: number): number
	return 1 / (1 + 10 ^ ((o - me) / 400))
end

function Ranked.fee(me: number, avg: number): number
	return round(clampN(18 + (me - ELO0) / 30, 8, 50) - clampN((avg - me) / 25, -10, 10))
end

-- m : { place, total, teamSize, kills, seconds, field = { elo des autres } }
function Ranked.delta(r: any, m: any): any
	local me = r.elo
	local opp = if m.field and #m.field > 0 then m.field else { me }
	local sum = 0
	for _, e in opp do
		sum += e
	end
	local avg = round(sum / #opp)
	local ts = math.max(1, m.teamSize or 1)
	local pp = (math.max(1, m.place) - 1) * ts + 1
	local lines = {}
	local seconds = m.seconds or 0
	local sv = math.min(G.surviveMax, math.floor(math.max(0, seconds) / G.survive))
	if sv > 0 then
		table.insert(lines, { string.format("Survie %d min %02d", math.floor(seconds / 60), math.floor(seconds % 60)), sv })
	end
	local kills = math.floor(m.kills or 0)
	local k = math.min(kills, G.killMax)
	if k > 0 then
		table.insert(lines, { "Éliminations ×" .. kills, k * G.kill })
	end
	local top = nil
	for _, t in G.top do
		if pp <= t[1] then
			top = t
			break
		end
	end
	if top then
		table.insert(lines, { string.format("%s (#%d%s)", top[3], m.place, if ts > 1 then " équipe" else ""), top[2] })
	end
	local gain = 0
	for _, l in lines do
		gain += l[2]
	end
	if (r.played or 0) < DEBUT and gain > 0 then
		local b = round(gain * 0.5)
		table.insert(lines, { "Bonus des débuts", b })
		gain += b
	end
	local fee = Ranked.fee(me, avg)
	local salon = if math.abs(avg - me) >= 25 then ", salon ~" .. avg else ""
	table.insert(lines, { string.format("Mise d'entrée (%d ELO%s)", me, salon), -fee })
	local d = gain - fee
	if m.place == 1 and d < G.minWin then
		table.insert(lines, { "Victoire garantie", G.minWin - d })
		d = G.minWin
	end
	local E = 0
	for _, o in opp do
		E += Ranked.expectVs(me, o)
	end
	E /= #opp
	local S = if m.total > 1 then (m.total - m.place) / (m.total - 1) else 1
	return { d = round(d), lines = lines, fee = fee, avg = avg, E = E, S = S, top = if top then top[3] else "" }
end

function Ranked.apply(r: any, m: any, now: number?): any
	local before = { elo = r.elo, tier = Ranked.tierOf(r).id, label = Ranked.rankLabel(r) }
	local prevBest = r.best or 0
	local res = Ranked.delta(r, m)
	r.elo = math.max(100, r.elo + res.d)
	r.played = (r.played or 0) + 1
	r.peak = math.max(r.peak or 0, r.elo)
	if m.place == 1 then
		r.wins = (r.wins or 0) + 1
	end
	local t = Ranked.tierOf(r).id
	r.best = math.max(r.best or 0, t)
	local step, cases = Ranked.rankStep(r), {}
	if type(r.stepMax) ~= "number" then
		r.stepMax = Ranked.rankStep({ elo = before.elo })
	end
	for k = r.stepMax + 1, step do
		for _, kind in Cases.rankKinds(k) do
			table.insert(cases, { kind = kind, step = k, label = Ranked.stepLabel(k) })
		end
	end
	r.stepMax = math.max(r.stepMax, step)
	local hist = { { d = res.d, place = m.place, total = m.total, kills = math.floor(m.kills or 0), sec = round(m.seconds or 0), top = res.top, t = now or os.time(), elo = r.elo, avg = res.avg } }
	for i, h in r.history or {} do
		if i < 20 then
			table.insert(hist, h)
		end
	end
	r.history = hist
	return {
		delta = res.d,
		lines = res.lines,
		before = before,
		avg = res.avg,
		expected = res.E,
		score = res.S,
		after = { elo = r.elo, tier = t, label = Ranked.rankLabel(r) },
		promoted = t > before.tier or t > prevBest,
		demoted = t < before.tier,
		cases = cases,
	}
end

return Ranked

-- Compare le portage Luau aux résultats du jeu web (tests/fixtures.json, créé par tools/export-fixtures.mjs)
local fs = require("@lune/fs")
local serde = require("@lune/serde")
local Util = require("../src/shared/Logic/Util")
local Cases = require("../src/shared/Logic/Cases")
local Ranked = require("../src/shared/Logic/Ranked")
local Profile = require("../src/shared/Logic/Profile")

return function(T)
	local fx = serde.decode("json", fs.readFile("tests/fixtures.json"))

	for _, m in fx.mulberry do
		local f = Util.mulberry32(m.seed)
		T.eq({ f(), f(), f(), f(), f() }, m.v, "mulberry32 graine " .. m.seed, 1e-12)
	end

	for kind, odds in fx.odds do
		T.eq(Cases.odds(kind), odds, "chances caisse " .. kind, 1e-9)
		local ids = {}
		for _, it in Cases.pool(kind) do
			table.insert(ids, it.kind .. ":" .. it.id)
		end
		T.eq(ids, fx.pool[kind], "contenu caisse " .. kind)
		local f, rolls = Util.mulberry32(7), {}
		for _ = 1, 40 do
			local it = Cases.roll(kind, f)
			table.insert(rolls, it.kind .. ":" .. it.id)
		end
		T.eq(rolls, fx.rolls[kind], "tirages caisse " .. kind)
	end
	for L, kinds in fx.levelKinds do
		T.eq(Cases.levelKinds(L), kinds, "caisses du niveau " .. L)
	end
	for s, kinds in fx.rankKinds do
		T.eq(Cases.rankKinds(s), kinds, "caisses de la division " .. s)
	end
	for _, li in fx.levelInfo do
		local got = Profile.levelInfo(li.xp)
		T.eq({ got.level, got.into, got.need }, { li.level, li.into, li.need }, "niveau pour " .. li.xp .. " XP")
	end
	for _, e in fx.elo do
		local r = { elo = e.elo }
		T.eq(Ranked.rankLabel(r), e.label, "rang " .. e.elo)
		T.eq(Ranked.rankStep(r), e.step, "division " .. e.elo)
		T.eq(Ranked.tierOf(r).id, e.tier, "palier " .. e.elo)
		local p = Ranked.tierProgress(r)
		T.eq({ p.k, p.left }, { e.prog.k, e.prog.left }, "progression " .. e.elo, 1e-9)
	end
	for i, lbl in fx.steps do
		T.eq(Ranked.stepLabel(i), lbl, "libellé division " .. i)
	end
	for _, s in fx.season do
		local got = Ranked.seasonNow(s.t)
		T.eq({ got.n, got.daysLeft }, { s.n, s.daysLeft }, "saison au " .. s.t)
	end
	for _, d in fx.delta do
		local r = { elo = d.elo, played = d.played, best = 0, wins = 0, history = {} }
		local res = Ranked.delta(r, d.m)
		T.eq(res.d, d.d, "ELO gagné " .. d.elo .. " place " .. d.m.place)
		T.eq(res.lines, d.lines, "détail ELO " .. d.elo .. " place " .. d.m.place)
		local a = Ranked.apply(r, d.m, fx.now)
		T.eq({ a.after.elo, a.after.tier, a.after.label }, { d.after.elo, d.after.tier, d.after.label }, "après la partie " .. d.elo)
		local cases = {}
		for _, c in a.cases do
			table.insert(cases, c.kind .. "@" .. c.step)
		end
		T.eq(cases, d.cases, "caisses de rang " .. d.elo .. " place " .. d.m.place)
		T.eq(a.promoted, d.promoted, "promotion " .. d.elo)
	end

	local P = Profile.new(nil, { now = function()
		return fx.now
	end })
	local chs = {}
	for _, c in P:challenges() do
		table.insert(chs, { id = c.id, text = c.text, goal = c.goal, box = c.box, weekly = c.weekly })
	end
	local want = {}
	for _, c in fx.challenges do
		table.insert(want, { id = c.id, text = c.text, goal = c.goal, box = c.box, weekly = c.weekly })
	end
	T.eq(chs, want, "défis du jour et de la semaine")
	for i, g in fx.award do
		local r = P:award(g.m)
		T.eq(r.lines, g.lines, "XP de la manche " .. i)
		T.eq({ r.gained, r.coins, r.after.level, P.p.xp, P.p.coins }, { g.gained, g.coins, g.level, g.xp, g.coinsTotal }, "totaux manche " .. i)
		local cases = {}
		for _, c in r.newCases do
			table.insert(cases, c.kind .. "|" .. c.label)
		end
		T.eq(cases, g.cases, "caisses gagnées manche " .. i)
	end
end

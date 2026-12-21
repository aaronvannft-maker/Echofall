-- Passe de combat : paliers, récompenses, ligne payante, réclamation unique
local BattlePass = require("../src/shared/Logic/BattlePass")

return function(T)
	local p = {}
	T.eq(BattlePass.tier(p), 0, "départ au palier 0")
	BattlePass.addXp(p, BattlePass.XP_PER_TIER * 12 + 10)
	T.eq(BattlePass.tier(p), 12, "12 paliers")
	T.ok(BattlePass.progress(p) > 0 and BattlePass.progress(p) < 0.1, "progression vers le 13")
	local r = BattlePass.claim(p, "f", 12)
	T.eq(r and r.skin, 1000, "skin gratuit au palier 12")
	local again, why = BattlePass.claim(p, "f", 12)
	T.ok(again == nil and why == "Déjà réclamé.", "une seule fois")
	local locked, why2 = BattlePass.claim(p, "p", 1)
	T.ok(locked == nil and why2 == "Ligne payante verrouillée.", "ligne payante verrouillée")
	BattlePass.state(p).paid = true
	local paid = BattlePass.claim(p, "p", 1)
	T.eq(paid and paid.skin, 1002, "skin payant au palier 1")
	local far, why3 = BattlePass.claim(p, "p", 30)
	T.ok(far == nil and why3 == "Palier pas encore atteint.", "palier pas atteint")
	BattlePass.addXp(p, 1e9)
	T.eq(BattlePass.tier(p), 50, "plafond 50")
	T.eq((BattlePass.claim(p, "p", 50) :: any).skin, 1005, "skin mythique au palier 50")
	local nTop, nBottom = 0, 0
	for t = 1, 50 do
		nTop += if BattlePass.reward("f", t) then 1 else 0
		nBottom += if BattlePass.reward("p", t) then 1 else 0
	end
	T.eq(nBottom, 50, "une récompense payante à chaque palier")
	T.ok(nTop >= 25, "au moins un palier sur deux en gratuit")
end

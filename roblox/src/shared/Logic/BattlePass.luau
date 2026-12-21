--!strict
-- Passe de combat (Roblox) : une saison de 8 semaines, 50 paliers. L'XP gagnée en partie fait monter les
-- paliers. Ligne gratuite (en haut) pour tous ; ligne payante (en bas) débloquée par le produit Robux de la
-- saison. Chaque récompense se réclame une fois. Les skins exclusifs sont dans data/roblox-skins.mjs.
-- État dans le profil : p.bp[saison] = { xp, paid, got = { ["f12"] = true, ["p3"] = true } }.
local BattlePass = {}

BattlePass.SEASON = 1
BattlePass.NAME = "Saison 1 — Premier Écho"
BattlePass.TIERS = 50
BattlePass.XP_PER_TIER = 800

export type Reward = { coins: number?, case: string?, skin: number? }

-- skins exclusifs : palier → id (ligne gratuite / payante)
local FREE_SKINS = { [12] = 1000, [36] = 1001 }
local PAID_SKINS = { [1] = 1002, [15] = 1003, [30] = 1004, [50] = 1005 }
local FREE_CASES = { [10] = "armes", [20] = "perso", [30] = "armes", [40] = "mixte", [50] = "perso" }
local PAID_CASES = { [5] = "armes", [10] = "perso", [20] = "mixte", [25] = "couteaux", [35] = "mixte", [40] = "perso", [45] = "couteaux" }

-- récompense d'un palier ; track : "f" (gratuite) ou "p" (payante)
function BattlePass.reward(track: string, tier: number): Reward?
	if tier < 1 or tier > BattlePass.TIERS then
		return nil
	end
	if track == "f" then
		if FREE_SKINS[tier] then
			return { skin = FREE_SKINS[tier] }
		elseif FREE_CASES[tier] then
			return { case = FREE_CASES[tier] }
		elseif tier % 2 == 0 then
			return { coins = 60 }
		end
		return nil -- palier impair sans rien en gratuit
	end
	if PAID_SKINS[tier] then
		return { skin = PAID_SKINS[tier] }
	elseif PAID_CASES[tier] then
		return { case = PAID_CASES[tier] }
	end
	return { coins = if tier % 3 == 0 then 200 else 100 }
end

local function state(p: any): any
	p.bp = p.bp or {}
	local key = tostring(BattlePass.SEASON)
	p.bp[key] = p.bp[key] or { xp = 0, got = {} }
	local s = p.bp[key]
	s.xp = s.xp or 0
	s.got = s.got or {}
	return s
end
BattlePass.state = state

-- palier atteint (0 à 50)
function BattlePass.tier(p: any): number
	return math.min(BattlePass.TIERS, math.floor(state(p).xp / BattlePass.XP_PER_TIER))
end

-- progression vers le palier suivant (0 à 1)
function BattlePass.progress(p: any): number
	if BattlePass.tier(p) >= BattlePass.TIERS then
		return 1
	end
	return (state(p).xp % BattlePass.XP_PER_TIER) / BattlePass.XP_PER_TIER
end

function BattlePass.addXp(p: any, xp: number)
	local s = state(p)
	s.xp += math.max(0, math.floor(xp))
end

-- peut-on réclamer ce palier ? (rend nil si oui, sinon la raison)
function BattlePass.why(p: any, track: string, tier: number): string?
	local s = state(p)
	if not BattlePass.reward(track, tier) then
		return "Rien à ce palier."
	elseif tier > BattlePass.tier(p) then
		return "Palier pas encore atteint."
	elseif track == "p" and not s.paid then
		return "Ligne payante verrouillée."
	elseif s.got[track .. tier] then
		return "Déjà réclamé."
	end
	return nil
end

-- réclame un palier : rend la récompense (à accorder par l'appelant) ou nil et la raison
function BattlePass.claim(p: any, track: string, tier: number): (Reward?, string?)
	local why = BattlePass.why(p, track, tier)
	if why then
		return nil, why
	end
	state(p).got[track .. tier] = true
	return BattlePass.reward(track, tier), nil
end

return BattlePass

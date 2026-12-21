--!strict
-- Règles de dégâts du web (src/game.js : fire, explode ; src/config.js : falloff ; src/server.js : damage) :
-- dégâts d'une balle selon l'arme, sa rareté, la distance et la tête ; rayon qui chauffe ; bouclier avant les PV.
local Config = require("../Data/Config") :: any

local Combat = {}

-- baisse des dégâts au-delà de la moitié de la portée (jusqu'à 55 %)
function Combat.falloff(W: any, d: number): number
	local half = W.range * 0.5
	if d <= half then
		return 1
	end
	return math.max(0.55, 1 - 0.45 * (d - half) / half)
end

-- multiplicateur du fusil laser selon la chauffe (0 → 1,5)
function Combat.beamMult(W: any, heat: number): number
	if not W.beam then
		return 1
	end
	return 1 + (W.ramp - 1) * math.min(1, heat / 1.5)
end

-- dégâts d'un projectile (ou d'un plomb) : d en mètres
function Combat.bullet(key: string, rar: number, d: number, head: boolean, heat: number?): number
	local W = Config.WEAPONS[key]
	local mult = Config.RARITY[math.clamp(rar, 0, 3) + 1].mult
	return W.dmg * mult * Combat.falloff(W, d) * (if head then W.head else 1) * Combat.beamMult(W, heat or 0)
end

-- dégâts d'une explosion à la distance d (m) du centre, rayon r : 100 % au centre, 40 % au bord
function Combat.splash(dmg: number, d: number, r: number): number
	if d > r then
		return 0
	end
	return dmg * (1 - (d / r) * 0.6)
end

-- Le bouclier encaisse d'abord, puis les PV. Rend (pv, bouclier, dégâts réellement pris)
function Combat.hurt(hp: number, sh: number, amt: number): (number, number, number)
	local onShield = math.min(sh, amt)
	sh -= onShield
	local onHp = math.min(hp, amt - onShield)
	hp -= onHp
	return hp, sh, onShield + onHp
end

-- Soin ou bouclier rendu par un objet
function Combat.heal(key: string, hp: number, sh: number, shMax: number): (number, number)
	local it = Config.ITEMS[key]
	if it.kind == "heal" then
		return math.min(Config.P.maxHp, hp + it.hp), sh
	elseif it.kind == "shield" then
		return hp, math.min(shMax, sh + it.sh)
	end
	return hp, sh
end

-- écart du tir (radians) : visée, déplacement, en l'air, échauffement
function Combat.spread(W: any, ads: number, moving: boolean, grounded: boolean, bloom: number): number
	local base = W.hip + (W.ads - W.hip) * ads
	return base * (if moving then 1.4 else 1) * (if grounded then 1 else 2) + bloom
end

return Combat

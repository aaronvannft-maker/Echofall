--!strict
-- Décisions des bots, portées du serveur web (src/server.js : table BOT, botFire) :
-- valeur d'un réglage selon le niveau (0 Recrue → 4 Maître), précision d'un tir, intérêt d'un objet au sol.
local Config = require("../Data/Config") :: any
local Inventory = require("./Inventory")

local BotLogic = {}

local BOT: { [string]: { number } } = {
	see = { 34, 48, 60, 70, 78 }, -- distance de repérage (m)
	fire = { 24, 36, 46, 55, 60 }, -- distance de tir max (m), x1.5 avec lunette
	fov = { 0.5, 0.5, 0.34, 0.26, 0.17 }, -- cône de vision (cosinus du demi-angle)
	hear = { 6, 8, 10, 12, 15 }, -- sentis dans le dos à cette distance
	react = { 1.0, 0.7, 0.45, 0.32, 0.22 },
	turn = { 3, 4.5, 6, 7.5, 9.5 },
	acc = { 0.09, 0.16, 0.22, 0.27, 0.33 },
	head = { 0.04, 0.06, 0.08, 0.1, 0.14 },
}
BotLogic.BOT = BOT

-- réglage k pour un niveau fractionnaire (interpolation entre deux niveaux)
function BotLogic.bv(k: string, lvl: number): number
	local A = BOT[k]
	local i = math.clamp(math.floor(lvl), 0, #A - 2)
	local f = math.clamp(lvl - i, 0, 1)
	return A[i + 1] + (A[i + 2] - A[i + 1]) * f
end

-- distance de tir d'un bot avec cette arme (m)
function BotLogic.fireRange(key: string, lvl: number): number
	local W = Config.WEAPONS[key]
	if W.melee then
		return W.range + 0.6
	end
	local base = BotLogic.bv("fire", lvl) * (if (W.zoom or 1) >= 2.5 then 1.5 else 1)
	return math.min(base, W.range * 1.2)
end

export type Shot = { d: number, range: number, engaged: number, speed: number, gliding: boolean, crouch: boolean }

-- probabilité qu'une balle (ou un plomb) touche
function BotLogic.accuracy(key: string, lvl: number, s: Shot): number
	local W = Config.WEAPONS[key]
	if W.melee then
		return ({ 0.3, 0.4, 0.5, 0.55, 0.55 })[math.clamp(math.floor(lvl), 0, 4) + 1]
	end
	local acc = BotLogic.bv("acc", lvl)
	acc *= math.clamp(1.15 - 0.9 * s.d / s.range, 0.15, 1) -- de loin, ça rate beaucoup
	acc *= 0.35 + 0.65 * math.clamp(s.engaged / 1.5, 0, 1) -- premières balles imprécises
	if s.speed > 6.5 then
		acc *= 0.7
	elseif s.speed > 4 then
		acc *= 0.85
	end
	if s.gliding then
		acc *= 0.6
	end
	if s.crouch then
		acc *= 0.9
	end
	if W.pellets then
		acc *= 1.8
	end
	if key == "orage" then
		acc *= 1.2
	end
	return math.min(acc, 0.95)
end

-- intérêt d'un objet au sol pour ce bot (0 : inutile)
function BotLogic.want(inv: Inventory.Inv, it: Inventory.Item): number
	if not Inventory.canTake(inv, it) then
		return 0
	end
	if it.k == "w" then
		local a, b = inv.slots[1], inv.slots[2]
		if not a or not b then
			return 10 + it.rar
		end
		if Inventory.fuses(inv, it) then
			return 8 + it.rar
		end
		local worst = math.min(a.rar, b.rar)
		return if it.rar > worst then 5 + it.rar else 0
	elseif it.k == "a" then
		for _, s in inv.slots do
			if s and Config.WEAPONS[s.key].ammo == it.key and (inv.ammo[it.key] or 0) < Config.WEAPONS[s.key].mag * 3 then
				return 4
			end
		end
		return 0
	elseif it.k == "r" then
		return if it.rar > inv.armor then 6 + it.rar else 0
	end
	local def = Config.ITEMS[it.key]
	if not def then
		return 0
	end
	return if (inv.items[it.key] or 0) < def.max then (if def.kind == "throw" then 1 else 3) else 0
end

return BotLogic

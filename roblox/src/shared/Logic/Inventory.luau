--!strict
-- Inventaire d'un combattant, mêmes règles que le web (src/game.js : applyLoot, canTake, startReload, finishReload) :
-- deux emplacements d'arme + les poings, munitions par type, objets (soins, bouclier, grenades), une plaque d'armure.
-- Ramasser une arme identique de même rareté la fusionne (rareté +1). Le serveur tient l'inventaire, le client l'affiche.
local Config = require("../Data/Config") :: any
local Loot = require("./Loot")

export type Item = Loot.Item
export type Slot = { key: string, rar: number, mag: number }
export type Inv = {
	slots: { Slot | false }, -- deux emplacements, false = vide
	active: number, -- 1, 2, ou 3 pour les poings
	ammo: { [string]: number },
	items: { [string]: number },
	armor: number, -- rareté de la plaque, -1 sans plaque
}
-- ce qu'un ramassage a produit : objets à reposer au sol, fusion, nouvelle plaque, rechargement conseillé
export type Result = { drops: { Item }, fused: number?, armor: number?, reload: boolean, took: boolean }

local Inventory = {}
Inventory.FISTS = 3

function Inventory.new(): Inv
	local ammo, items = {}, {}
	for _, k in Config.AMMO_KEYS do
		ammo[k] = 0
	end
	for _, k in Config.ITEM_KEYS do
		items[k] = 0
	end
	return { slots = { false, false }, active = Inventory.FISTS, ammo = ammo, items = items, armor = -1 }
end

function Inventory.weapon(inv: Inv): Slot?
	local s = inv.slots[inv.active]
	return if s then s else nil
end

function Inventory.activeKey(inv: Inv): string
	local s = Inventory.weapon(inv)
	return if s then s.key else "fists"
end

function Inventory.shieldMax(inv: Inv): number
	return if inv.armor >= 0 then Config.ARMOR_MAX[inv.armor + 1] else 0
end

-- l'arme ramassée fusionnerait-elle avec une arme portée ?
function Inventory.fuses(inv: Inv, l: Item): boolean
	if l.k ~= "w" or l.rar >= 3 then
		return false
	end
	for _, s in inv.slots do
		if s and s.key == l.key and s.rar == l.rar then
			return true
		end
	end
	return false
end

-- peut-on ramasser cet objet (munitions et objets pleins, plaque pas meilleure : non)
function Inventory.canTake(inv: Inv, l: Item): boolean
	if l.k == "a" then
		return inv.ammo[l.key] < Config.AMMO[l.key].max
	elseif l.k == "i" then
		return inv.items[l.key] < Config.ITEMS[l.key].max
	elseif l.k == "r" then
		return l.rar > inv.armor
	end
	return true
end

function Inventory.switch(inv: Inv, i: number): boolean
	if i ~= Inventory.FISTS and not inv.slots[i] then
		return false
	end
	if inv.active == i then
		return false
	end
	inv.active = i
	return true
end

function Inventory.take(inv: Inv, l: Item): Result
	local res: Result = { drops = {}, reload = false, took = true }
	if l.k == "w" then
		for _, s in inv.slots do
			if s and s.key == l.key and s.rar == l.rar and l.rar < 3 then
				s.rar += 1
				res.fused = s.rar
				return res
			end
		end
		local nw: Slot = { key = l.key, rar = l.rar, mag = 0 }
		local empty = if not inv.slots[1] then 1 elseif not inv.slots[2] then 2 else 0
		if empty > 0 then
			inv.slots[empty] = nw
			if inv.active == Inventory.FISTS or not inv.slots[inv.active] then
				inv.active = empty
			end
		else
			local idx = if inv.active == Inventory.FISTS then 1 else inv.active
			local old = inv.slots[idx] :: Slot
			local Wo = Config.WEAPONS[old.key]
			if Wo.ammo and old.mag > 0 then
				inv.ammo[Wo.ammo] = math.min(Config.AMMO[Wo.ammo].max, inv.ammo[Wo.ammo] + old.mag * (Wo.ammoPer or 1))
			end
			table.insert(res.drops, { k = "w", key = old.key, rar = old.rar, n = 1 })
			inv.slots[idx] = nw
			inv.active = idx
		end
		local W = Config.WEAPONS[l.key]
		res.reload = Inventory.weapon(inv) == nw and W.ammo ~= nil and inv.ammo[W.ammo] > 0
	elseif l.k == "a" then
		local cur = inv.ammo[l.key]
		local add = math.min(l.n, Config.AMMO[l.key].max - cur)
		inv.ammo[l.key] = cur + add
		if l.n - add > 0 then
			table.insert(res.drops, { k = "a", key = l.key, rar = 0, n = l.n - add })
		end
		local w = Inventory.weapon(inv)
		res.reload = w ~= nil and Config.WEAPONS[w.key].ammo == l.key and w.mag == 0
	elseif l.k == "i" then
		local cur = inv.items[l.key]
		local add = math.min(l.n, Config.ITEMS[l.key].max - cur)
		inv.items[l.key] = cur + add
		if l.n - add > 0 then
			table.insert(res.drops, { k = "i", key = l.key, rar = l.rar, n = l.n - add })
		end
	elseif l.k == "r" then
		if l.rar > inv.armor then
			if inv.armor >= 0 then
				table.insert(res.drops, { k = "r", key = "plaque", rar = inv.armor, n = 1 })
			end
			inv.armor = l.rar
			res.armor = l.rar
		else
			res.took = false
			table.insert(res.drops, l)
		end
	end
	return res
end

-- Rechargement possible ? (sinon la raison : "plein", "vide" ou "poings")
function Inventory.canReload(inv: Inv): (boolean, string?)
	local w = Inventory.weapon(inv)
	if not w then
		return false, "poings"
	end
	local W = Config.WEAPONS[w.key]
	if w.mag >= W.mag then
		return false, "plein"
	end
	if inv.ammo[W.ammo] < (W.ammoPer or 1) then
		return false, "vide"
	end
	return true, nil
end

function Inventory.finishReload(inv: Inv)
	local w = Inventory.weapon(inv)
	if not w then
		return
	end
	local W = Config.WEAPONS[w.key]
	local per = W.ammoPer or 1
	local can = math.min(W.mag - w.mag, math.floor(inv.ammo[W.ammo] / per))
	w.mag += can
	inv.ammo[W.ammo] -= can * per
end

-- Lâcher depuis l'écran d'inventaire, comme le web (renderInv, data-drop) : kind "w" = l'arme de
-- l'emplacement i (son chargeur retourne aux munitions), "a" = un paquet de munitions key, "i" = un objet key.
-- Rend ce qui tombe au sol, nil si rien à lâcher.
function Inventory.drop(inv: Inv, kind: string, arg: any): Item?
	if kind == "w" and (arg == 1 or arg == 2) then
		local s = inv.slots[arg]
		if not s then
			return nil
		end
		local W = Config.WEAPONS[s.key]
		if W.ammo and s.mag > 0 then
			inv.ammo[W.ammo] = math.min(Config.AMMO[W.ammo].max, inv.ammo[W.ammo] + s.mag * (W.ammoPer or 1))
		end
		inv.slots[arg] = false
		if inv.active == arg then
			inv.active = if inv.slots[3 - arg] then 3 - arg else Inventory.FISTS
		end
		return { k = "w", key = s.key, rar = s.rar, n = 1 }
	elseif kind == "a" and type(arg) == "string" and Config.AMMO[arg] and (inv.ammo[arg] or 0) > 0 then
		local n = math.min(inv.ammo[arg], Config.AMMO[arg].pack)
		inv.ammo[arg] -= n
		return { k = "a", key = arg, rar = 0, n = n }
	elseif kind == "i" and type(arg) == "string" and Config.ITEMS[arg] and (inv.items[arg] or 0) > 0 then
		inv.items[arg] -= 1
		return { k = "i", key = arg, rar = 1, n = 1 }
	end
	return nil
end

-- Tout ce que l'on porte, à lâcher au sol à la mort (armes avec leur chargeur rendu en munitions)
function Inventory.all(inv: Inv): { Item }
	local out: { Item } = {}
	local ammo = table.clone(inv.ammo)
	for _, s in inv.slots do
		if s then
			table.insert(out, { k = "w", key = s.key, rar = s.rar, n = 1 })
			local W = Config.WEAPONS[s.key]
			if W.ammo and s.mag > 0 then
				ammo[W.ammo] += s.mag * (W.ammoPer or 1)
			end
		end
	end
	for _, k in Config.AMMO_KEYS do
		if ammo[k] > 0 then
			table.insert(out, { k = "a", key = k, rar = 0, n = ammo[k] })
		end
	end
	for _, k in Config.ITEM_KEYS do
		if inv.items[k] > 0 then
			table.insert(out, { k = "i", key = k, rar = 1, n = inv.items[k] })
		end
	end
	if inv.armor >= 0 then
		table.insert(out, { k = "r", key = "plaque", rar = inv.armor, n = 1 })
	end
	return out
end

-- Soin ou bouclier : le meilleur objet à utiliser (même choix que le web : kit si PV bas, batterie si bouclier bas)
function Inventory.bestUse(inv: Inv, kind: string, hp: number, sh: number): string
	local it = inv.items
	if kind == "heal" then
		return if hp < 45 and it.kit > 0 then "kit" elseif it.pansement > 0 then "pansement" elseif it.kit > 0 then "kit" else "pansement"
	end
	local shMax = Inventory.shieldMax(inv)
	return if sh < shMax * 0.4 and it.batterie > 0 then "batterie" elseif it.cellule > 0 then "cellule" elseif it.batterie > 0 then "batterie" else "cellule"
end

-- Un soin est-il utile maintenant ? (sinon la raison, clé de traduction)
function Inventory.canUse(inv: Inv, key: string, hp: number, sh: number): (boolean, string?)
	local it = Config.ITEMS[key]
	if not it then
		return false, "err_?"
	end
	if inv.items[key] <= 0 then
		return false, "u_none"
	end
	if it.kind == "heal" and hp >= 100 then
		return false, "u_hpfull"
	end
	if it.kind == "shield" then
		local m = Inventory.shieldMax(inv)
		if m <= 0 then
			return false, "u_noplate"
		end
		if sh >= m then
			return false, "u_shfull"
		end
	end
	return true, nil
end

return Inventory

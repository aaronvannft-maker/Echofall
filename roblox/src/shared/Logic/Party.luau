--!strict
-- Groupes d'amis du salon. Chaque joueur arrive chef de son propre groupe, avec un code à 5 caractères
-- à partager ; il peut rejoindre un autre groupe (code, invitation, « Rejoindre » sur le profil d'un ami).
-- Le chef expulse ; quitter ou être expulsé redonne un groupe solo. Si le chef s'en va, le plus ancien
-- membre restant devient chef.
-- Logique pure (aucun service Roblox) : testée avec Lune, utilisée par server/Lobby/PartyService.

local LobbyCfg = require("./LobbyCfg")

local Party = {}

Party.MAX = 8
-- mêmes caractères que les codes de salon du web (sans 0/O, 1/I/L, faciles à dicter)
Party.CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"
Party.CODE_LEN = 5

export type Group = { code: string, leader: number, members: { number }, wantLeader: number?, cfg: LobbyCfg.Cfg, ready: { [number]: boolean } }
-- cfg : réglages du salon choisis par le chef (Logic/LobbyCfg) ; ready : membres qui ont appuyé sur PRÊT
export type Registry = {
	byCode: { [string]: Group },
	of: { [number]: Group },
	newCode: () -> string,
}

-- code au hasard (rnd renvoie un nombre dans [0, 1[)
function Party.makeCode(rnd: () -> number): string
	local s = {}
	for i = 1, Party.CODE_LEN do
		local k = math.floor(rnd() * #Party.CODE_CHARS) + 1
		s[i] = string.sub(Party.CODE_CHARS, k, k)
	end
	return table.concat(s)
end

-- code saisi par un joueur → code valide, ou nil (majuscules, espaces et tirets ignorés)
function Party.normalize(s: string): string?
	local c = string.upper((string.gsub(s, "[%s%-]", "")))
	if #c ~= Party.CODE_LEN then
		return nil
	end
	for i = 1, #c do
		if not string.find(Party.CODE_CHARS, string.sub(c, i, i), 1, true) then
			return nil
		end
	end
	return c
end

function Party.registry(newCode: () -> string): Registry
	return { byCode = {}, of = {}, newCode = newCode }
end

local function freshCode(R: Registry): string
	for _ = 1, 50 do
		local c = R.newCode()
		if not R.byCode[c] then
			return c
		end
	end
	error("plus de code de groupe libre")
end

local function detach(R: Registry, uid: number): Group?
	local g = R.of[uid]
	if not g then
		return nil
	end
	R.of[uid] = nil
	g.ready[uid] = nil
	local i = table.find(g.members, uid)
	if i then
		table.remove(g.members, i)
	end
	if #g.members == 0 then
		R.byCode[g.code] = nil
	elseif g.leader == uid then
		g.leader = g.members[1]
	end
	return g
end

local function create(R: Registry, uid: number, code: string?): Group
	local g: Group = { code = code or freshCode(R), leader = uid, members = { uid }, cfg = LobbyCfg.defaults(), ready = {} }
	R.byCode[g.code] = g
	R.of[uid] = g
	return g
end

-- Arrivée sur le serveur : groupe solo. Renvoie le groupe.
function Party.add(R: Registry, uid: number): Group
	detach(R, uid)
	return create(R, uid)
end

-- Départ du serveur. Renvoie l'ancien groupe s'il reste des membres à prévenir.
function Party.remove(R: Registry, uid: number): Group?
	local g = detach(R, uid)
	return if g and #g.members > 0 then g else nil
end

-- Rejoindre le groupe d'un code. Erreurs : "introuvable", "deja", "plein".
-- Renvoie aussi l'ancien groupe du joueur s'il reste des membres à prévenir.
function Party.join(R: Registry, uid: number, code: string): (boolean, string?, Group?)
	local g = R.byCode[code]
	if not g then
		return false, "introuvable", nil
	end
	if R.of[uid] == g then
		return false, "deja", nil
	end
	if #g.members >= Party.MAX then
		return false, "plein", nil
	end
	local old = detach(R, uid)
	table.insert(g.members, uid)
	R.of[uid] = g
	return true, nil, if old and #old.members > 0 then old else nil
end

-- Le chef expulse un membre, qui repart avec un groupe solo. Erreurs : "pas_chef", "pas_membre".
-- Renvoie le nouveau groupe solo de l'expulsé.
function Party.kick(R: Registry, leader: number, target: number): (boolean, string?, Group?)
	local g = R.of[leader]
	if not g or g.leader ~= leader then
		return false, "pas_chef", nil
	end
	if target == leader or R.of[target] ~= g then
		return false, "pas_membre", nil
	end
	detach(R, target)
	return true, nil, create(R, target)
end

-- Quitter son groupe pour un groupe solo. Renvoie (nouveau groupe, ancien groupe à prévenir ou nil).
function Party.leave(R: Registry, uid: number): (Group, Group?)
	local old = detach(R, uid)
	return create(R, uid), if old and #old.members > 0 then old else nil
end

-- Retour d'une partie : le groupe se reforme avec son code (sans limite de place, il était déjà complet),
-- et son chef reprend la tête dès qu'il arrive.
function Party.restore(R: Registry, uid: number, code: string, leader: number, cfg: any?): Group
	detach(R, uid)
	local g = R.byCode[code]
	if not g then
		g = create(R, uid, code)
		g.wantLeader = leader
		g.cfg = LobbyCfg.clean(cfg)
	else
		table.insert(g.members, uid)
		R.of[uid] = g
	end
	if uid == g.wantLeader then
		g.leader = uid
		g.wantLeader = nil
	end
	return g
end

-- Le code est déjà pris sur un autre serveur : le groupe en reçoit un nouveau. Renvoie le nouveau code.
function Party.recode(R: Registry, g: Group): string
	R.byCode[g.code] = nil
	g.code = freshCode(R)
	R.byCode[g.code] = g
	return g.code
end

-- PRÊT : un membre se déclare prêt (ou ne l'est plus). Renvoie true si tout le groupe est prêt.
function Party.setReady(R: Registry, uid: number, on: boolean): boolean
	local g = R.of[uid]
	if not g then
		return false
	end
	g.ready[uid] = if on then true else nil
	return Party.allReady(g)
end

function Party.allReady(g: Group): boolean
	for _, m in g.members do
		if not g.ready[m] then
			return false
		end
	end
	return #g.members > 0
end

-- Un joueur peut-il lancer la partie ? (seul le chef)
function Party.isLeader(R: Registry, uid: number): boolean
	local g = R.of[uid]
	return g ~= nil and g.leader == uid
end

return Party

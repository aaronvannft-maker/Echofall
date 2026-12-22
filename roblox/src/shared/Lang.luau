--!strict
-- Textes de l'interface en français et en anglais. La langue suit celle du joueur sur Roblox
-- (français si sa langue commence par « fr », anglais sinon).
local LocalizationService = game:GetService("LocalizationService")

local FR: { [string]: string } = {
	party_title = "TON GROUPE",
	party_count = "%s / %s",
	code_label = "CODE À PARTAGER",
	invite = "INVITER DES AMIS",
	join = "REJOINDRE",
	join_ph = "Code d'un groupe",
	ok = "OK",
	leave = "QUITTER LE GROUPE",
	play = "JOUER",
	mode_br = "PARTIE RAPIDE",
	mode_ranked = "CLASSÉ",
	mode_arena = "ARÈNE",
	ar_size = "%dv%d",
	ar_rounds = "Au meilleur de %d manche(s)",
	mode_sandbox = "BAC À SABLE",
	sb_bots = "Bots",
	sb_nobots = "Sans",
	sb_creative = "Mode créatif (armes et véhicules à volonté)",
	sb_no = "Non",
	sb_yes = "Oui",
	sb_hint = "On réapparaît 4 s après chaque élimination. Pas de Chute, pas de fin.",
	err_recherche = "Annule la recherche pour changer de mode.",
	wait_leader = "Le chef lance la partie…",
	you = "toi",
	leader = "CHEF",
	invite_prompt = "Rejoins mon groupe sur ECHOFALL !",
	invite_off = "Les invitations ne sont pas disponibles sur ce compte.",
	t_joined = "%s a rejoint le groupe",
	t_left = "%s a quitté le groupe",
	t_kicked = "Tu as été expulsé du groupe",
	t_kicked_other = "%s a été expulsé du groupe",
	t_leader = "%s est le nouveau chef",
	t_moving = "Connexion au groupe…",
	t_launch = "Lancement de la partie…",
	t_search = "Recherche d'une partie avec d'autres joueurs…",
	searching = "RECHERCHE… %d s",
	err_introuvable = "Aucun groupe avec ce code.",
	err_plein = "Ce groupe est plein.",
	err_deja = "Tu es déjà dans ce groupe.",
	err_code = "Un code fait 5 caractères.",
	err_pas_chef = "Seul le chef peut faire ça.",
	err_pas_membre = "Ce joueur n'est pas dans ton groupe.",
	err_studio = "Les téléportations ne marchent pas dans Studio : teste sur Roblox.",
	err_teleport = "Impossible de rejoindre ce serveur, réessaie.",
	err_lent = "Doucement ! Réessaie dans un instant.",
	["err_?"] = "Action impossible.",
}

local EN: { [string]: string } = {
	party_title = "YOUR PARTY",
	party_count = "%s / %s",
	code_label = "CODE TO SHARE",
	invite = "INVITE FRIENDS",
	join = "JOIN",
	join_ph = "Party code",
	ok = "OK",
	leave = "LEAVE PARTY",
	play = "PLAY",
	mode_br = "QUICK PLAY",
	mode_ranked = "RANKED",
	mode_arena = "ARENA",
	ar_size = "%dv%d",
	ar_rounds = "Best of %d round(s)",
	mode_sandbox = "SANDBOX",
	sb_bots = "Bots",
	sb_nobots = "None",
	sb_creative = "Creative mode (unlimited weapons and vehicles)",
	sb_no = "No",
	sb_yes = "Yes",
	sb_hint = "You respawn 4 s after each elimination. No Fall, no end.",
	err_recherche = "Cancel the search to change mode.",
	wait_leader = "Waiting for the leader…",
	you = "you",
	leader = "LEADER",
	invite_prompt = "Join my party in ECHOFALL!",
	invite_off = "Invites aren't available on this account.",
	t_joined = "%s joined the party",
	t_left = "%s left the party",
	t_kicked = "You were removed from the party",
	t_kicked_other = "%s was removed from the party",
	t_leader = "%s is the new leader",
	t_moving = "Joining the party…",
	t_launch = "Starting the match…",
	t_search = "Looking for a match with other players…",
	searching = "SEARCHING… %d s",
	err_introuvable = "No party with this code.",
	err_plein = "This party is full.",
	err_deja = "You're already in this party.",
	err_code = "Codes are 5 characters long.",
	err_pas_chef = "Only the leader can do that.",
	err_pas_membre = "This player isn't in your party.",
	err_studio = "Teleports don't work in Studio: test on Roblox.",
	err_teleport = "Couldn't join that server, try again.",
	err_lent = "Easy! Try again in a moment.",
	["err_?"] = "Can't do that.",
}

for _, pack in { require("./LangMatch"), require("./LangLocker"), require("./LangSettings"), require("./LangLobby"), require("./LangHelp") } do
	for k, v in pack.FR do
		FR[k] = v
	end
	for k, v in pack.EN do
		EN[k] = v
	end
end

local Lang = {}

local function pick(): { [string]: string }
	local id = string.lower(LocalizationService.RobloxLocaleId)
	return if string.sub(id, 1, 2) == "fr" then FR else EN
end
local current = pick()
-- langue choisie : "fr" ou "en"
Lang.lang = if current == FR then "fr" else "en"

-- texte d'une clé, avec ses arguments ; une clé inconnue s'affiche telle quelle
function Lang.t(key: string, ...: any): string
	local s = current[key] or FR[key] or key
	return if select("#", ...) > 0 then string.format(s, ...) else s
end

function Lang.has(key: string): boolean
	return current[key] ~= nil
end

-- noms affichés : arme, rareté, objet ramassable
function Lang.weapon(key: string): string
	return Lang.t("w_" .. key)
end

function Lang.rarity(r: number): string
	return Lang.t("r" .. tostring(r))
end

function Lang.item(k: string, key: string, rar: number, n: number): string
	if k == "w" then
		return Lang.weapon(key) .. " · " .. Lang.rarity(rar)
	elseif k == "a" then
		return Lang.t("a_" .. key) .. " ×" .. tostring(n)
	elseif k == "r" then
		return Lang.t("plate", Lang.rarity(rar))
	end
	return Lang.t("i_" .. key) .. (if n > 1 then " ×" .. tostring(n) else "")
end

return Lang

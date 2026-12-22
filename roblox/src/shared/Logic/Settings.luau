--!strict
-- Paramètres du joueur, repris du web (src/settings.js : DEFAULTS, DEFAULT_BINDS, DEFAULT_PAD) pour ce qui
-- a un sens sur Roblox : champ de vision, visée maintenue ou basculée, accroupi et course en bascule,
-- ombres et effets, compteur d'images, volumes, viseur (forme, couleur, taille), boutons tactiles, touches
-- du clavier et de la manette. La sensibilité de la souris reste celle du menu Roblox (Échap).
-- Sauvegardés dans le profil : clean() n'accepte que des valeurs connues et bornées.

export type Values = { [string]: any }

local Settings = {}

-- valeurs numériques : { min, max, pas, défaut }
Settings.NUM = ({
	fov = { 60, 100, 5, 70 },
	master = { 0, 1, 0.1, 0.8 },
	sfx = { 0, 1, 0.1, 1 },
	music = { 0, 1, 0.1, 0.35 },
	crossSize = { 0.6, 2, 0.2, 1 },
	touchOpacity = { 0.2, 1, 0.05, 0.55 },
	buttonSize = { 0.7, 1.5, 0.1, 1 },
} :: any) :: { [string]: { number } }
Settings.BOOL = ({
	adsHold = true,
	crouchToggle = false,
	sprintToggle = false,
	autoSprint = false,
	shadows = true,
	effects = true,
	showFps = false,
	reduceMotion = false,
} :: any) :: { [string]: boolean }
-- choix dans une liste (le premier est la valeur par défaut)
Settings.CHOICE = ({
	crosshair = { "cross", "dot", "circle", "none" },
	crossColor = { "#ffffff", "#7af0ff", "#7dff8a", "#ffcf3d", "#ff5c74", "#ff7ae0" },
	-- couleur du joueur (PLAYER_COLORS du web) : pastilles du menu principal, étiquette de nom au salon
	pcolor = { "#5ef2ff", "#ff6b8b", "#ffd166", "#7cff9b", "#b388ff", "#ff9f43", "#4dabf7", "#f783ac", "#a9e34b", "#e599f7", "#63e6be", "#ffa8a8" },
} :: any) :: { [string]: { string } }

-- touches du clavier par défaut (noms d'Enum.KeyCode), comme DEFAULT_BINDS du web ; les déplacements
-- (ZQSD/WASD) et la souris (tir, visée, marquage) restent ceux de Roblox
Settings.KEYS = ({
	reload = "R",
	interact = "E",
	slot1 = "One",
	slot2 = "Two",
	slot3 = "Three",
	swap = "X",
	heal1 = "Four",
	heal2 = "Five",
	shield1 = "Six",
	shield2 = "Seven",
	grenade = "G",
	smoke = "T",
	jump = "Space",
	crouch = "C",
	sprint = "LeftShift",
	grapple = "F",
	pulse = "Q",
	inspect = "Y",
	map = "M",
	inventory = "Tab",
	emote = "V",
	creative = "B",
	settings = "P",
} :: any) :: { [string]: string }
Settings.KEY_GROUPS = {
	{ "grp_move", { "jump", "crouch", "sprint" } },
	{ "grp_combat", { "reload", "slot1", "slot2", "slot3", "swap", "grenade", "smoke", "inspect" } },
	{ "grp_actions", { "interact", "grapple", "pulse" } },
	{ "grp_heal", { "heal1", "heal2", "shield1", "shield2" } },
	{ "grp_ui", { "map", "inventory", "emote", "creative", "settings" } },
}
-- manette (disposition standard du web, DEFAULT_PAD) : padAction = ramasser sinon recharger,
-- padPing = marquer (appui long : émotes), padInv = inventaire (appui long : menu créatif)
Settings.PAD = ({
	fire = "ButtonR2",
	ads = "ButtonL2",
	padAction = "ButtonX",
	swap = "ButtonY",
	grenade = "ButtonR1",
	jump = "ButtonA",
	crouch = "ButtonB",
	healBest = "DPadUp",
	shieldBest = "DPadDown",
	map = "ButtonSelect",
	grapple = "ButtonL1",
	sprint = "ButtonL3",
	pulse = "ButtonR3",
	padPing = "DPadLeft",
	padInv = "DPadRight",
} :: any) :: { [string]: string }
Settings.PAD_GROUPS = {
	{ "grp_move", { "jump", "crouch", "sprint" } },
	{ "grp_combat", { "fire", "ads", "padAction", "swap", "grenade" } },
	{ "grp_actions", { "grapple", "pulse", "padPing" } },
	{ "grp_heal", { "healBest", "shieldBest" } },
	{ "grp_ui", { "map", "padInv" } },
}

local function round(v: number, step: number): number
	return math.floor(v / step + 0.5) * step
end

-- nom de touche plausible (lettres et chiffres, comme les noms d'Enum.KeyCode)
local function keyName(v: any): boolean
	return type(v) == "string" and #v <= 24 and string.match(v, "^%a%w*$") ~= nil
end

-- remplacements de touches valides : seulement des actions connues, des noms de touches plausibles,
-- et rien d'identique au réglage par défaut
local function cleanBinds(raw: any, defaults: { [string]: string }): { [string]: string }
	local out = {}
	if type(raw) ~= "table" then
		return out
	end
	for action, key in raw do
		if type(action) == "string" and defaults[action] and keyName(key) and key ~= defaults[action] then
			out[action] = key
		end
	end
	return out
end

function Settings.defaults(): Values
	return Settings.clean(nil)
end

-- copie propre de réglages reçus (profil, client) : tout ce qui manque ou sort des bornes prend le défaut
function Settings.clean(raw: any): Values
	local r = if type(raw) == "table" then raw else {}
	local out: Values = {}
	for k, spec in Settings.NUM do
		local v = r[k]
		out[k] = if type(v) == "number" and v == v then math.clamp(round(v, spec[3]), spec[1], spec[2]) else spec[4]
	end
	for k, def in Settings.BOOL do
		out[k] = if type(r[k]) == "boolean" then r[k] else def
	end
	for k, list in Settings.CHOICE do
		out[k] = if table.find(list, r[k]) then r[k] else list[1]
	end
	out.binds = cleanBinds(r.binds, Settings.KEYS)
	out.padBinds = cleanBinds(r.padBinds, Settings.PAD)
	return out
end

-- valeur suivante (dir = 1) ou précédente (dir = -1) d'un réglage numérique ou d'une liste
function Settings.step(k: string, v: any, dir: number): any
	local spec = Settings.NUM[k]
	if spec then
		return math.clamp(round(v + dir * spec[3], spec[3]), spec[1], spec[2])
	end
	local list = Settings.CHOICE[k]
	if list then
		local i = table.find(list, v) or 1
		return list[(i - 1 + dir) % #list + 1]
	end
	return v
end

-- touche effective de chaque action (défaut, sauf remplacement)
function Settings.effective(defaults: { [string]: string }, binds: { [string]: string }): { [string]: string }
	local out = {}
	for action, key in defaults do
		out[action] = binds[action] or key
	end
	return out
end

-- action → touche devient touche → action (pour lire les entrées)
function Settings.keymap(defaults: { [string]: string }, binds: { [string]: string }): { [string]: string }
	local out = {}
	for action, key in Settings.effective(defaults, binds) do
		out[key] = action
	end
	return out
end

-- donne la touche key à action ; l'action qui l'avait prend l'ancienne touche (échange, comme le web
-- qui refuse deux actions sur la même touche) ; rend les nouveaux remplacements
function Settings.rebind(defaults: { [string]: string }, binds: { [string]: string }, action: string, key: string): { [string]: string }
	if not defaults[action] or not keyName(key) then
		return binds
	end
	local eff = Settings.effective(defaults, binds)
	local old = eff[action]
	for other, k in eff do
		if k == key and other ~= action then
			eff[other] = old
		end
	end
	eff[action] = key
	local out = {}
	for a, k in eff do
		if k ~= defaults[a] then
			out[a] = k
		end
	end
	return out
end

return Settings

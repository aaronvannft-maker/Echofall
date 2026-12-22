--!strict
-- Réglages d'un salon, repris du web (src/server.js : settings et leur validation) : mode de jeu, carte,
-- anomalie, équipes, participants, niveau et nombre de bots, rythme de La Chute, format d'arène,
-- manches, noms affichés, mode créatif. Le chef les change un par un ; set() refuse toute valeur inconnue.
-- Logique pure : utilisée par server/Lobby/PartyService et le menu du salon, testée avec Lune.
local Config = require("../Data/Config") :: any

local LobbyCfg = {}

export type Cfg = {
	game: string,
	mode: number,
	fill: number,
	botLevel: number,
	speed: number,
	aSize: number,
	rounds: number,
	sbBots: number,
	sbCount: number,
	names: number,
	creative: number,
	map: string,
	anom: string,
}

LobbyCfg.GAMES = { "br", "ranked", "arena", "sandbox" }
-- valeurs permises de chaque réglage numérique à choix
LobbyCfg.CHOICES = {
	mode = { 1, 2, 3 },
	botLevel = { 0, 1, 2 },
	speed = { 0.7, 1, 1.3 },
	aSize = { 1, 2, 3, 4 },
	rounds = { 1, 3, 5, 7, 9 },
	sbBots = { 0, 1 },
	names = { 0, 1 },
	creative = { 0, 1 },
} :: { [string]: { number } }
LobbyCfg.RANGES = { fill = { 1, 32 }, sbCount = { 1, 24 } } :: { [string]: { number } }

function LobbyCfg.defaults(): Cfg
	return { game = "br", mode = 1, fill = 30, botLevel = 1, speed = 1, aSize = 1, rounds = 3, sbBots = 1, sbCount = 12, names = 1, creative = 0, map = "random", anom = "random" }
end

local function validMap(v: any): boolean
	return v == "random" or (type(v) == "string" and table.find(Config.MAP_KEYS, v) ~= nil)
end
local function validAnom(v: any): boolean
	return v == "random" or v == "none" or (type(v) == "string" and table.find(Config.ANOMALY_KEYS, v) ~= nil)
end

-- Change un réglage. Renvoie true si la valeur est valide (et appliquée).
function LobbyCfg.set(cfg: Cfg, key: string, v: any): boolean
	local c = cfg :: any
	if key == "game" then
		if not table.find(LobbyCfg.GAMES, v) then
			return false
		end
		c.game = v
		return true
	elseif key == "map" then
		if not validMap(v) then
			return false
		end
		c.map = v
		return true
	elseif key == "anom" then
		if not validAnom(v) then
			return false
		end
		c.anom = v
		return true
	end
	local choices = LobbyCfg.CHOICES[key]
	if choices then
		if type(v) ~= "number" or not table.find(choices, v) then
			return false
		end
		c[key] = v
		return true
	end
	local range = LobbyCfg.RANGES[key]
	if range then
		if type(v) ~= "number" or v ~= v then
			return false
		end
		c[key] = math.clamp(math.floor(v), range[1], range[2])
		return true
	end
	return false
end

-- Copie propre de réglages reçus (téléportation) : tout ce qui manque ou est invalide reprend sa valeur par défaut.
function LobbyCfg.clean(raw: any): Cfg
	local cfg = LobbyCfg.defaults()
	if type(raw) == "table" then
		for k in cfg :: any do
			if raw[k] ~= nil then
				LobbyCfg.set(cfg, k, raw[k])
			end
		end
	end
	return cfg
end

-- Ce que la partie doit tirer au sort ou appliquer, comme startMatch() du web.
-- rnd() renvoie un nombre dans [0, 1[ ; last : carte et anomalie de la partie précédente (jamais deux fois de suite).
export type Pick = { map: string, anom: string?, speed: number, total: number, team: number }
function LobbyCfg.pick(cfg: Cfg, humans: number, rnd: () -> number, last: { map: string?, anom: string? }?): Pick
	local G = cfg.game
	local ranked, br = G == "ranked", G == "br" or G == "ranked"
	local function draw(list: { string }, avoid: string?): string
		local pool = {}
		for _, k in list do
			if k ~= avoid then
				table.insert(pool, k)
			end
		end
		if #pool == 0 then
			pool = list
		end
		return pool[math.floor(rnd() * #pool) + 1]
	end
	local map = if not ranked and cfg.map ~= "random" and validMap(cfg.map) then cfg.map else draw(Config.MAP_KEYS, last and last.map)
	local anom: string? = nil
	if G ~= "arena" then
		if ranked or (cfg.anom == "random" and br) then
			anom = draw(Config.ANOMALY_KEYS, last and last.anom)
		elseif cfg.anom ~= "none" and cfg.anom ~= "random" then
			anom = cfg.anom
		end
	end
	local total = if G == "arena"
		then math.max(2 * cfg.aSize, humans)
		elseif G == "sandbox" then humans + (if cfg.sbBots == 1 then cfg.sbCount else 0)
		elseif ranked then math.max(30, humans)
		else math.max(cfg.fill, humans)
	return {
		map = map,
		anom = anom,
		speed = if ranked then 1 else cfg.speed,
		total = total,
		team = if G == "sandbox" then 1 elseif G == "arena" then cfg.aSize else cfg.mode,
	}
end

-- Signature des réglages qui comptent pour réunir des groupes dans une même partie de battle royale :
-- deux groupes ne sont mis ensemble que s'ils ont choisi la même partie.
function LobbyCfg.queueKey(cfg: Cfg): string
	if cfg.game == "ranked" then
		return "ranked:" .. cfg.mode
	end
	return string.format("br:%d:%d:%d:%s:%s:%s", cfg.mode, cfg.fill, cfg.botLevel, tostring(cfg.speed), cfg.map, cfg.anom)
end

return LobbyCfg

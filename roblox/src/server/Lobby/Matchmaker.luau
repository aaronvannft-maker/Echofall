--!nonstrict
-- Recherche de partie partagée entre tous les serveurs du salon (MemoryStore) :
-- chaque groupe qui appuie sur JOUER entre dans la file ; un seul serveur (élu, renouvelé toutes les
-- quelques secondes) forme les parties avec Logic/Matchmaking et attribue à chaque groupe un identifiant
-- de serveur réservé ; chaque serveur envoie alors ses groupes sur ce même serveur (ReservedServerId).
local HttpService = game:GetService("HttpService")
local MemoryStoreService = game:GetService("MemoryStoreService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Matchmaking = require(ReplicatedStorage.Shared.Logic.Matchmaking)

local Matchmaker = {}
local queue = MemoryStoreService:GetSortedMap("EchofallFile")
local assigned = MemoryStoreService:GetSortedMap("EchofallParties")
local lock = MemoryStoreService:GetSortedMap("EchofallMatchmaker")
local mine: { [string]: { t: number, n: () -> number, refreshed: number, key: string } } = {}
local onLaunch: ((string, string) -> ())? = nil

local function now(): number
	return DateTime.now().UnixTimestampMillis / 1000
end

-- secondes depuis le début de la recherche de ce groupe (nil : pas en recherche)
function Matchmaker.since(code: string): number?
	local m = mine[code]
	return if m then m.t else nil
end

-- entrée dans la file ; size() donne le nombre de joueurs du groupe ; key : signature des réglages
-- (Logic/LobbyCfg.queueKey) : seuls les groupes de même signature sont réunis (le classé entre lui)
function Matchmaker.start(code: string, size: () -> number, key: string): boolean
	local t = now()
	local ok = pcall(queue.SetAsync, queue, code, { n = size(), t = t, key = key }, 60)
	if ok then
		mine[code] = { t = t, n = size, refreshed = os.clock(), key = key }
	end
	return ok
end

function Matchmaker.cancel(code: string)
	if mine[code] then
		mine[code] = nil
		pcall(queue.RemoveAsync, queue, code)
	end
end

-- appelé quand une partie est attribuée à un groupe : (code du groupe, identifiant du serveur de partie)
function Matchmaker.onLaunch(fn: (string, string) -> ())
	onLaunch = fn
end

local function amLeader(): boolean
	local ok, holder = pcall(lock.UpdateAsync, lock, "leader", function(old)
		if old == nil or old == game.JobId then
			return game.JobId
		end
		return nil
	end, 8)
	return ok and holder == game.JobId
end

local function formMatches()
	local ok, items = pcall(queue.GetRangeAsync, queue, Enum.SortDirection.Ascending, 200)
	if not ok or not items then
		return
	end
	local byKey = {}
	for _, it in items do
		if type(it.value) == "table" and type(it.value.key) == "string" then
			byKey[it.value.key] = byKey[it.value.key] or {}
			table.insert(byKey[it.value.key], { code = it.key, n = tonumber(it.value.n) or 1, t = tonumber(it.value.t) or now() })
		end
	end
	for mode, entries in byKey do
		local codes = Matchmaking.batch(entries, now())
		if codes then
			local id = HttpService:GenerateGUID(false)
			for _, code in codes do
				pcall(assigned.SetAsync, assigned, code, id, 90)
				pcall(queue.RemoveAsync, queue, code)
			end
			print(string.format("[ECHOFALL] partie formée (%s) : %d groupe(s)", mode, #codes))
		end
	end
end

local function pollMine()
	for code, m in mine do
		if m.n() <= 0 then
			Matchmaker.cancel(code) -- groupe dissous
			continue
		end
		if os.clock() - m.refreshed > 15 then
			m.refreshed = os.clock()
			pcall(queue.SetAsync, queue, code, { n = m.n(), t = m.t, key = m.key }, 60)
		end
		local ok, id = pcall(assigned.GetAsync, assigned, code)
		if ok and type(id) == "string" then
			mine[code] = nil
			pcall(assigned.RemoveAsync, assigned, code)
			if onLaunch then
				task.spawn(onLaunch, code, id)
			end
		end
	end
end

function Matchmaker.init()
	task.spawn(function()
		while true do
			task.wait(1.5)
			pollMine()
			if next(mine) ~= nil or math.random() < 0.3 then
				if amLeader() then
					formMatches()
				end
			end
		end
	end)
end

return Matchmaker

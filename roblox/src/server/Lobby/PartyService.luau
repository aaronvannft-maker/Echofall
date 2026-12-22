--!strict
-- Groupes d'amis du salon, côté serveur : branche la logique (Shared.Logic.Party) sur les joueurs,
-- les actions des clients, les codes partagés entre serveurs (MemoryStore) et les téléportations.
--  - arrivée : retour de partie (groupe reformé), code de téléportation ou d'invitation, ami qui a invité
--    ou ami suivi (« Rejoindre » sur son profil) ; sinon groupe solo ;
--  - actions : rejoindre un code (ici, ou téléportation vers le serveur du groupe), expulser, quitter,
--    réglages du salon (chef), PRÊT, « Lancer sans attendre » (chef), recherche classée (chef) ;
--  - comme sur le web, la manche démarre 3 s après que tout le groupe est prêt : arène et bac à sable
--    partent seuls sur un serveur neuf, battle royale et classé passent par la recherche de partie ;
--  - chaque changement renvoie l'état du groupe à ses membres, et un message court (clé de traduction).
local MemoryStoreService = game:GetService("MemoryStoreService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local TeleportService = game:GetService("TeleportService")
local Party = require(ReplicatedStorage.Shared.Logic.Party)
local LobbyCfg = require(ReplicatedStorage.Shared.Logic.LobbyCfg)
local Remotes = require(script.Parent.Parent.Remotes)
local Role = require(script.Parent.Parent.Role)
local Teleport = require(script.Parent.Parent.Teleport)
local Matchmaker = require(script.Parent.Matchmaker)
local ProfileService = require(script.Parent.Parent.ProfileService) :: any

type Group = Party.Group

local CODE_TTL = 600 -- secondes, renouvelé toutes les 4 minutes
local MIN_GAP = 0.25 -- secondes entre deux actions d'un même joueur
local COUNTDOWN = 3 -- secondes entre « tout le monde est prêt » et le départ, comme le web

local R = Party.registry(function()
	return Party.makeCode(function()
		return math.random()
	end)
end)
local codes = MemoryStoreService:GetSortedMap("EchofallGroupes")
local stateEv = Remotes.event("PartyState")
local toastEv = Remotes.event("Toast")
local actionFn = Remotes.func("Party")
local published: { [string]: boolean } = {}
local lastAction: { [number]: number } = {}
local launching: { [Group]: boolean } = {}
local cdAt: { [Group]: number } = {} -- départ prévu (heure serveur) quand tout le groupe est prêt
local changed: ((Group?) -> ())? = nil

local PartyService = {}

-- ---------- messages aux clients ----------
local function nameOf(uid: number): string
	local p = Players:GetPlayerByUserId(uid)
	return if p then p.DisplayName else "?"
end

local function memberInfo(g: Group, uid: number)
	local p = Players:GetPlayerByUserId(uid)
	local prof = p and ProfileService.get(p)
	return {
		id = uid,
		name = nameOf(uid),
		ready = g.ready[uid] == true,
		level = if prof then prof:level() else 1,
		title = if prof then prof:titleName() else "",
		color = p and p:GetAttribute("PColor"),
	}
end

local function snapshot(g: Group)
	local members = {}
	for _, uid in g.members do
		table.insert(members, memberInfo(g, uid))
	end
	return { code = g.code, leader = g.leader, members = members, max = Party.MAX, search = Matchmaker.since(g.code), cfg = g.cfg, cd = cdAt[g] }
end

local begin: (Group) -> () -- défini plus bas

-- tout le groupe est prêt : départ dans 3 s ; quelqu'un annule ou arrive : le compte à rebours s'arrête
local function checkReady(g: Group)
	local ready = g.cfg.game ~= "ranked" and Party.allReady(g) and not Matchmaker.since(g.code) and not launching[g]
	if ready and not cdAt[g] then
		local at = workspace:GetServerTimeNow() + COUNTDOWN
		cdAt[g] = at
		task.delay(COUNTDOWN, function()
			if cdAt[g] == at then
				cdAt[g] = nil
				begin(g)
			end
		end)
	elseif not ready then
		cdAt[g] = nil
	end
end

local function push(g: Group?)
	if not g then
		return
	end
	checkReady(g)
	local snap = snapshot(g)
	for _, uid in g.members do
		local p = Players:GetPlayerByUserId(uid)
		if p then
			stateEv:FireClient(p, snap)
		end
	end
	if changed then
		changed(g)
	end
end

local function toast(p: Player, key: string, arg: string?)
	toastEv:FireClient(p, key, arg)
end

local function toastGroup(g: Group?, key: string, arg: string?, except: number?)
	if not g then
		return
	end
	for _, uid in g.members do
		local p = Players:GetPlayerByUserId(uid)
		if p and uid ~= except then
			toast(p, key, arg)
		end
	end
end

-- un membre est parti (départ, sortie, expulsion) : prévenir le groupe, et du nouveau chef s'il a changé
local function memberGone(g: Group?, prevLeader: number?, key: string, who: string)
	if not g then
		return
	end
	push(g)
	toastGroup(g, key, who)
	if g.leader ~= prevLeader then
		toastGroup(g, "t_leader", nameOf(g.leader))
	end
end

-- ---------- codes partagés entre serveurs ----------
-- Publie le code d'un groupe (code → serveur). S'il appartient déjà à un autre serveur, le groupe change de code.
local function publish(g: Group)
	for _ = 1, 3 do
		local code = g.code
		local claim = function(old: any): any
			return if old ~= nil and old ~= game.JobId then nil else game.JobId
		end
		local ok, owner = pcall(codes.UpdateAsync, codes, code, claim, CODE_TTL)
		if not ok or owner == game.JobId or R.byCode[code] ~= g then
			return -- publié, MemoryStore indisponible (codes locaux seulement), ou groupe changé entre-temps
		end
		published[code] = nil
		published[Party.recode(R, g)] = true
		push(g)
	end
end

-- Aligne MemoryStore sur les groupes de ce serveur : nouveaux codes publiés, codes disparus retirés.
local function sync()
	for code in published do
		if not R.byCode[code] then
			published[code] = nil
			task.spawn(pcall, codes.RemoveAsync, codes, code)
		end
	end
	for code, g in R.byCode do
		if not published[code] then
			published[code] = true
			task.spawn(publish, g)
		end
	end
end

-- ---------- rejoindre / lancer ----------
-- Rejoindre le groupe d'un code : ici directement, sinon téléportation vers le serveur du groupe.
local function joinCode(p: Player, code: string, mayTeleport: boolean): (boolean, string?)
	local uid = p.UserId
	if R.byCode[code] then
		local ok, err, old = Party.join(R, uid, code)
		if not ok then
			return false, err
		end
		push(old)
		push(R.of[uid])
		toastGroup(R.of[uid], "t_joined", p.DisplayName, uid)
		sync()
		return true, nil
	end
	if not mayTeleport then
		return false, "introuvable"
	end
	local ok, job = pcall(codes.GetAsync, codes, code)
	if not ok or type(job) ~= "string" or job == game.JobId then
		return false, "introuvable"
	end
	if RunService:IsStudio() then
		return false, "studio"
	end
	toast(p, "t_moving")
	if Teleport.toServer({ p }, job, { joinCode = code }) then
		return true, nil
	end
	return false, "teleport"
end

local function presentMembers(g: Group): { Player }
	local players = {}
	for _, uid in g.members do
		local m = Players:GetPlayerByUserId(uid)
		if m then
			table.insert(players, m)
		end
	end
	return players
end

local function partyData(g: Group)
	return { code = g.code, leader = g.leader, members = table.clone(g.members), cfg = table.clone(g.cfg) }
end

local function clearReady(g: Group)
	table.clear(g.ready)
end

-- Départ de la manche (compte à rebours fini, « Lancer sans attendre » ou RECHERCHER en classé) :
-- arène et bac à sable partent seuls sur un serveur neuf ; battle royale et classé entrent dans la
-- recherche de partie, qui les réunit avec d'autres groupes aux mêmes réglages, puis les bots complètent.
begin = function(g: Group)
	if launching[g] or Matchmaker.since(g.code) or #g.members == 0 then
		return
	end
	cdAt[g] = nil
	if RunService:IsStudio() then
		toastGroup(g, "err_studio")
		clearReady(g)
		push(g)
		return
	end
	local G = g.cfg.game
	if G == "arena" or G == "sandbox" then
		launching[g] = true
		push(g)
		toastGroup(g, "t_launch")
		local ok = Teleport.toNewMatch(presentMembers(g), { party = partyData(g), mode = G, cfg = table.clone(g.cfg) })
		launching[g] = nil
		if not ok then
			toastGroup(g, "err_teleport")
		end
		clearReady(g)
		push(g)
		return
	end
	if not Matchmaker.start(g.code, function()
		return #g.members
	end, LobbyCfg.queueKey(g.cfg)) then
		toastGroup(g, "err_teleport")
		clearReady(g)
		push(g)
		return
	end
	toastGroup(g, "t_search")
	push(g)
end

-- Partie trouvée pour ce groupe : tous ses membres présents partent ensemble sur ce serveur de partie.
local function launch(code: string, matchId: string)
	local g = R.byCode[code]
	if not g or launching[g] then
		return
	end
	launching[g] = true
	toastGroup(g, "t_launch")
	local ok = Teleport.toMatch(presentMembers(g), matchId, { party = partyData(g), mode = g.cfg.game, cfg = table.clone(g.cfg) })
	launching[g] = nil
	if not ok then
		toastGroup(g, "err_teleport")
	end
	clearReady(g)
	push(g)
end

-- ---------- actions des clients ----------
local function leaderOf(p: Player): (Group?, string?)
	local g = R.of[p.UserId]
	if not g or g.leader ~= p.UserId then
		return nil, "pas_chef"
	end
	return g, nil
end

local function act(p: Player, action: any, arg: any, arg2: any): (boolean, any)
	if action == "state" then
		local g = R.of[p.UserId]
		return g ~= nil, g and snapshot(g)
	end
	local now = os.clock()
	if now - (lastAction[p.UserId] or 0) < MIN_GAP then
		return false, "lent"
	end
	lastAction[p.UserId] = now
	if action == "join" then
		local code = if type(arg) == "string" then Party.normalize(string.sub(arg, 1, 20)) else nil
		if not code then
			return false, "code"
		end
		return joinCode(p, code, true)
	elseif action == "cfg" then
		-- le chef change un réglage du salon (pas pendant la recherche ni le départ)
		local g, err = leaderOf(p)
		if not g then
			return false, err
		end
		if Matchmaker.since(g.code) or launching[g] then
			return false, "recherche"
		end
		if type(arg) ~= "string" or not LobbyCfg.set(g.cfg, arg, arg2) then
			return false, "?"
		end
		push(g)
		return true, nil
	elseif action == "ready" then
		local g = R.of[p.UserId]
		if not g or Matchmaker.since(g.code) or launching[g] then
			return false, "recherche"
		end
		Party.setReady(R, p.UserId, arg == true)
		push(g)
		return true, nil
	elseif action == "start" then
		-- « Lancer sans attendre » (chef) : départ immédiat, sans attendre que tout le monde soit prêt
		local g, err = leaderOf(p)
		if not g then
			return false, err
		end
		task.spawn(begin, g)
		return true, nil
	elseif action == "search" then
		-- classé : RECHERCHER (chef)
		local g, err = leaderOf(p)
		if not g then
			return false, err
		end
		task.spawn(begin, g)
		return true, nil
	elseif action == "cancel" then
		-- ANNULER la recherche de partie (chef)
		local g, err = leaderOf(p)
		if not g then
			return false, err
		end
		Matchmaker.cancel(g.code)
		clearReady(g)
		push(g)
		return true, nil
	elseif action == "kick" then
		local g = R.of[p.UserId]
		local target = if type(arg) == "number" then arg else -1
		local ok, err, solo = Party.kick(R, p.UserId, target)
		if not ok then
			return false, err
		end
		push(solo)
		local tp = Players:GetPlayerByUserId(target)
		if tp then
			toast(tp, "t_kicked")
		end
		memberGone(g, g and g.leader, "t_kicked_other", nameOf(target))
		sync()
		return true, nil
	elseif action == "leave" then
		local g = R.of[p.UserId]
		local prevLeader = g and g.leader
		local mine, old = Party.leave(R, p.UserId)
		push(mine)
		memberGone(old, prevLeader, "t_left", p.DisplayName)
		sync()
		return true, nil
	end
	return false, "?"
end

-- ---------- arrivée et départ ----------
local function arrive(p: Player)
	local uid = p.UserId
	local j = Role.joinOf(p)
	local td: any = j.teleport
	if type(td) == "table" and type(td.party) == "table" and type(td.party.code) == "string" then
		-- retour de partie : le groupe se reforme avec son code et son chef
		local g = Party.restore(R, uid, td.party.code, tonumber(td.party.leader) or uid, td.party.cfg)
		push(g)
		sync()
		return
	end
	Party.add(R, uid)
	-- groupe à rejoindre : code (téléportation ou invitation), sinon ami qui a invité, sinon ami suivi
	local teleCode = if type(td) == "table" and type(td.joinCode) == "string" then Party.normalize(td.joinCode) else nil
	local code = teleCode or (if j.launch then Party.normalize(j.launch) else nil)
	if not (code and R.byCode[code]) then
		for _, other in { j.referrer or 0, p.FollowUserId } do
			local og = R.of[other]
			if other ~= 0 and og then
				code = og.code
				break
			end
		end
	end
	push(R.of[uid])
	sync()
	if code then
		-- une invitation peut arriver sur un autre serveur que celui du groupe : on l'y emmène ;
		-- un code de téléportation déjà sur le bon serveur ne relance pas de téléportation
		local ok, err = joinCode(p, code, teleCode == nil)
		if not ok and err and err ~= "deja" then
			toast(p, "err_" .. err)
		end
	end
end

local function depart(p: Player)
	local g = R.of[p.UserId]
	local prevLeader = g and g.leader
	memberGone(Party.remove(R, p.UserId), prevLeader, "t_left", p.DisplayName)
	lastAction[p.UserId] = nil
	sync()
end

-- groupe d'un joueur (salon : île du groupe, place de chacun)
function PartyService.groupOf(uid: number): Group?
	return R.of[uid]
end

-- appelé à chaque changement d'un groupe (membres, prêt, réglages)
-- renvoie le groupe d'un joueur à ses membres (titre ou niveau changé dans le profil)
function PartyService.refresh(uid: number)
	push(PartyService.groupOf(uid))
end

function PartyService.onChange(fn: (Group?) -> ())
	changed = fn
end

function PartyService.init()
	actionFn.OnServerInvoke = act
	Matchmaker.onLaunch(launch)
	Matchmaker.init()
	Players.PlayerAdded:Connect(arrive)
	Players.PlayerRemoving:Connect(depart)
	for _, p in Players:GetPlayers() do
		task.spawn(arrive, p)
	end
	TeleportService.TeleportInitFailed:Connect(function(p: Player)
		toast(p, "err_teleport")
	end)
	-- les codes expirent seuls si le serveur s'arrête : on les renouvelle tant qu'il tourne
	task.spawn(function()
		while true do
			task.wait(240)
			for code in published do
				task.spawn(pcall, codes.SetAsync, codes, code, game.JobId, CODE_TTL)
			end
		end
	end)
end

return PartyService

--!strict
-- Groupes d'amis du salon, côté serveur : branche la logique (Shared.Logic.Party) sur les joueurs,
-- les actions des clients, les codes partagés entre serveurs (MemoryStore) et les téléportations.
--  - arrivée : retour de partie (groupe reformé), code de téléportation ou d'invitation, ami qui a invité
--    ou ami suivi (« Rejoindre » sur son profil) ; sinon groupe solo ;
--  - actions : rejoindre un code (ici, ou téléportation vers le serveur du groupe), expulser, quitter,
--    lancer la partie (tout le groupe part sur un nouveau serveur de partie) ;
--  - chaque changement renvoie l'état du groupe à ses membres, et un message court (clé de traduction).
local MemoryStoreService = game:GetService("MemoryStoreService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local TeleportService = game:GetService("TeleportService")
local Party = require(ReplicatedStorage.Shared.Logic.Party)
local ArenaKit = require(ReplicatedStorage.Shared.Logic.ArenaKit)
local Remotes = require(script.Parent.Parent.Remotes)
local Role = require(script.Parent.Parent.Role)
local Teleport = require(script.Parent.Parent.Teleport)
local Matchmaker = require(script.Parent.Matchmaker)

type Group = Party.Group

local CODE_TTL = 600 -- secondes, renouvelé toutes les 4 minutes
local MIN_GAP = 0.5 -- secondes entre deux actions d'un même joueur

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

local PartyService = {}
local SB_COUNTS = { 0, 4, 8, 12, 24 } -- bac à sable : nombres de bots proposés (0 = sans)

-- ---------- messages aux clients ----------
local function nameOf(uid: number): string
	local p = Players:GetPlayerByUserId(uid)
	return if p then p.DisplayName else "?"
end

local function snapshot(g: Group)
	local members = {}
	for _, uid in g.members do
		table.insert(members, { id = uid, name = nameOf(uid) })
	end
	return { code = g.code, leader = g.leader, members = members, max = Party.MAX, search = Matchmaker.since(g.code), mode = g.mode or "br", aSize = g.aSize or 1, rounds = g.rounds or 3, sbCount = g.sbCount or 12, creative = g.creative == true }
end

local function push(g: Group?)
	if not g then
		return
	end
	local snap = snapshot(g)
	for _, uid in g.members do
		local p = Players:GetPlayerByUserId(uid)
		if p then
			stateEv:FireClient(p, snap)
		end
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

-- Le chef appuie sur JOUER : le groupe entre dans la recherche de partie (ou la quitte s'il y était).
-- La partie est formée avec d'autres groupes (Matchmaker), puis les bots complètent.
local function play(p: Player): (boolean, string?)
	local g = R.of[p.UserId]
	if not g or g.leader ~= p.UserId then
		return false, "pas_chef"
	end
	if launching[g] then
		return true, nil
	end
	if Matchmaker.since(g.code) then
		Matchmaker.cancel(g.code)
		push(g)
		return true, nil
	end
	if RunService:IsStudio() then
		return false, "studio"
	end
	if g.mode == "arena" or g.mode == "sandbox" then
		-- arène et bac à sable : le groupe part seul sur un serveur neuf
		launching[g] = true
		toastGroup(g, "t_launch")
		local ok = Teleport.toNewMatch(presentMembers(g), {
			party = { code = g.code, leader = g.leader, members = table.clone(g.members) },
			mode = g.mode,
			aSize = g.aSize or 1,
			rounds = g.rounds or 3,
			sbCount = g.sbCount or 12,
			creative = g.creative == true,
		})
		launching[g] = nil
		if not ok then
			toastGroup(g, "err_teleport")
		end
		push(g)
		return true, nil
	end
	if not Matchmaker.start(g.code, function()
		return #g.members
	end, g.mode) then
		return false, "teleport"
	end
	toastGroup(g, "t_search")
	push(g)
	return true, nil
end

-- Partie trouvée pour ce groupe : tous ses membres présents partent ensemble sur ce serveur de partie.
local function launch(code: string, matchId: string)
	local g = R.byCode[code]
	if not g or launching[g] then
		return
	end
	launching[g] = true
	toastGroup(g, "t_launch")
	local ok = Teleport.toMatch(presentMembers(g), matchId, {
		party = { code = g.code, leader = g.leader, members = table.clone(g.members) },
		mode = g.mode or "br",
	})
	launching[g] = nil
	if not ok then
		toastGroup(g, "err_teleport")
	end
	push(g)
end

-- ---------- actions des clients ----------
local function act(p: Player, action: any, arg: any): (boolean, any)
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
	elseif action == "mode" then
		-- le chef choisit Partie rapide ou Classé (pas pendant la recherche)
		local g = R.of[p.UserId]
		if not g or g.leader ~= p.UserId then
			return false, "pas_chef"
		end
		if Matchmaker.since(g.code) then
			return false, "recherche"
		end
		g.mode = if arg == "ranked" or arg == "arena" or arg == "sandbox" then arg else "br"
		push(g)
		return true, nil
	elseif action == "asize" or action == "rounds" then
		-- arène : taille des équipes (1v1 à 4v4) et nombre de manches, choisis par le chef
		local g = R.of[p.UserId]
		if not g or g.leader ~= p.UserId then
			return false, "pas_chef"
		end
		if action == "asize" then
			g.aSize = ArenaKit.valid(ArenaKit.SIZES, arg, g.aSize or 1)
		else
			g.rounds = ArenaKit.valid(ArenaKit.ROUNDS, arg, g.rounds or 3)
		end
		push(g)
		return true, nil
	elseif action == "sbcount" or action == "creative" then
		-- bac à sable : nombre de bots et mode créatif, choisis par le chef
		local g = R.of[p.UserId]
		if not g or g.leader ~= p.UserId then
			return false, "pas_chef"
		end
		if action == "sbcount" then
			g.sbCount = ArenaKit.valid(SB_COUNTS, arg, g.sbCount or 12)
		else
			g.creative = arg == true
		end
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
	elseif action == "play" then
		return play(p)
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
		local g = Party.restore(R, uid, td.party.code, tonumber(td.party.leader) or uid)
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

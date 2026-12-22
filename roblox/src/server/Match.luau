--!nonstrict
-- Partie (serveur réservé, lancé par un chef de groupe depuis le salon), déroulé du web :
-- carte et graine au hasard → construction → butin et coffres → vaisseau et largage →
-- combat pendant que les secteurs s'effondrent (alerte puis chute) → Vide (dégâts continus) →
-- dernière équipe debout = victoire → chaque groupe repart ensemble vers un salon, où il se reforme.
-- Les amis venus ensemble font équipe. Les clients reçoivent la carte et la graine (attributs de
-- ReplicatedStorage) et regénèrent le même monde (génération déterministe).
local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local HttpService = game:GetService("HttpService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Shared = ReplicatedStorage.Shared
local lualib = require(Shared.Gen.lualib_bundle)
local W = require(Shared.Gen.world)
local MapInfo = require(script.Parent.World.MapInfo)
local Vehicles = require(script.Parent.Vehicles)
local SectorEvents = require(script.Parent.SectorEvents)
local Anomalies = require(script.Parent.Anomalies)
local Contracts = require(script.Parent.Contracts)
local EmoteRelay = require(script.Parent.Emotes)
local LockerService = require(script.Parent.Lobby.LockerService)
local Brain = require(script.Parent.Bots.Brain)
local Config = require(Shared.Gen.config)
local Scale = require(Shared.World.Scale)
local WarnFx = require(script.Parent.World.WarnFx)
local Builder = require(script.Parent.World.Builder)
local SkyLook = require(script.Parent.World.SkyLook)
local Role = require(script.Parent.Role)
local Teleport = require(script.Parent.Teleport)
local Drop = require(script.Parent.Drop)
local Remotes = require(script.Parent.Remotes)
local CombatService = require(script.Parent.Combat.CombatService)
local Actors = require(script.Parent.Combat.Actors)
local Damage = require(script.Parent.Combat.Damage)
local LootService = require(script.Parent.Combat.LootService)
local Bots = require(script.Parent.Bots)
local Echo = require(script.Parent.Combat.Echo)
local ProfileService = require(script.Parent.ProfileService)
local Cosmetic = require(script.Parent.Combat.Cosmetic)
local Ranked = require(ReplicatedStorage.Shared.Logic.Ranked)
local BattlePass = require(ReplicatedStorage.Shared.Logic.BattlePass)
local LobbyCfg = require(ReplicatedStorage.Shared.Logic.LobbyCfg)
local Arena = require(script.Parent.Arena)
local Resonance = require(script.Parent.Resonance)
local GrappleRelay = require(script.Parent.Grapple)
local Ping = require(script.Parent.Ping)
local Sandbox = require(script.Parent.Sandbox)
local Build = require(script.Parent.Build)

local S = Scale.S
local VOID_Y = -120 -- en dessous (mètres), on est tombé dans le vide
local COUNTDOWN = 5 -- secondes entre la fin de la construction et le départ du vaisseau
local Match = {}

local current = nil
local partyOf = {} -- UserId → groupe d'origine (code, chef, membres), reçu avec la téléportation
local ranked = false -- partie classée (annoncée par les groupes qui arrivent du salon)
local arenaOpts = nil -- arène : { size, rounds } (annoncée par le groupe qui arrive du salon)
local sandboxOpts = nil -- bac à sable : { bots, creative }
local cfg = nil -- réglages du salon (Logic/LobbyCfg), annoncés par le premier groupe arrivé
local teamSize = 1 -- battle royale : solo, duo ou trio (réglage « Équipes » du salon)
local teamOf = {} -- code de groupe → numéro de l'équipe en cours de remplissage
local teamN = {} -- numéro d'équipe → nombre de membres
local nextTeam = 1

local function setPhase(phase: string)
	ReplicatedStorage:SetAttribute("Phase", phase)
end

-- réglages reçus avec la téléportation ; un ancien salon envoyait les champs à plat (mode, aSize…)
local function cfgOf(td: any): LobbyCfg.Cfg
	if type(td.cfg) == "table" then
		return LobbyCfg.clean(td.cfg)
	end
	return LobbyCfg.clean({
		game = td.mode,
		aSize = td.aSize,
		rounds = td.rounds,
		sbBots = if (tonumber(td.sbCount) or 0) > 0 then 1 else 0,
		sbCount = td.sbCount,
		creative = if td.creative == true then 1 else 0,
	})
end

local function readParty(p: Player)
	local td = Role.joinOf(p).teleport
	if type(td) ~= "table" then
		return
	end
	if type(td.party) == "table" and type(td.party.code) == "string" then
		partyOf[p.UserId] = td.party
	end
	if cfg or current then
		return
	end
	cfg = cfgOf(td)
	local G = cfg.game
	ReplicatedStorage:SetAttribute("Mode", G)
	ReplicatedStorage:SetAttribute("Names", G == "sandbox" and cfg.names == 1)
	if G == "ranked" then
		ranked = true
	elseif G == "arena" then
		arenaOpts = { size = cfg.aSize, rounds = cfg.rounds, botLevel = cfg.botLevel }
	elseif G == "sandbox" then
		sandboxOpts = { bots = if cfg.sbBots == 1 then cfg.sbCount else 0, creative = cfg.creative == 1, botLevel = cfg.botLevel }
		ReplicatedStorage:SetAttribute("Creative", sandboxOpts.creative)
	end
end

-- Équipe d'un joueur, comme packTeams du web : les amis venus ensemble sont regroupés par équipes de la
-- taille choisie (solo, duo, trio) ; un groupe plus grand que l'équipe est réparti sur plusieurs équipes.
local function teamFor(p: Player): number
	local party = partyOf[p.UserId]
	local key = if party and party.code then party.code else "solo" .. p.UserId
	local t = teamOf[key]
	if not t or (teamN[t] or 0) >= teamSize then
		t = nextTeam
		nextTeam += 1
		teamOf[key] = t
	end
	teamN[t] = (teamN[t] or 0) + 1
	return t
end

-- Équipe d'un bot de battle royale : d'abord les places libres des équipes de joueurs, puis de nouvelles équipes.
local function botTeam(): number
	for t = 1, nextTeam - 1 do
		local n = teamN[t]
		if n and n < teamSize then
			teamN[t] = n + 1
			return t
		end
	end
	local t = nextTeam
	nextTeam += 1
	teamN[t] = 1
	return t
end

function Match.newTeam(): number
	nextTeam += 1
	return nextTeam - 1
end

-- Fait entrer un joueur dans la partie : personnage, combattant, embarquement dans le vaisseau
local function enlist(p: Player)
	local m = current
	if not m or not m.ready or Actors.ofPlayer(p) or not p.Parent then
		return
	end
	if m.arena then
		Arena.join(p) -- avant la première manche, Arena.start prend tous les joueurs présents
		return
	end
	if m.sandbox then
		Sandbox.join(p) -- avant le départ, Sandbox.start prend tous les joueurs présents
		return
	end
	if workspace:GetServerTimeNow() > m.start + Drop.duration() - 3 then
		return -- trop tard : le vaisseau est passé, on regarde la partie
	end
	local a = Actors.new(p.DisplayName, teamFor(p), false, p)
	local prof = ProfileService.wait(p, 8)
	a.cos = if prof then Cosmetic.of(prof) else nil
	a.elo = if prof then prof.p.ranked.elo else 1000
	p:LoadCharacterAsync()
	local char = p.Character
	if not char then
		return
	end
	if a.cos then
		Cosmetic.dress(char, a.cos.skin)
		Cosmetic.aura(char, a.cos)
	end
	Actors.attach(a, char)
	Drop.board(a)
	Actors.sync(a)
end

-- récompenses de la partie (XP, Éclats, défis, caisses) avec la logique du web, puis sauvegarde
local function award(a, seconds: number): any?
	local prof = ProfileService.get(a.player)
	if not prof then
		return nil
	end
	-- classé : la cote de tous les autres combattants de la partie
	local field = {}
	if ranked then
		for _, o in Actors.all() do
			if o ~= a then
				table.insert(field, o.elo or 1000)
			end
		end
	end
	local ok, r = pcall(prof.award, prof, {
		mode = if current and current.arena then "arena" elseif ranked then "ranked" else "br",
		ranked = ranked,
		teamSize = 1,
		field = field,
		place = a.place,
		total = if current then current.total else 0,
		kills = a.kills,
		dmg = a.dmg,
		seconds = seconds,
		head = a.heads or 0,
		echo = a.echoBack or 0,
		relics = a.relics or 0,
		ctr = a.ctrDone or 0,
		bty = a.bty or 0,
		grapple = a.grapples or 0,
		pulse = a.pulses or 0,
		deaths = if a.st == "dead" then 1 else 0,
	})
	if not ok then
		warn("[ECHOFALL] récompenses : " .. tostring(r))
		return nil
	end
	BattlePass.addXp(prof.p, r.gained or 0)
	task.spawn(ProfileService.save, a.player)
	local rk = r.ranked
	return {
		gained = r.gained,
		coins = r.coins,
		cases = #(r.newCases or {}),
		level = r.after and r.after.level,
		lines = r.lines,
		ranked = if rk then { delta = rk.delta, elo = rk.after.elo, label = rk.after.label, tier = rk.after.tier, promoted = rk.promoted, demoted = rk.demoted } else nil,
	}
end

-- score : arène, { équipe 1, équipe 2 } (chaque joueur reçoit le sien d'abord)
local function results(winTeam: number, score: { number }?)
	local res = Remotes.event("Result")
	local seconds = if current then workspace:GetServerTimeNow() - current.start else 0
	for _, a in Actors.all() do
		if a.player and a.player.Parent then
			if a.place == 0 or a.place == nil then
				a.place = 1
			end
			local ar = if score then { score[a.team] or 0, score[3 - a.team] or 0 } else nil
			res:FireClient(a.player, { place = a.place, kills = a.kills, dmg = math.floor(a.dmg), win = a.team == winTeam, n = current and current.total or 0, arena = ar, reward = award(a, seconds) })
		end
	end
end

-- Secteurs : alerte puis chute selon le calendrier (le butin du secteur tombe avec lui)
local function updateHexes(m, t: number)
	local world = m.world
	world:updateHexes(t)
	for _, h in world.hexes do
		local model = m.builder.hexModels[h.i]
		if h.state == "warn" and not m.warned[h.i] then
			m.warned[h.i] = true
			if model then
				model:SetAttribute("warnAt", m.start + h.warnAt)
				model:SetAttribute("fallAt", m.start + h.fallAt)
				model:SetAttribute("cx", h.cx)
				model:SetAttribute("cz", h.cz)
				WarnFx.build(world, h, model)
				model:SetAttribute("warn", true)
			end
		elseif (h.state == "fall" or h.state == "gone") and not m.dropped[h.i] then
			m.dropped[h.i] = true
			LootService.dropHex(h.i)
			Vehicles.dropHex(h.i)
			task.spawn(m.builder.dropHex, m.builder, h.i)
		end
	end
end

-- Chute dans le vide, puis Vide : dégâts toutes les secondes, de plus en plus forts
local function hazards(m, t: number)
	for _, a in Actors.all() do
		if a.st ~= "alive" or not a.root or not a.hum then
			continue
		end
		if a.root.Position.Y < VOID_Y * S and a.drop == nil then
			a.lastWeapon = "void"
			Actors.die(a)
		end
	end
	if t >= m.schedule.voidStart and t - m.stormT >= 1 then
		m.stormT = t
		local dmg = 2 + math.floor((t - m.schedule.voidStart) / 8) * 2
		for _, a in Actors.all() do
			if a.st == "alive" then
				Damage.apply(a, dmg, nil, "storm")
			end
		end
	end
end

-- arène : pas de vaisseau ni de chute ; butin et coffres, puis les manches (Arena)
local function startArena(m, rnd: Random, opts)
	m.arena = true
	m.schedule = { final = 0, phases = {}, voidStart = math.huge }
	CombatService.init(m.world, m.builder, m.seed, false)
	LootService.populate(false)
	m.start = workspace:GetServerTimeNow() + COUNTDOWN
	ReplicatedStorage:SetAttribute("MatchStart", m.start)
	ReplicatedStorage:SetAttribute("MapInfo", HttpService:JSONEncode(MapInfo.of(m.world, m.schedule)))
	m.ready = true
	setPhase("countdown")
	task.wait(COUNTDOWN)
	Arena.start({ world = m.world, start = m.start, size = opts.size, rounds = opts.rounds, botLevel = opts.botLevel, rnd = rnd, finish = Match.finish })
	m.total = #Actors.all()
	ReplicatedStorage:SetAttribute("Total", m.total)
	setPhase("playing")
	m.conn = RunService.Heartbeat:Connect(function()
		Arena.tick()
		hazards(m, workspace:GetServerTimeNow() - m.start)
	end)
end

-- bac à sable : toute la carte, sans vaisseau, sans Chute et sans fin (Sandbox) ; événements de secteur
local function startSandbox(m, rnd: Random, opts)
	m.sandbox = true
	m.schedule = { final = 0, phases = {}, voidStart = math.huge }
	CombatService.init(m.world, m.builder, m.seed, false)
	Vehicles.start(m.world, false)
	LootService.populate(false)
	Build.start(m.world, opts.creative) -- avant MatchStart : les canaux Build et RaceFin existent quand les joueurs branchent le combat
	m.start = workspace:GetServerTimeNow() + COUNTDOWN
	ReplicatedStorage:SetAttribute("MatchStart", m.start)
	ReplicatedStorage:SetAttribute("MapInfo", HttpService:JSONEncode(MapInfo.of(m.world, m.schedule)))
	SectorEvents.start(m.world, m.seed, m.map, { start = m.start, sandbox = true })
	m.ready = true
	setPhase("countdown")
	task.wait(COUNTDOWN)
	Sandbox.start({ world = m.world, start = m.start, bots = opts.bots, botLevel = opts.botLevel, rnd = rnd, newTeam = Match.newTeam })
	m.total = #Actors.all()
	ReplicatedStorage:SetAttribute("Total", m.total)
	setPhase("playing")
	m.conn = RunService.Heartbeat:Connect(function()
		local t = workspace:GetServerTimeNow() - m.start
		SectorEvents.tick(t)
		hazards(m, t)
		ReplicatedStorage:SetAttribute("Alive", Damage.aliveCount())
	end)
end

function Match.start()
	-- le mode (arène ou battle royale) arrive avec le premier groupe : on l'attend quelques secondes
	local waitT = os.clock()
	while #Players:GetPlayers() == 0 and os.clock() - waitT < 6 do
		task.wait(0.1)
	end
	task.wait(0.3) -- laisse passer readParty du premier arrivé
	local arena = arenaOpts
	local sandbox = sandboxOpts
	local rnd = Random.new()
	-- carte, anomalie, rythme et participants : choix du salon, sinon au hasard (comme startMatch du web)
	local pick = LobbyCfg.pick(cfg or LobbyCfg.defaults(), #Players:GetPlayers(), function()
		return rnd:NextNumber()
	end)
	teamSize = if arena or sandbox then 1 else pick.team
	local mapKey = pick.map
	local seed = rnd:NextInteger(1, 2 ^ 31 - 2)
	setPhase("building")
	ReplicatedStorage:SetAttribute("Map", mapKey)
	ReplicatedStorage:SetAttribute("Seed", seed)
	SkyLook.apply(mapKey) -- ciel, brume et lumière de la carte, comme le web
	local t0 = os.clock()
	local world = lualib.__TS__New(W.World, seed, { map = mapKey, arena = arena ~= nil })
	local tGen = os.clock() - t0
	local m = { world = world, map = mapKey, seed = seed, ready = false, dropped = {}, warned = {}, stormT = 0, total = 0 }
	current = m
	m.builder = Builder.build(world, mapKey, {
		onProgress = function(step, f)
			ReplicatedStorage:SetAttribute("BuildStep", step)
			ReplicatedStorage:SetAttribute("BuildProgress", f)
		end,
	})
	print(string.format("[ECHOFALL] carte %s (graine %d) : génération %.2f s, construction %.2f s", mapKey, seed, tGen, os.clock() - t0 - tGen))
	if arena then
		startArena(m, rnd, arena)
		return
	end
	if sandbox then
		startSandbox(m, rnd, sandbox)
		return
	end
	m.schedule = W.makeSchedule(world, seed, pick.speed)
	world:applySchedule(m.schedule)
	-- anomalie de la partie : au hasard en battle royale et en classé, sinon celle choisie au salon (ou aucune)
	local anom = pick.anom
	m.anom = anom
	CombatService.init(world, m.builder, seed, anom == "or")
	Vehicles.start(world, false)
	local late = m.schedule.phases[4]
	LootService.populate(anom == "or")
	m.start = workspace:GetServerTimeNow() + COUNTDOWN
	ReplicatedStorage:SetAttribute("MatchStart", m.start)
	-- calendrier de la chute pour le minuteur du HUD (secondes depuis le départ)
	local phases = {}
	for _, p in m.schedule.phases do
		table.insert(phases, { warn = p.warn, fall = p.fall })
	end
	ReplicatedStorage:SetAttribute("Schedule", HttpService:JSONEncode({ phases = phases, voidStart = m.schedule.voidStart }))
	-- carte pour la minicarte et la grande carte (secteurs, couleurs, noms, alerte et chute)
	ReplicatedStorage:SetAttribute("MapInfo", HttpService:JSONEncode(MapInfo.of(world, m.schedule)))
	Echo.init(world, m.start, if late then late.warn else math.huge)
	SectorEvents.start(world, seed, mapKey, { start = m.start, chaos = anom == "chaos" })
	Anomalies.start(anom, world, m.schedule, m.start)
	Contracts.start(world, m.schedule, m.start)
	Brain.visK = if anom == "brume" then (Config :: any).ANOM.visK else 1
	Drop.start(seed, m.start)
	m.ready = true
	setPhase("countdown")
	for _, p in Players:GetPlayers() do
		task.spawn(enlist, p)
	end
	task.wait(COUNTDOWN)
	-- classé : bots à la cote des joueurs (plus elle est haute, plus ils sont forts)
	local botElo = nil
	if ranked then
		local elos = {}
		for _, a in Actors.all() do
			table.insert(elos, a.elo or 1000)
		end
		botElo = Ranked.botBase(elos)
	end
	Bots.fill(world, math.max(0, pick.total - #Actors.alive()), botTeam, m.start, botElo, if cfg then cfg.botLevel else nil)
	m.total = #Actors.alive()
	ReplicatedStorage:SetAttribute("Total", m.total)
	setPhase("playing")
	Damage.arm() -- seul dans la partie : pas de victoire automatique
	m.conn = RunService.Heartbeat:Connect(function(dt)
		local t = workspace:GetServerTimeNow() - m.start
		Anomalies.tick(t, dt)
		Contracts.tick(t)
		updateHexes(m, t)
		SectorEvents.tick(t)
		Drop.update(Actors.alive())
		hazards(m, t)
		ReplicatedStorage:SetAttribute("Alive", Damage.aliveCount())
		if not m.ending and (Damage.aliveCount() == 0 or t > m.schedule.voidStart + 120) then
			task.spawn(Match.finish, 0)
		end
	end)
end

-- Fin de partie : résultats, puis chaque groupe repart ensemble vers un salon.
function Match.finish(winTeam: number, score: { number }?)
	local m = current
	if not m or m.ending then
		return
	end
	m.ending = true
	m.ready = false
	if m.conn then
		m.conn:Disconnect()
	end
	ReplicatedStorage:SetAttribute("WinTeam", winTeam)
	setPhase("ending")
	results(winTeam, score)
	task.wait(12)
	local groups = {}
	for _, p in Players:GetPlayers() do
		local party = partyOf[p.UserId]
		local key = if party then party.code else "solo" .. p.UserId
		groups[key] = groups[key] or { players = {}, data = { party = party } }
		table.insert(groups[key].players, p)
	end
	for _, g in groups do
		task.spawn(Teleport.toLobby, g.players, g.data)
	end
end

function Match.init()
	Remotes.event("Result")
	EmoteRelay.init()
	Resonance.init()
	GrappleRelay.init()
	Ping.init()
	-- cérémonie de promotion : équiper tout de suite le skin exclusif du rang (règles du casier)
	Remotes.event("PromoEquip").OnServerEvent:Connect(function(p, id)
		local prof = ProfileService.get(p)
		if prof and type(id) == "number" and LockerService.handle(prof, "equip", "skin", id) then
			task.spawn(ProfileService.save, p)
		end
	end)
	Damage.onWin(Match.finish)
	-- bac à sable : on repart au salon quand on veut (la partie ne finit jamais)
	Remotes.event("Leave").OnServerEvent:Connect(function(p)
		if current and current.sandbox then
			Teleport.toLobby({ p }, { party = partyOf[p.UserId] })
		end
	end)
	Remotes.event("Drop").OnServerEvent:Connect(function(p, what)
		local a = Actors.ofPlayer(p)
		if not a or a.st ~= "alive" then
			return
		end
		if what == "jump" then
			Drop.jump(a)
		elseif what == "glide" or what == "land" then
			Drop.state(a, what)
		end
	end)
	Players.PlayerAdded:Connect(function(p)
		readParty(p)
		enlist(p)
	end)
	for _, p in Players:GetPlayers() do
		readParty(p)
	end
	task.spawn(Match.start)
end

return Match

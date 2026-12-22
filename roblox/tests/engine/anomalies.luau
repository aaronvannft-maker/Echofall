-- Dans le vrai moteur : anomalies sur une vraie carte avec 4 bots — gravité lunaire (puis remise à la
-- normale), prime sur le meilleur tueur puis butin légendaire à sa mort, festin (PV rendus au tueur),
-- adrénaline (vitesse et régénération), reliquaire annoncé puis posé 14 s plus tard, ruée vers l'or.
local RS = game:GetService("ReplicatedStorage")
local SSS = game:GetService("ServerScriptService")
local HttpService = game:GetService("HttpService")
local CollectionService = game:GetService("CollectionService")
local out = { warnings = {} }
game:GetService("LogService").MessageOut:Connect(function(msg, kind)
	if (kind == Enum.MessageType.MessageWarning or kind == Enum.MessageType.MessageError) and #out.warnings < 8 then
		table.insert(out.warnings, string.sub(msg, 1, 200))
	end
end)
local ok, err = pcall(function()
	local Shared = RS:WaitForChild("Shared", 10)
	local lualib = require(Shared.Gen.lualib_bundle)
	local W = require(Shared.Gen.world)
	local Config = require(Shared.Gen.config)
	local Server = SSS:WaitForChild("Server")
	local Builder = require(Server.World.Builder)
	local CombatService = require(Server.Combat.CombatService)
	local LootService = require(Server.Combat.LootService)
	local Actors = require(Server.Combat.Actors)
	local Bots = require(Server.Bots)
	local Anomalies = require(Server.Anomalies)
	local Drop = require(Server.Drop)
	local seed = 31337
	local world = lualib.__TS__New(W.World, seed, { map = "archipel" })
	local b = Builder.build(world, "archipel", {})
	local sc = W.makeSchedule(world, seed, 1)
	world:applySchedule(sc)
	CombatService.init(world, b, seed, true)
	local start = workspace:GetServerTimeNow()
	Drop.start(seed, start)
	local team = 0
	Bots.fill(world, 4, function()
		team += 1
		return team
	end, start)
	local bots = {}
	for _, a in Actors.all() do
		a.drop = nil
		table.insert(bots, a)
	end
	out.bots = #bots
	-- lune puis normale
	Anomalies.start("lune", world, sc, start)
	out.moonGravity = workspace.Gravity
	Anomalies.start(nil, world, sc, start)
	out.normalGravity = workspace.Gravity
	-- prime
	Anomalies.start("primes", world, sc, start)
	local st = Anomalies.state()
	local top, killer = bots[1], bots[2]
	top.kills = 3
	killer.kills = 1
	Anomalies.tick(10, 0.1)
	out.bountyOn = st.bounty == top.id
	local before = (LootService.count())
	top.lastAtk, top.lastAtkT, top.lastWeapon = killer.id, os.clock(), "ar"
	Actors.die(top)
	task.wait(0.5)
	out.bountyCleared = st.bounty == 0
	out.bountyLoot = (LootService.count()) - before
	-- festin
	Anomalies.start("festin", world, sc, start)
	local victim, eater = bots[3], bots[2]
	eater.hum.Health = 30
	victim.lastAtk, victim.lastAtkT, victim.lastWeapon = eater.id, os.clock(), "ar"
	Actors.die(victim)
	task.wait(0.5)
	out.feastHp = eater.hum.Health
	out.feastShield = eater.sh
	-- adrénaline
	Anomalies.start("adrenaline", world, sc, start)
	local runner = bots[4]
	runner.hum.Health = 50
	Anomalies.tick(20, 1)
	out.adrenalineSpeed = runner.hum.WalkSpeed
	out.adrenalineHp = runner.hum.Health
	-- reliquaire
	Anomalies.start("reliques", world, sc, start)
	out.relicTimes = #Anomalies.state().relics
	local relicsBefore = 0
	for _, m in CollectionService:GetTagged("Crate") do
		if m:GetAttribute("Relic") then
			relicsBefore += 1
		end
	end
	Anomalies.tick(76, 0.1)
	task.wait(15)
	local relicsAfter = 0
	for _, m in CollectionService:GetTagged("Crate") do
		if m:GetAttribute("Relic") then
			relicsAfter += 1
		end
	end
	out.relicPlaced = relicsAfter - relicsBefore
	out.attr = RS:GetAttribute("Anomaly")
	out.keys = #(Config :: any).ANOMALY_KEYS
end)
out.ok, out.err = ok, if ok then nil else tostring(err)
return HttpService:JSONEncode(out)

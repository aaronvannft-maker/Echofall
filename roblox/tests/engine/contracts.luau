-- Dans le vrai moteur : contrats sur une vraie carte avec 4 bots, l'un d'eux joué comme un joueur —
-- proposition à 45 s, chasseur (élimination), artilleur (dégâts), pilleur (coffre ouvert), éclaireur
-- (balise atteinte), expiration ; chaque réussite pose sa récompense au sol.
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
	local Server = SSS:WaitForChild("Server")
	local Builder = require(Server.World.Builder)
	local CombatService = require(Server.Combat.CombatService)
	local LootService = require(Server.Combat.LootService)
	local Actors = require(Server.Combat.Actors)
	local Damage = require(Server.Combat.Damage)
	local Bots = require(Server.Bots)
	local Drop = require(Server.Drop)
	local Contracts = require(Server.Contracts)
	local S = 3
	local seed = 4242
	local world = lualib.__TS__New(W.World, seed, { map = "archipel" })
	local b = Builder.build(world, "archipel", {})
	local sc = W.makeSchedule(world, seed, 1)
	world:applySchedule(sc)
	CombatService.init(world, b, seed, false)
	LootService.populate(false)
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
	local A = bots[1]
	A.bot = false -- joué comme un joueur (sans objet Player)
	Contracts.start(world, sc, start)
	Contracts.tick(30)
	out.noneBefore45 = A.ctr == nil
	Contracts.tick(46)
	out.offered = A.ctr and A.ctr.k
	local loot0 = (LootService.count())
	-- chasseur
	A.ctr = { k = "chasse", n = 1, p = 0, untilT = start + 999 }
	local v = bots[3]
	v.lastAtk, v.lastAtkT, v.lastWeapon = A.id, os.clock(), "ar"
	Actors.die(v)
	task.wait(0.5)
	out.chasse = A.ctr == nil and A.ctrDone == 1
	-- artilleur
	A.ctr = { k = "degats", n = 50, p = 0, untilT = start + 999 }
	Damage.apply(bots[4], 60, A, "ar")
	out.degats = A.ctr == nil and A.ctrDone == 2
	-- pilleur : devant un coffre fermé
	A.ctr = { k = "pillage", n = 1, p = 0, untilT = start + 999 }
	for _, m in CollectionService:GetTagged("Crate") do
		if not m:GetAttribute("Opened") then
			A.root.CFrame = CFrame.new(m:GetAttribute("X"), m:GetAttribute("Y") + S, m:GetAttribute("Z"))
			out.opened = LootService.open(A, m:GetAttribute("Id"), false)
			break
		end
	end
	out.pillage = A.ctr == nil and A.ctrDone == 3
	-- éclaireur : on redemande jusqu'à tomber sur la balise, puis on y va
	local tries = 0
	repeat
		A.ctr, A.ctrNext, A.ctrLast = nil, 0, nil
		Contracts.tick(60)
		tries += 1
	until (A.ctr and A.ctr.k == "balise") or tries > 60
	local c = A.ctr
	out.baliseTries = tries
	if c and c.k == "balise" then
		out.baliseDist = math.floor(math.sqrt((c.x - A.root.Position.X / S) ^ 2 + (c.z - A.root.Position.Z / S) ^ 2))
		A.root.CFrame = CFrame.new(c.x * S, (c.y + 1) * S, c.z * S)
		Contracts.tick(61)
		out.balise = A.ctr == nil and A.ctrDone == 4
		out.rewardTier = math.min(3, A.ctrDone)
	end
	-- expiration
	A.ctr = { k = "chasse", n = 1, p = 0, untilT = start + 62 }
	Contracts.tick(63)
	out.expired = A.ctr == nil and A.ctrNext == 71
	out.rewardItems = (LootService.count()) - loot0
end)
out.ok, out.err = ok, if ok then nil else tostring(err)
return HttpService:JSONEncode(out)

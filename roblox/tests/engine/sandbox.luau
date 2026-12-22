-- Dans le vrai moteur : bac à sable avec 3 bots sur une petite carte — chacun dans son équipe, en vie
-- avec le pistolet tactique rare, 60 munitions légères et un pansement ; éliminé, un bot revient
-- 4 s plus tard, en pleine santé et rééquipé ; pas de victoire automatique.
local RS = game:GetService("ReplicatedStorage")
local SSS = game:GetService("ServerScriptService")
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
	local Actors = require(Server.Combat.Actors)
	local Damage = require(Server.Combat.Damage)
	local Sandbox = require(Server.Sandbox)
	local seed = 99
	local world = lualib.__TS__New(W.World, seed, { map = "archipel", arena = true })
	local b = Builder.build(world, "archipel", {})
	CombatService.init(world, b, seed, false)
	local team = 0
	local won = false
	Damage.onWin(function()
		won = true
	end)
	Sandbox.start({ world = world, start = workspace:GetServerTimeNow(), bots = 3, rnd = Random.new(5), newTeam = function()
		team += 1
		return team
	end })
	task.wait(1)
	local all = Actors.all()
	out.fighters = #all
	local teams, alive, kits = {}, 0, 0
	for _, a in all do
		teams[a.team] = true
		if a.st == "alive" and a.model then
			alive += 1
		end
		local s = a.inv.slots[1]
		if s and s.key == "aiguille" and s.rar == 1 and a.inv.ammo.light == 60 and a.inv.items.pansement == 1 then
			kits += 1
		end
	end
	local nTeams = 0
	for _ in teams do
		nTeams += 1
	end
	out.teams, out.alive, out.kits = nTeams, alive, kits
	local v = all[1]
	local oldModel = v.model
	Damage.apply(v, 500, all[2], "aiguille")
	out.deadAfterHit = v.st
	task.wait(4.6)
	out.respawned = v.st
	out.newBody = v.model ~= nil and v.model ~= oldModel
	out.health = v.hum and v.hum.Health
	out.kitBack = v.inv.slots[1] and v.inv.slots[1].key
	out.active = Sandbox.active()
	out.won = won
end)
out.ok = ok
out.err = if ok then nil else tostring(err)
return game:GetService("HttpService"):JSONEncode(out)

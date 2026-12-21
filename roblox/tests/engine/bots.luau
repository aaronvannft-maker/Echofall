-- Dans le vrai moteur : une mini-partie avec 8 bots sur une vraie carte (construction, butin, vaisseau),
-- pendant une minute : ils sautent, planent, atterrissent, ramassent, ouvrent des coffres et se battent.
local RS = game:GetService("ReplicatedStorage")
local SSS = game:GetService("ServerScriptService")
local HttpService = game:GetService("HttpService")
local out = { warnings = {} }
game:GetService("LogService").MessageOut:Connect(function(msg, kind)
	if (kind == Enum.MessageType.MessageWarning or kind == Enum.MessageType.MessageError) and #out.warnings < 12 then
		table.insert(out.warnings, string.sub(msg, 1, 200))
	end
end)
local ok, err = pcall(function()
	local Shared = RS:WaitForChild("Shared", 10)
	local lualib = require(Shared.Gen.lualib_bundle)
	local W = require(Shared.Gen.world)
	local Server = SSS:WaitForChild("Server")
	local Builder = require(Server.World.Builder)
	local Models = require(Server.World.Models)
	local CombatService = require(Server.Combat.CombatService)
	local LootService = require(Server.Combat.LootService)
	local Actors = require(Server.Combat.Actors)
	local Damage = require(Server.Combat.Damage)
	local Drop = require(Server.Drop)
	local Bots = require(Server.Bots)
	local seed = 2024
	local t0 = os.clock()
	local world = lualib.__TS__New(W.World, seed, { map = "archipel" })
	local b = Builder.build(world, "archipel", {})
	out.buildSeconds = os.clock() - t0
	local schedule = W.makeSchedule(world, seed, 1)
	world:applySchedule(schedule)
	Models.load(60, { "cargo_ship" })
	CombatService.init(world, b, seed, false)
	LootService.populate(false)
	out.loot = { LootService.count() }
	local start = workspace:GetServerTimeNow()
	Drop.start(seed, start)
	out.shipSeconds = Drop.duration()
	local team = 0
	Bots.fill(world, 8, function()
		team += 1
		return team
	end, start)
	Damage.arm()
	-- 1) sauts depuis le vaisseau (la physique ne tourne pas en session de test : on ne suit pas la chute)
	task.wait(16)
	local jumped = 0
	for _, a in Actors.all() do
		if a.drop ~= "ship" then
			jumped += 1
		end
	end
	out.jumpedAfter16s = jumped
	-- 2) au sol : chaque bot posé à côté d'une arme, deux par deux à quelques mètres l'un de l'autre
	local CollectionService = game:GetService("CollectionService")
	local guns = {}
	for _, m in CollectionService:GetTagged("Loot") do
		if m:GetAttribute("K") == "w" then
			table.insert(guns, m)
		end
	end
	out.groundGuns = #guns
	for i, a in Actors.all() do
		if a.drop == "ship" then
			Drop.jump(a)
		end
		local g = guns[math.floor((i - 1) / 2) * 7 + 1]
		if a.flight then
			a.flight.lv:Destroy()
			a.flight.att:Destroy()
			a.flight = nil
		end
		Drop.state(a, "land")
		local pos = g:GetPivot().Position + Vector3.new(if i % 2 == 0 then 12 else -12, 3, 0)
		-- chacun près de sa propre arme : la paire est à 8 m, la seconde arme de l'autre côté
		if i % 2 == 0 then
			local g2 = guns[math.floor((i - 1) / 2) * 7 + 2]
			LootService.add({ k = "w", key = g2:GetAttribute("Key"), rar = g2:GetAttribute("Rar"), n = 1 }, (pos.X - 4) / 3, g:GetPivot().Position.Y / 3, pos.Z / 3)
		end
		a.model:PivotTo(CFrame.lookAt(pos, g:GetPivot().Position + Vector3.new(0, 3, 0)))
		a.root.Anchored = true -- sans physique, on les tient en place
	end
	task.wait(4)
	local armed = 0
	for _, a in Actors.all() do
		if a.inv.slots[1] or a.inv.slots[2] then
			armed += 1
		end
	end
	out.armedAfter4s = armed
	-- les armes ramassées sont vides (comme le web) : munitions données pour le test du combat
	for _, a in Actors.all() do
		for _, k in { "light", "heavy", "shells", "energy" } do
			a.inv.ammo[k] = 90
		end
	end
	task.wait(15)
	local dealt, hurt = 0, 0
	for _, a in Actors.all() do
		dealt += a.dmg
		if a.hum.Health < 100 or a.sh < (a.model:GetAttribute("ShMax") or 0) then
			hurt += 1
		end
	end
	out.damageDealt = math.floor(dealt)
	out.hurtBots = hurt
	local bots = {}
	for _, a in Actors.all() do
		local p = if a.root then a.root.Position / 3 else Vector3.zero
		table.insert(bots, string.format("%s %s hp=%d sh=%d k=%d w1=%s w2=%s y=%.0f", a.name, a.st, if a.hum then a.hum.Health else -1, a.sh, a.kills, a.inv.slots[1] and a.inv.slots[1].key or "-", a.inv.slots[2] and a.inv.slots[2].key or "-", p.Y))
	end
	out.bots = bots
	out.lootAfter = { LootService.count() }
end)
out.ok, out.err = ok, if ok then nil else tostring(err)
print("[bots]", ok, err)
return HttpService:JSONEncode(out)

-- Dans le vrai moteur : Résonance — la jauge monte avec les dégâts infligés (0,2 par point) et le temps
-- passé en vie, plafonne à 100 ; la pulsation révèle les ennemis à moins de 75 m (pas ceux plus loin),
-- vide la jauge et compte pour les statistiques ; impossible avec une jauge vide.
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
	local Damage = require(Server.Combat.Damage)
	local Bots = require(Server.Bots)
	local Resonance = require(Server.Resonance)
	local S = 3
	local seed = 77
	local world = lualib.__TS__New(W.World, seed, { map = "archipel", arena = true })
	local b = Builder.build(world, "archipel", {})
	CombatService.init(world, b, seed, false)
	Resonance.init()
	local start = workspace:GetServerTimeNow()
	local function spawnAt(name, team, x, z)
		local a = Bots.add(world, name, team, start, Vector3.zero, 1)
		Bots.place(a, CFrame.new(x * S, (world:groundAt(x, z) + 3) * S, z * S))
		return a
	end
	local me = spawnAt("Moi", 1, 0, 0)
	me.bot = false -- compté comme un joueur pour la jauge
	local near = spawnAt("Proche", 2, 30, 0)
	local far = spawnAt("Loin", 2, 0, 120)
	out.resStart = me.res or 0
	Damage.apply(near, 50, me, "ar")
	out.resAfterHit = me.res
	out.botRes = near.res or 0
	Resonance.add(me, 500)
	out.resCapped = me.res
	out.attr = me.model:GetAttribute("Res")
	local ids = Resonance.pulse(me)
	out.found = ids and #ids or -1
	out.foundNear = ids ~= nil and table.find(ids, near.id) ~= nil
	out.foundFar = ids ~= nil and table.find(ids, far.id) ~= nil
	out.resAfterPulse = me.res
	out.pulses = me.pulses
	out.secondPulse = Resonance.pulse(me) == nil
	task.wait(1.6)
	out.passive = me.res
	-- lâcher depuis l'écran d'inventaire : l'arme tombe au sol devant soi, on revient aux poings
	local Items = require(Server.Combat.Items)
	local Inventory = require(Shared.Logic.Inventory)
	Inventory.take(me.inv, { k = "w", key = "strate", rar = 2, n = 1 })
	local LootService = require(Server.Combat.LootService)
	local n0 = LootService.count()
	Items.drop(me, "w", 1)
	out.dropSlot = me.inv.slots[1] == false
	out.dropActive = me.inv.active
	out.dropLoot = LootService.count() - n0
	Items.drop(me, "w", 1)
	out.dropTwice = LootService.count() - n0
end)
out.ok = ok
out.err = if ok then nil else tostring(err)
return game:GetService("HttpService"):JSONEncode(out)

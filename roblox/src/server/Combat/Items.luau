--!nonstrict
-- Ramasser, ouvrir un coffre, se soigner, lancer une grenade (src/game.js : applyLoot, startUse, throwGrenade).
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Data.Config)
local Combat = require(ReplicatedStorage.Shared.Logic.Combat)
local Inventory = require(ReplicatedStorage.Shared.Logic.Inventory)
local Scale = require(ReplicatedStorage.Shared.World.Scale)
local Actors = require(script.Parent.Actors)
local LootService = require(script.Parent.LootService)
local Weapons = require(script.Parent.Weapons)
local Explosives = require(script.Parent.Explosives)
local Remotes = require(script.Parent.Parent.Remotes)

local S = Scale.S
local Items = {}
local gotRemote = Remotes.event("Got")
local toast = Remotes.event("Toast")

function Items.take(a, id: number)
	local before = Inventory.weapon(a.inv)
	local res = LootService.take(a, id)
	if not res then
		return
	end
	if res.armor then
		Actors.setShield(a, a.sh)
	end
	if Inventory.weapon(a.inv) ~= before or res.fused then
		Weapons.interrupt(a)
		Actors.equip(a)
	end
	if a.player then
		gotRemote:FireClient(a.player, { fused = res.fused, armor = res.armor })
	end
	Actors.sync(a)
	if res.reload then
		Weapons.reload(a)
	end
end

-- lâcher depuis l'écran d'inventaire : l'objet tombe devant soi
function Items.drop(a, kind: string, arg: any)
	if not a.root or a.drop ~= nil or a.veh ~= nil then
		return
	end
	local before = Inventory.weapon(a.inv)
	local it = Inventory.drop(a.inv, kind, arg)
	if not it then
		return
	end
	local p = (a.root.Position + a.root.CFrame.LookVector * 1.2 * S) / S
	LootService.around({ it }, p.X, p.Y - 1, p.Z, true)
	if Inventory.weapon(a.inv) ~= before then
		Weapons.interrupt(a)
		Actors.equip(a)
	end
	Actors.sync(a)
end

function Items.open(a, id: number, gold: boolean?)
	LootService.open(a, id, gold)
end

-- Soin ou bouclier : quelques secondes d'application, annulées par un tir ou un changement d'arme
function Items.use(a, key: string)
	if type(key) ~= "string" or not Config.ITEMS[key] then
		return
	end
	local it = Config.ITEMS[key]
	if it.kind == "throw" then
		return
	end
	local ok, why = Inventory.canUse(a.inv, key, Actors.hp(a), a.sh)
	if not ok then
		if a.player then
			toast:FireClient(a.player, why)
		end
		return
	end
	Weapons.interrupt(a)
	a.w.useUntil = os.clock() + it.time
	a.w.useKey = key
	local tok = a.w.tok
	Actors.sync(a)
	task.delay(it.time, function()
		if a.w.tok ~= tok or a.st ~= "alive" or not a.hum or a.inv.items[key] <= 0 then
			return
		end
		a.inv.items[key] -= 1
		local hp, sh = Combat.heal(key, a.hum.Health, a.sh, Actors.shieldMax(a))
		a.hum.Health = hp
		Actors.setShield(a, sh)
		a.w.useUntil = 0
		a.w.useKey = nil
		Actors.sync(a)
	end)
end

function Items.cancel(a)
	if a.w.useUntil > 0 or a.w.reloadUntil > 0 then
		Weapons.interrupt(a)
		Actors.sync(a)
	end
end

-- Grenade lancée depuis les yeux du joueur, vers dir (lancer en cloche, comme le web)
function Items.throw(a, key: string, dir: Vector3)
	if (key ~= "onde" and key ~= "brume") or typeof(dir) ~= "Vector3" or dir.Magnitude < 0.1 then
		return
	end
	local now = os.clock()
	if a.inv.items[key] <= 0 or now < (a.w.throwT or 0) then
		return
	end
	local head = Actors.head(a)
	if not head then
		return
	end
	a.w.throwT = now + 0.8
	a.inv.items[key] -= 1
	local f = dir.Unit
	f = (f + Vector3.new(0, 0.25, 0)).Unit
	local o = head / S + f * 0.6
	local vel = if a.root then a.root.AssemblyLinearVelocity / S else Vector3.zero
	local v = f * 19 + Vector3.new(vel.X * 0.5, 0, vel.Z * 0.5)
	Explosives.launch(key, o, v, a, 35, 5)
	Actors.sync(a)
end

return Items

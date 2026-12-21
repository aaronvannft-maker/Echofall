-- Combat dans le vrai moteur Roblox (lancé par scripts/engine.mjs) : armes assemblées, arme en main d'un
-- personnage R15, ramassage, tir validé par le serveur (dégâts, bouclier, tête), mort, butin lâché, grenade.
local Players = game:GetService("Players")
local RS = game:GetService("ReplicatedStorage")
local SSS = game:GetService("ServerScriptService")
local HttpService = game:GetService("HttpService")
local out = {}

local ok, err = pcall(function()
	local Server = SSS.Server
	local Models = require(Server.World.Models)
	local Guns = require(Server.Combat.Guns)
	local Actors = require(Server.Combat.Actors)
	local LootService = require(Server.Combat.LootService)
	local Items = require(Server.Combat.Items)
	local Weapons = require(Server.Combat.Weapons)
	local Explosives = require(Server.Combat.Explosives)
	local Damage = require(Server.Combat.Damage)

	local names = {}
	for k in require(RS.Shared.Data.Config).WEAPONS do
		if k ~= "fists" then
			table.insert(names, "gun_" .. k)
		end
	end
	table.insert(names, "crate")
	table.insert(names, "chest")
	local t0 = os.clock()
	Models.load(90, names)
	out.loadSeconds = os.clock() - t0
	out.failed = Models.failed
	Guns.build()
	out.guns = {}
	for _, g in RS.Guns:GetChildren() do
		local size = g:GetExtentsSize()
		out.guns[g.Name] = string.format("%d parts, %.2fx%.2fx%.2f", #g:GetChildren(), size.X, size.Y, size.Z)
	end

	-- monde factice : sol plat à y = 0
	local floor = Instance.new("Part")
	floor.Anchored = true
	floor.Size = Vector3.new(400, 2, 400)
	floor.Position = Vector3.new(0, -1, 0)
	floor.Parent = workspace
	local world = {
		hexAt = function()
			return nil
		end,
		groundAt = function()
			return 0
		end,
		lootSpots = {},
		crates = { { id = 1, x = 10, y = 0, z = 10, hex = -1, ry = 0 } },
	}
	LootService.init(world, { hexModels = {} }, 42)
	Explosives.init(world)
	LootService.populate(false)

	local function rig(name: string, at: Vector3)
		local m = Players:CreateHumanoidModelFromDescription(Instance.new("HumanoidDescription"), Enum.HumanoidRigType.R15)
		m.Name = name
		m:PivotTo(CFrame.new(at))
		m.Parent = workspace
		return m
	end
	local A = Actors.new("Tireur", 1, true, nil)
	local B = Actors.new("Cible", 2, true, nil)
	Actors.attach(A, rig("A", Vector3.new(0, 3, 0)))
	Actors.attach(B, rig("B", Vector3.new(0, 3, -30)))
	task.wait(0.5)

	-- ramassage : fusil d'assaut + munitions + plaque
	local idW = LootService.add({ k = "w", key = "strate", rar = 3, n = 1 }, 0.5, 0.05, 0)
	local idA = LootService.add({ k = "a", key = "heavy", rar = 0, n = 60 }, 0.5, 0.05, 0.5)
	Items.take(A, idW)
	Items.take(A, idA)
	task.wait(2.3) -- rechargement automatique (2,1 s)
	out.slot = A.inv.slots[1]
	out.ammo = A.inv.ammo.heavy
	local tool = A.model:FindFirstChildOfClass("Tool")
	out.tool = tool and tool.Name
	if tool then
		local hand = A.model:FindFirstChild("RightHand")
		local h = tool:FindFirstChild("Handle")
		out.toolToHand = h and hand and (h.Position - hand.Position).Magnitude
		out.toolLook = h and { h.CFrame.LookVector.X, h.CFrame.LookVector.Y, h.CFrame.LookVector.Z }
		local grip = hand and hand:FindFirstChild("RightGripAttachment")
		out.gripCF = grip and tostring(grip.CFrame)
	end
	out.lootLeft = select(1, LootService.count())

	-- tir : 3 balles dans le corps (légendaire : 19 x 1,4 = 26,6), puis une à la tête
	B.sh = 0
	B.inv.armor = 1
	Actors.setShield(B, 50)
	local head = Actors.head(A)
	local target = B.root.Position
	local dir = (target - head).Unit
	local fired = 0
	for _ = 1, 3 do
		if Weapons.fire(A, "strate", head, dir, { { id = B.id, head = false, at = target } }, { target }) then
			fired += 1
		end
		task.wait(0.11)
	end
	out.fired = fired
	out.afterBody = { hp = B.hum.Health, sh = B.sh }
	Weapons.fire(A, "strate", head, dir, { { id = B.id, head = true, at = target } }, { target })
	task.wait(0.2)
	out.afterHead = { hp = B.hum.Health, st = B.st, dead = B.model:GetAttribute("Dead") }
	-- tir trop rapide refusé (cadence)
	out.spam = Weapons.fire(A, "strate", head, dir, {}, {}) and Weapons.fire(A, "strate", head, dir, {}, {}) and Weapons.fire(A, "strate", head, dir, {}, {})
	-- mort : achever, butin lâché
	if B.st == "alive" then
		Damage.apply(B, 500, A, "strate", false)
	end
	task.wait(0.5)
	out.dead = B.st
	out.kills = A.kills
	out.lootAfterDeath = select(1, LootService.count())

	-- grenade à onde sur une 3e cible
	local C = Actors.new("Cible2", 3, true, nil)
	Actors.attach(C, rig("C", Vector3.new(12, 3, 0)))
	task.wait(0.3)
	A.inv.items.onde = 1
	Items.throw(A, "onde", (C.root.Position - Vector3.new(0, 4, 0) - head).Unit)
	out.thrown = A.inv.items.onde
	-- explosion à 1 m de la cible : dégâts de zone (100 % au centre, 40 % au bord)
	Explosives.explode("onde", C.root.Position / 3 + Vector3.new(1, 0, 0), 35, 5, A)
	task.wait(0.2)
	out.grenade = C.hum.Health
	-- coffre
	A.model:PivotTo(CFrame.new(10 * 3, 3, 10 * 3 + 3))
	task.wait(0.2)
	Items.open(A, 1, false)
	out.lootAfterCrate = select(1, LootService.count())

	-- Écho : D tombe à 0 PV → devient un Écho (3 éclats), ramasse ses éclats → revient à 50 PV
	local Echo = require(Server.Combat.Echo)
	Echo.init(world, workspace:GetServerTimeNow(), 1e9)
	local D = Actors.new("Fantome", 4, true, nil)
	Actors.attach(D, rig("D", Vector3.new(-30, 3, 0)))
	task.wait(0.3)
	D.inv.items.kit = 2
	Damage.apply(D, 150, A, "strate", false, D.root.Position)
	out.echoState = D.st
	out.echoAttr = D.model:GetAttribute("Echo") ~= nil
	out.echoShards = #Echo.shardsOf(D)
	out.echoDropped = D.inv.items.kit
	out.echoKills = A.kills
	out.aliveWithEcho = Damage.aliveCount()
	for _, part in Echo.shardsOf(D) do
		D.root.Anchored = true
		D.model:PivotTo(CFrame.new(part.Position))
		task.wait(0.1)
	end
	task.wait(0.2)
	out.revived = { st = D.st, hp = D.hum.Health, echo = D.model:GetAttribute("Echo") }
	-- second Écho impossible : mort définitive
	Damage.apply(D, 150, A, "strate", false, D.root.Position)
	task.wait(0.3)
	out.secondDeath = D.st
	-- un Écho touché perd ses 40 PV d'Écho puis est dispersé
	local F = Actors.new("Fantome2", 5, true, nil)
	Actors.attach(F, rig("F", Vector3.new(-50, 3, 0)))
	task.wait(0.3)
	Damage.apply(F, 150, A, "strate", false)
	Damage.apply(F, 25, A, "strate", false)
	out.echoHp = F.echoHp
	Damage.apply(F, 25, A, "strate", false)
	task.wait(0.3)
	out.dispersed = F.st
end)
out.ok, out.err = ok, if ok then nil else tostring(err)
print("[combat]", ok, err)
return HttpService:JSONEncode(out)

--!nonstrict
-- Tir et gestes de combat du joueur : tir (coup par coup ou automatique, plombs du fusil à pompe,
-- dispersion hanche/visée), visée, rechargement, changement d'arme, soins, grenades.
-- Le client vise et trouve ce qu'il touche ; le serveur vérifie tout et calcule les dégâts.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local Config = require(ReplicatedStorage.Shared.Data.Config)
local Inventory = require(ReplicatedStorage.Shared.Logic.Inventory)
local Rarity = require(ReplicatedStorage.Shared.Logic.Rarity)
local Scale = require(ReplicatedStorage.Shared.World.Scale)
local Net = require(script.Parent.Net)
local State = require(script.Parent.State)
local Controls = require(script.Parent.Controls)
local Viewmodel = require(script.Parent.Viewmodel)
local Fx = require(script.Parent.Fx)
local Sfx = require(script.Parent.Parent.Sfx)
local Settings = require(script.Parent.Parent.Settings)

local S = Scale.S
local Shooter = {}
Shooter.ads = false
Shooter.recoil = 0 -- recul de caméra (radians), retombe tout seul
Shooter.enabled = false

local lastShot = 0
local firing = false
local onToast: ((string) -> ())? = nil
local player = Players.LocalPlayer

function Shooter.onToast(fn: (string) -> ())
	onToast = fn
end

local function toast(key: string)
	if onToast then
		onToast(key)
	end
end

local function myChar(): Model?
	return player.Character
end

local function params(): RaycastParams
	local rp = RaycastParams.new()
	rp.FilterType = Enum.RaycastFilterType.Exclude
	local skip = { workspace.CurrentCamera }
	local char = myChar()
	if char then
		table.insert(skip, char)
	end
	for _, name in { "MatchFx", "LooseLoot" } do
		local f = workspace:FindFirstChild(name)
		if f then
			table.insert(skip, f)
		end
	end
	rp.FilterDescendantsInstances = skip
	rp.IgnoreWater = true
	return rp
end

-- combattant touché : le modèle qui porte l'attribut Actor (et s'il s'agit de la tête)
local function victimOf(inst: Instance): (Model?, boolean)
	local m = inst:FindFirstAncestorOfClass("Model")
	while m and m:GetAttribute("Actor") == nil do
		m = m:FindFirstAncestorOfClass("Model")
	end
	if not m or m:GetAttribute("Dead") then
		return nil, false
	end
	local head = inst.Name == "Head" or (inst.Parent and inst.Parent:IsA("Accessory")) or false
	return m, head
end

local function spreadDir(dir: Vector3, spread: number): Vector3
	if spread <= 0 then
		return dir
	end
	local cf = CFrame.lookAt(Vector3.zero, dir)
	local a = math.random() * math.pi * 2
	local r = math.sqrt(math.random()) * spread
	return (cf * CFrame.Angles(math.sin(a) * r, math.cos(a) * r, 0)).LookVector
end

local function moving(): boolean
	local char = myChar()
	local hum = char and char:FindFirstChildOfClass("Humanoid")
	return hum ~= nil and hum.MoveDirection.Magnitude > 0.1
end

-- recharge : bruit de culasse, puis demande au serveur
local function reload()
	Sfx.play("reload")
	Net.act("reload")
end

local function shoot()
	local key = State.activeKey()
	local W = Config.WEAPONS[key]
	local inv = State.inv
	if not W or os.clock() < (inv.reloadEnd or 0) then
		return
	end
	local now = os.clock()
	if now - lastShot < 60 / W.rpm then
		return
	end
	local slot = State.weapon()
	if slot and slot.mag <= 0 then
		if (inv.ammo[W.ammo] or 0) > 0 then
			reload()
		else
			Sfx.play("dry")
			toast("no_ammo")
		end
		return
	end
	lastShot = now
	Sfx.play(if W.melee then "punch" else "shot_" .. key)
	if slot then
		slot.mag -= 1
		State.notify()
	end
	local cam = workspace.CurrentCamera
	local origin = cam.CFrame.Position
	local look = cam.CFrame.LookVector
	if W.melee then
		Viewmodel.punch()
	else
		Viewmodel.kick(math.clamp(W.recoil * 12, 0.2, 1))
		Shooter.recoil += W.recoil * (if Shooter.ads then 0.6 else 1)
	end
	if W.proj then
		Net.act("fire", key, origin, look, {}, {})
		return
	end
	local spread = if W.melee then 0 elseif Shooter.ads then W.ads else W.hip * (if moving() then 1.3 else 1)
	local range = (if W.melee then W.range + 1.2 else W.range * 1.5) * S
	local rp = params()
	local hits, ends = {}, {}
	local muzzle = Viewmodel.muzzle()
	local color = Rarity.color(if slot then slot.rar else 0):Lerp(Color3.new(1, 0.95, 0.7), 0.5)
	for _ = 1, W.pellets or 1 do
		local dir = spreadDir(look, spread)
		local res = workspace:Raycast(origin, dir * range, rp)
		local hitPos = if res then res.Position else origin + dir * range
		if res then
			local m, head = victimOf(res.Instance)
			if m then
				table.insert(hits, { id = m:GetAttribute("Actor"), head = head, at = res.Position })
			elseif not W.melee then
				Fx.spark(res.Position, color)
			end
		end
		if not W.melee then
			if #ends < 4 then
				table.insert(ends, hitPos)
			end
			Fx.tracer(muzzle, hitPos, color)
		end
	end
	Net.act("fire", key, origin, look, hits, ends)
	if slot and slot.mag <= 0 and (inv.ammo[W.ammo] or 0) > 0 then
		task.delay(0.25, function()
			reload()
		end)
	end
end

-- soins : la meilleure option ou un objet précis ; le serveur répond avec la raison d'un refus
local function use(key: string?)
	local inv = State.inv
	local k = key
	if k == "healBest" or k == "shieldBest" then
		local char = myChar()
		local hum = char and char:FindFirstChildOfClass("Humanoid")
		local hp = if hum then hum.Health else 100
		local sh = if char then char:GetAttribute("Sh") or 0 else 0
		k = Inventory.bestUse(inv, if k == "healBest" then "heal" else "shield", hp, sh)
	end
	Sfx.play("healing")
	Net.act("use", k)
end
Shooter.use = use

local function throw(key: string)
	if (State.inv.items[key] or 0) <= 0 then
		toast("u_none")
		return
	end
	Sfx.play("throw")
	Net.act("throw", key, workspace.CurrentCamera.CFrame.LookVector)
end

function Shooter.init()
	Controls.on("fire", function(down)
		firing = down
		if down and Shooter.enabled then
			shoot()
		end
	end)
	Controls.on("ads", function(down)
		if Settings.get("adsHold") then
			Shooter.ads = down and Shooter.enabled
		elseif down then -- visée en bascule (paramètres)
			Shooter.ads = not Shooter.ads and Shooter.enabled
		end
	end)
	Controls.on("reload", function(down)
		if down and Shooter.enabled then
			reload()
		end
	end)
	for i, action in { "slot1", "slot2", "slot3" } do
		Controls.on(action, function(down)
			if down and Shooter.enabled then
				Net.act("switch", i)
			end
		end)
	end
	Controls.on("swap", function(down)
		if down and Shooter.enabled then
			local a = State.inv.active
			Net.act("switch", if a == 1 then 2 else 1)
		end
	end)
	local uses = { heal1 = "pansement", heal2 = "kit", shield1 = "cellule", shield2 = "batterie", healBest = "healBest", shieldBest = "shieldBest" }
	for action, key in uses do
		Controls.on(action, function(down)
			if down and Shooter.enabled then
				use(key)
			end
		end)
	end
	Controls.on("grenade", function(down)
		if down and Shooter.enabled then
			throw("onde")
		end
	end)
	Controls.on("smoke", function(down)
		if down and Shooter.enabled then
			throw("brume")
		end
	end)
	-- tir automatique tant que la gâchette est tenue ; le recul de caméra retombe
	RunService.Heartbeat:Connect(function(dt)
		Shooter.recoil *= math.exp(-dt * 8)
		if firing and Shooter.enabled then
			local W = Config.WEAPONS[State.activeKey()]
			if W and W.auto then
				shoot()
			end
		end
	end)
	Net.event("Toast").OnClientEvent:Connect(function(key)
		if type(key) == "string" then
			toast(key)
		end
	end)
end

return Shooter

--!nonstrict
-- Dégâts et éliminations, comme le serveur du web (src/server.js : damage, kill, onDead, checkWin) :
-- le bouclier encaisse avant les PV, pas de tir allié ; à la mort, fil des éliminations, butin lâché,
-- place au classement ; quand il ne reste qu'une équipe, la partie est gagnée.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Combat = require(ReplicatedStorage.Shared.Logic.Combat)
local Inventory = require(ReplicatedStorage.Shared.Logic.Inventory)
local Scale = require(ReplicatedStorage.Shared.World.Scale)
local Actors = require(script.Parent.Actors)
local LootService = require(script.Parent.LootService)
local Echo = require(script.Parent.Echo)
local Remotes = require(script.Parent.Parent.Remotes)

local S = Scale.S
local Damage = {}
local hitRemote = Remotes.event("Hit") -- au tireur : touche confirmée
local hurtRemote = Remotes.event("Hurt") -- à la victime : d'où viennent les coups
local feedRemote = Remotes.event("Feed") -- à tous : éliminations
local onWin: ((team: number) -> ())? = nil
local ended = false
-- règle de mode (arène) : modifie les dégâts reçus (0 : aucun) ; nil hors arène
Damage.scale = nil :: ((any, number, any, string) -> number)?
local armed = false -- la victoire n'est surveillée qu'une fois le combat lancé avec au moins deux équipes

-- équipes encore en vie
function Damage.teamsAlive(): { [number]: number }
	local t = {}
	for _, a in Actors.all() do
		if a.st == "alive" or a.st == "echo" then
			t[a.team] = (t[a.team] or 0) + 1
		end
	end
	return t
end

function Damage.aliveCount(): number
	local n = 0
	for _, a in Actors.all() do
		if a.st == "alive" or a.st == "echo" then
			n += 1
		end
	end
	return n
end

local onKill, onHit = {}, {}

-- abonnés : élimination créditée (tueur, victime) et dégâts infligés (attaquant, victime, montant)
function Damage.onKill(fn: (any, any) -> ())
	table.insert(onKill, fn)
end

function Damage.onHit(fn: (any, any, number) -> ())
	table.insert(onHit, fn)
end

local function credit(killer, head: boolean?, victim)
	for _, fn in onKill do
		task.spawn(fn, killer, victim)
	end
	killer.kills += 1
	if head then
		killer.heads = (killer.heads or 0) + 1
	end
	if killer.model then
		killer.model:SetAttribute("Kills", killer.kills)
	end
end

-- Première élimination : le combattant devient un Écho (l'élimination est comptée tout de suite)
local function knock(v, att, w: string, head: boolean?)
	if att and att ~= v then
		credit(att, head, v)
	end
	feedRemote:FireAllClients({
		k = if att and att ~= v then att.name else nil,
		v = v.name,
		vt = v.team,
		w = w,
		head = head == true,
		echo = true,
		left = Damage.aliveCount(),
	})
	Echo.start(v)
end

-- Inflige amt à v. att : combattant responsable (nil : le monde). Rend les dégâts réellement pris.
function Damage.apply(v, amt: number, att, w: string, head: boolean?, at: Vector3?): number
	if ended or (v.st ~= "alive" and v.st ~= "echo") or not v.hum or amt <= 0 then
		return 0
	end
	if att and att ~= v and att.team == v.team then
		return 0
	end
	if Damage.scale then
		amt = Damage.scale(v, amt, att, w)
		if amt <= 0 then
			return 0
		end
	end
	if v.st == "echo" then
		return Echo.hit(v, amt, att, head, at)
	end
	local hadShield = v.sh > 0
	v.lastWeapon = w
	v.lastHead = head == true
	local hp, sh, took = Combat.hurt(v.hum.Health, v.sh, amt)
	Actors.setShield(v, sh)
	if att and att ~= v then
		v.lastAtk = att.id
		v.lastAtkT = os.clock()
		att.dmg += took
		for _, fn in onHit do
			fn(att, v, took)
		end
	end
	local kill = hp <= 0
	if att and att.player and att ~= v then
		hitRemote:FireClient(att.player, { amt = math.floor(took + 0.5), head = head == true, shield = hadShield, kill = kill, at = at })
	end
	if v.player and att and att.root then
		hurtRemote:FireClient(v.player, { from = att.root.Position, amt = took })
	end
	if kill and Echo.can(v, w) then
		knock(v, att, w, head)
		return took
	end
	v.hum.Health = hp
	if kill then
		Actors.die(v)
	end
	return took
end

-- Le combattant meurt (PV à 0) : crédit de l'élimination, fil, butin au sol, classement
local function onDeath(a)
	if a.st == "dead" then
		return
	end
	a.st = "dead"
	a.place = Damage.aliveCount() + 1
	local killer = if a.lastAtk and os.clock() - a.lastAtkT < 8 then Actors.get(a.lastAtk) else nil
	if a.lastWeapon == "fade" then
		killer = nil
	end
	-- après un Écho, l'élimination a déjà été comptée au premier coup fatal
	if killer and killer ~= a and not a.echoUsed then
		credit(killer, a.lastHead, a)
	end
	if a.model then
		a.model:SetAttribute("Dead", true)
	end
	feedRemote:FireAllClients({
		k = if killer then killer.name else nil,
		kt = if killer then killer.team else nil,
		v = a.name,
		vt = a.team,
		w = a.lastWeapon or "void",
		head = a.lastHead == true,
		left = Damage.aliveCount(),
	})
	-- tout ce qu'il portait tombe au sol
	local root = a.root
	if root and root.Position.Y > -80 * S then
		local p = root.Position / S
		LootService.around(Inventory.all(a.inv), p.X, p.Y - 1, p.Z)
	end
	a.inv = Inventory.new()
	Damage.checkWin()
end

function Damage.checkWin()
	if ended or not armed then
		return
	end
	local teams, n, last = Damage.teamsAlive(), 0, nil
	for t in teams do
		n += 1
		last = t
	end
	if n <= 1 then
		ended = true
		for _, a in Actors.all() do
			if a.st == "alive" then
				a.place = 1
			end
		end
		if onWin then
			task.spawn(onWin, last or 0)
		end
	end
end

-- Active la surveillance de la victoire (début du combat) ; renvoie false s'il n'y a qu'une équipe
function Damage.arm(): boolean
	local n = 0
	for _ in Damage.teamsAlive() do
		n += 1
	end
	armed = n > 1
	return armed
end

function Damage.onWin(fn: (number) -> ())
	onWin = fn
end

function Damage.ended(): boolean
	return ended
end

Actors.onDied(onDeath)
Echo.onFinal(Actors.die)

return Damage

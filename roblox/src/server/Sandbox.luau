--!nonstrict
-- Bac à sable, comme le serveur du web (game = 'sandbox') : pas de Chute ni de fin, chacun pour soi,
-- avec ou sans bots. On réapparaît 4 s après chaque élimination, en chute libre à 70 m au-dessus d'un
-- endroit au hasard (planeur possible), avec un pistolet tactique rare, 60 munitions légères et un
-- pansement (web : respawn). Les bots réapparaissent au sol.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Gen.config)
local Scale = require(ReplicatedStorage.Shared.World.Scale)
local Actors = require(script.Parent.Combat.Actors)
local Bots = require(script.Parent.Bots)
local Drop = require(script.Parent.Drop)
local Respawn = require(script.Parent.Respawn)

local S = Scale.S
local RESPAWN = 4 -- secondes
local DROP_H = 70 -- mètres au-dessus du sol
local BOT_LEVEL = 1
local KIT = {
	slots = { { key = "aiguille", rar = 1, mag = 14 }, false },
	ammo = { light = 60, heavy = 0, shells = 0, energy = 0 },
	items = { pansement = 1, kit = 0, cellule = 0, batterie = 0, onde = 0, brume = 0 },
	armor = -1,
}
local Sandbox = {}
local B = nil -- état (nil hors bac à sable)

-- endroit au hasard sur un secteur : (x, z, hauteur du sol) en mètres
local function spot(): (number, number, number)
	local world = B.world
	local h = world.hexes[B.rnd:NextInteger(1, #world.hexes)]
	local x, z = h.cx + B.rnd:NextNumber(-30, 30), h.cz + B.rnd:NextNumber(-30, 30)
	local g = world:groundAt(x, z)
	return x, z, if g and g == g and g > -1e6 then math.max(g, 0) else 0
end

local function spawn(a)
	if not B or a.left or (a.player and not a.player.Parent) then
		return
	end
	local x, z, g = spot()
	a.st, a.dying, a.echoUsed, a.lastAtk = "alive", nil, true, nil
	Respawn.equip(a, KIT)
	local look = Vector3.new(x + B.rnd:NextNumber(-1, 1), 0, z + B.rnd:NextNumber(-1, 1)) * S
	if a.bot then
		Respawn.body(a, Vector3.new(x, g + 0.2, z) * S, look)
	else
		Respawn.body(a, Vector3.new(x, g + DROP_H, z) * S, look)
		Drop.fall(a)
	end
	if a.hum then
		a.hum.Health = a.hum.MaxHealth
	end
	Actors.setShield(a, 0)
	Actors.equip(a)
	Actors.sync(a)
end

-- opts : { world, start (heure serveur du départ), bots (nombre, 0 = sans), rnd, newTeam () -> équipe }
function Sandbox.start(opts)
	B = { world = opts.world, rnd = opts.rnd, newTeam = opts.newTeam }
	for _, p in Players:GetPlayers() do
		task.spawn(spawn, Respawn.newPlayer(p, opts.newTeam()))
	end
	local names = table.clone(Config.BOT_NAMES)
	local center = Vector3.new(0, opts.world:groundAt(0, 0), 0)
	for _ = 1, opts.bots do
		local name = table.remove(names, B.rnd:NextInteger(1, #names)) or "Bot"
		task.spawn(spawn, Bots.add(opts.world, name, opts.newTeam(), opts.start, center, opts.botLevel or BOT_LEVEL))
	end
	Actors.onDied(function(a)
		task.delay(RESPAWN, function()
			if a.st == "dead" then
				spawn(a)
			end
		end)
	end)
end

-- joueur arrivé en cours de partie : il entre tout de suite
function Sandbox.join(p: Player)
	if not B or Actors.ofPlayer(p) or not p.Parent then
		return
	end
	spawn(Respawn.newPlayer(p, B.newTeam()))
end

function Sandbox.active(): boolean
	return B ~= nil
end

return Sandbox

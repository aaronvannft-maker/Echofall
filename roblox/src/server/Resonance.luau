--!nonstrict
-- Résonance, comme le serveur du web (src/server.js : res, case 'pulse') : la jauge monte avec les dégâts
-- infligés (0,2 par point), les éliminations (+40), le temps passé en vie (0,35 par seconde), une prime
-- abattue (pleine) et un contrat réussi (+50). Pleine, [Q] déclenche une pulsation : les ennemis à moins
-- de 75 m sont révélés à son équipe pendant 6 s, et chacun d'eux voit d'où elle vient.
local RunService = game:GetService("RunService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Data.Config)
local Scale = require(ReplicatedStorage.Shared.World.Scale)
local Actors = require(script.Parent.Combat.Actors)
local Damage = require(script.Parent.Combat.Damage)
local Remotes = require(script.Parent.Remotes)

local S = Scale.S
local R = Config.RESONANCE
local Resonance = {}

-- ajoute n à la jauge de a (plafonnée à 100) ; le personnage porte la valeur entière (attribut « Res »)
function Resonance.add(a, n: number)
	if not a or a.bot then
		return
	end
	a.res = math.clamp((a.res or 0) + n, 0, 100)
	if a.model and a.model:GetAttribute("Res") ~= math.floor(a.res) then
		a.model:SetAttribute("Res", math.floor(a.res))
	end
end

-- pulsation de a : rend les identifiants des ennemis révélés, nil si la jauge n'est pas pleine
function Resonance.pulse(a): { number }?
	if not a or a.st ~= "alive" or not a.root or (a.res or 0) < 100 then
		return nil
	end
	Resonance.add(a, -100)
	a.pulses = (a.pulses or 0) + 1
	local here = a.root.Position
	local ids = {}
	for _, o in Actors.all() do
		if o.team ~= a.team and o.st ~= "dead" and o.root then
			local d = Vector2.new(o.root.Position.X - here.X, o.root.Position.Z - here.Z).Magnitude / S
			if d < R.radius then
				table.insert(ids, o.id)
			end
		end
	end
	Remotes.event("Pulse"):FireAllClients({ a = a.id, name = a.name, team = a.team, ids = ids, at = here })
	return ids
end

function Resonance.init()
	Damage.onHit(function(att, _v, took)
		Resonance.add(att, took * R.perDmg)
	end)
	Damage.onKill(function(killer)
		Resonance.add(killer, R.perKill)
	end)
	Remotes.event("Pulse").OnServerEvent:Connect(function(p)
		Resonance.pulse(Actors.ofPlayer(p))
	end)
	local acc = 0
	RunService.Heartbeat:Connect(function(dt)
		acc += dt
		if acc < 0.5 then
			return
		end
		for _, a in Actors.alive() do
			if a.drop == nil then
				Resonance.add(a, R.passive * acc)
			end
		end
		acc = 0
	end)
end

return Resonance

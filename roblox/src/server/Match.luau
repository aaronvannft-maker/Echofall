--!nonstrict
-- Partie (serveur réservé, lancé par un chef de groupe depuis le salon) :
-- carte et graine au hasard → construction → apparition des joueurs sur le secteur final →
-- effondrement des secteurs selon le calendrier du web (alerte puis chute) → chaque groupe repart
-- ensemble vers un salon, où il se reforme avec son code.
-- Les clients reçoivent la carte et la graine (attributs de ReplicatedStorage) : ils peuvent
-- regénérer exactement le même monde (génération déterministe).
local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Shared = ReplicatedStorage.Shared
local lualib = require(Shared.Gen.lualib_bundle)
local W = require(Shared.Gen.world)
local Config = require(Shared.Gen.config)
local Scale = require(Shared.World.Scale)
local WarnFx = require(script.Parent.World.WarnFx)
local Builder = require(script.Parent.World.Builder)
local Role = require(script.Parent.Role)
local Teleport = require(script.Parent.Teleport)

local S = Scale.S
local VOID_Y = -120 -- en dessous (mètres), on est tombé dans le vide
local Match = {}

local current = nil
local partyOf = {} -- UserId → groupe d'origine (code, chef, membres), reçu avec la téléportation

local function setPhase(phase: string)
	ReplicatedStorage:SetAttribute("Phase", phase)
end

-- point d'apparition : près du centre du secteur final (le dernier à tomber)
local function spawnPoint(m)
	local w = m.world
	local h = w.hexes[m.schedule.final + 1]
	local rnd = Random.new()
	for _ = 1, 30 do
		local x = h.cx + rnd:NextNumber(-20, 20)
		local z = h.cz + rnd:NextNumber(-20, 20)
		local hx = w:hexAt(x, z)
		if hx and hx.state ~= "fall" and hx.state ~= "gone" and w:waterDepth(x, z, w:terrainH(x, z)) == 0 then
			return CFrame.new(x * S, (w:groundAt(x, z) + 2) * S, z * S)
		end
	end
	return CFrame.new(h.cx * S, (w:terrainH(h.cx, h.cz) + 4) * S, h.cz * S)
end

local function spawn(player: Player)
	local m = current
	if not m or not m.ready or not player.Parent then
		return
	end
	player:LoadCharacterAsync()
	local char = player.Character
	if not char then
		return
	end
	char:PivotTo(spawnPoint(m))
	local hum = char:FindFirstChildOfClass("Humanoid")
	if hum then
		hum.Died:Once(function()
			task.delay(4, spawn, player)
		end)
	end
end

function Match.start()
	local rnd = Random.new()
	local mapKey = Config.MAP_KEYS[rnd:NextInteger(1, #Config.MAP_KEYS)]
	local seed = rnd:NextInteger(1, 2 ^ 31 - 2)
	setPhase("building")
	ReplicatedStorage:SetAttribute("Map", mapKey)
	ReplicatedStorage:SetAttribute("Seed", seed)
	local t0 = os.clock()
	local world = lualib.__TS__New(W.World, seed, { map = mapKey })
	local tGen = os.clock() - t0
	local m = { world = world, map = mapKey, seed = seed, ready = false, dropped = {}, warned = {} }
	current = m
	m.builder = Builder.build(world, mapKey, {
		onProgress = function(step, f)
			ReplicatedStorage:SetAttribute("BuildStep", step)
			ReplicatedStorage:SetAttribute("BuildProgress", f)
		end,
	})
	print(string.format("[ECHOFALL] carte %s (graine %d) : génération %.2f s, construction %.2f s", mapKey, seed, tGen, os.clock() - t0 - tGen))
	m.schedule = W.makeSchedule(world, seed, 1)
	world:applySchedule(m.schedule)
	m.start = workspace:GetServerTimeNow()
	ReplicatedStorage:SetAttribute("MatchStart", m.start)
	m.ready = true
	setPhase("playing")
	for _, p in Players:GetPlayers() do
		task.spawn(spawn, p)
	end

	m.conn = RunService.Heartbeat:Connect(function()
		local t = workspace:GetServerTimeNow() - m.start
		world:updateHexes(t)
		for _, h in world.hexes do
			local model = m.builder.hexModels[h.i]
			if h.state == "warn" and not m.warned[h.i] then
				m.warned[h.i] = true
				if model then
					model:SetAttribute("warnAt", m.start + h.warnAt)
					model:SetAttribute("fallAt", m.start + h.fallAt)
					model:SetAttribute("cx", h.cx)
					model:SetAttribute("cz", h.cz)
					WarnFx.build(world, h, model)
					model:SetAttribute("warn", true)
				end
			elseif (h.state == "fall" or h.state == "gone") and not m.dropped[h.i] then
				m.dropped[h.i] = true
				task.spawn(m.builder.dropHex, m.builder, h.i)
			end
		end
		-- chute dans le vide
		for _, p in Players:GetPlayers() do
			local char = p.Character
			local root = char and char:FindFirstChild("HumanoidRootPart")
			local hum = char and char:FindFirstChildOfClass("Humanoid")
			if root and hum and hum.Health > 0 and root.Position.Y < VOID_Y * S then
				hum.Health = 0
			end
		end
		if t > m.schedule.voidStart + 20 and not m.ending then
			m.ending = true
			task.spawn(Match.finish)
		end
	end)
end

-- Fin de partie : chaque groupe repart ensemble vers un salon (les joueurs venus seuls, chacun de son côté).
function Match.finish()
	local m = current
	if m then
		m.ready = false
		if m.conn then
			m.conn:Disconnect()
		end
	end
	setPhase("ending")
	task.wait(8)
	local groups = {}
	for _, p in Players:GetPlayers() do
		local party = partyOf[p.UserId]
		local key = if party then party.code else "solo" .. p.UserId
		groups[key] = groups[key] or { players = {}, data = { party = party } }
		table.insert(groups[key].players, p)
	end
	for _, g in groups do
		task.spawn(Teleport.toLobby, g.players, g.data)
	end
end

function Match.init()
	Players.PlayerAdded:Connect(function(p)
		local td = Role.joinOf(p).teleport
		if type(td) == "table" and type(td.party) == "table" and type(td.party.code) == "string" then
			partyOf[p.UserId] = td.party
		end
		if current and current.ready then
			spawn(p)
		end
	end)
	task.spawn(Match.start)
end

return Match

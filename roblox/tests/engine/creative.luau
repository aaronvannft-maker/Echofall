-- Dans le vrai moteur : bac à sable créatif — pièces posées pour tout le monde (vraies pièces avec leurs
-- données), portes numérotées (« DÉPART » puis « CP 1 »), rampe qui monte vers l'avant, refus hors des
-- secteurs, code de partage relu au même endroit, retrait, objets et véhicule à ses pieds.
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
	local Pieces = require(Shared.Logic.Pieces)
	local Server = SSS:WaitForChild("Server")
	local Builder = require(Server.World.Builder)
	local CombatService = require(Server.Combat.CombatService)
	local LootService = require(Server.Combat.LootService)
	local Actors = require(Server.Combat.Actors)
	local Vehicles = require(Server.Vehicles)
	local Sandbox = require(Server.Sandbox)
	local Build = require(Server.Build)
	local S = 3
	local seed = 77
	local world = lualib.__TS__New(W.World, seed, { map = "archipel", arena = true })
	local b = Builder.build(world, "archipel", {})
	CombatService.init(world, b, seed, false)
	Vehicles.start(world, false)
	Build.start(world, true)
	local team = 0
	Sandbox.start({ world = world, start = workspace:GetServerTimeNow(), bots = 1, rnd = Random.new(2), newTeam = function()
		team += 1
		return team
	end })
	task.wait(1)
	local a = Actors.all()[1]
	local h = world.hexes[1]
	local gx, gz = h.cx, h.cz
	local gy = world:groundAt(gx, gz)
	local placed = Build.add({
		{ k = "ramp", x = gx, y = gy, z = gz, r = 0 },
		{ k = "gate", x = gx + 12, y = gy, z = gz, r = 1, n = 0 },
		{ k = "gate", x = gx - 12, y = gy, z = gz, r = 3, n = 1 },
		{ k = "wall", x = gx, y = gy, z = gz + 10, r = 0 },
		{ k = "floor", x = 99999, y = 0, z = 99999, r = 0 },
	}, a)
	out.placed = placed
	local folder = workspace:FindFirstChild("Pieces")
	out.models = folder and #folder:GetChildren()
	local labels = {}
	for _, m in folder:GetChildren() do
		if m:GetAttribute("K") == "gate" then
			local l = m:FindFirstChild("Banner") and m.Banner:FindFirstChild("Label", true)
			labels[tostring(m:GetAttribute("N"))] = l and l.Text
		end
	end
	out.labels = labels
	-- la rampe monte vers -Z (avant de la pièce, quart de tour 0)
	local params = RaycastParams.new()
	params.FilterType = Enum.RaycastFilterType.Include
	params.FilterDescendantsInstances = { folder }
	local function top(x, z)
		local r = workspace:Raycast(Vector3.new(x * S, (gy + 50) * S, z * S), Vector3.new(0, -100 * S, 0), params)
		return r and math.floor((r.Position.Y / S - gy) * 100 + 0.5) / 100
	end
	out.rampFront = top(gx, gz - 2.8)
	out.rampBack = top(gx, gz + 2.8)
	-- code de partage : relu autour du même point, mêmes pièces
	local ground = function(x, z)
		return world:groundAt(x, z)
	end
	local list = {}
	for _, p in Build.state().pieces do
		table.insert(list, p)
	end
	local origin = Vector3.new(gx, gy, gz)
	local code = Pieces.encode(list, origin, 0, ground)
	out.codeOk = string.sub(code, 1, 5) == "EFC1-"
	local back = Pieces.decode(code, origin, 0, ground)
	out.decoded = #back
	-- retrait
	local ids = {}
	for id in Build.state().pieces do
		table.insert(ids, id)
	end
	Build.remove(ids)
	out.afterRemove = #folder:GetChildren()
	out.reimport = Build.add(back, a)
	out.gateLabelsAfter = 0
	for _, m in folder:GetChildren() do
		local l = m:GetAttribute("K") == "gate" and m:FindFirstChild("Label", true)
		if l and (l.Text == "DÉPART" or l.Text == "CP 1") then
			out.gateLabelsAfter += 1
		end
	end
	-- objets et véhicule à ses pieds
	local loot0 = LootService.count()
	Build.spawn(a, "w", "strate", 3)
	Build.spawn(a, "i", "kit", 1)
	out.lootAdded = LootService.count() - loot0
	local veh0 = Vehicles.count()
	Build.spawn(a, "v", "car", 0)
	out.vehAdded = Vehicles.count() - veh0
end)
out.ok = ok
out.err = if ok then nil else tostring(err)
return game:GetService("HttpService"):JSONEncode(out)

-- Dans le vrai moteur : véhicules d'une vraie carte (emplacements, modèles prêts à cloner), monde du
-- conducteur reconstruit depuis le buffer envoyé aux joueurs, conduite simulée de chaque type, affichage
-- côté joueur (copie du modèle, pose, rotor) et suppression quand un secteur tombe.
local RS = game:GetService("ReplicatedStorage")
local SSS = game:GetService("ServerScriptService")
local HttpService = game:GetService("HttpService")
local out = {}
local ok, err = pcall(function()
	local lualib = require(RS.Shared.Gen.lualib_bundle)
	local W = require(RS.Shared.Gen.world)
	local V = require(RS.Shared.Gen.vehicles)
	local ColPack = require(RS.Shared.Logic.ColPack)
	local VehWorld = require(RS.Shared.Logic.VehWorld)
	local Models = require(SSS.Server.World.Models)
	Models.load(60, { "suv", "sedan", "suv_luxury" })
	local Vehicles = require(SSS.Server.Vehicles)
	local MapInfo = require(SSS.Server.World.MapInfo)
	local world = lualib.__TS__New(W.World, 4242, { map = "archipel" })
	local sc = W.makeSchedule(world, 4242, 1)
	world:applySchedule(sc)
	local t0 = os.clock()
	Vehicles.start(world, false)
	out.startSeconds = os.clock() - t0
	local snap = Vehicles.snapshot()
	local kinds = {}
	for _, d in snap do
		kinds[d[2]] = (kinds[d[2]] or 0) + 1
	end
	out.kinds = kinds
	out.spots = #world.vehicleSpots
	local kit = RS:FindFirstChild("VehicleKit")
	local parts = {}
	for _, m in kit:GetChildren() do
		local n = 0
		for _, d in m:GetDescendants() do
			if d:IsA("BasePart") then
				n += 1
			end
		end
		parts[m.Name] = n
	end
	out.kitParts = parts
	-- monde du conducteur à partir du buffer (sol exact du web ici, faute de terrain construit)
	local packed = ColPack.pack(world.colliders)
	out.packedKB = math.floor(buffer.len(packed) / 1024)
	local info = MapInfo.of(world, sc)
	local ponds = {}
	for _, p in world.ponds do
		table.insert(ponds, { kind = p.kind, x = p.x, z = p.z, r = p.r, y = p.y, big = p.big, hex = p.hex })
	end
	local vw = VehWorld.new(ColPack.unpack(packed), info.hexes, ponds, function(x, z)
		return world:groundAt(x, z)
	end)
	vw:update(0)
	local drives = {}
	for _, d in snap do
		local k = d[2]
		if drives[k] then
			continue
		end
		local v = V.newVehicle(d[1], k, d[3], d[4], d[5], d[6])
		v.boost = 0
		local x0, z0 = v.x, v.z
		local bad = false
		for i = 1, 240 do
			V.stepVehicle(vw, v, { thr = 1, steer = if i > 120 then 0.5 else 0, up = k == "heli", down = false, aimYaw = v.yaw, piloted = true }, 1 / 60)
			if v.x ~= v.x or v.y ~= v.y then
				bad = true
				break
			end
		end
		drives[k] = { moved = math.floor(math.sqrt((v.x - x0) ^ 2 + (v.z - z0) ^ 2) * 10) / 10, y = math.floor(v.y * 10) / 10, startY = math.floor(d[4] * 10) / 10, nan = bad }
	end
	out.drives = drives
	-- affichage côté joueur
	local Render = require(game:GetService("StarterPlayer").StarterPlayerScripts.Client.Match.Vehicles.Render)
	local folder = Instance.new("Folder")
	folder.Parent = workspace
	local shown = {}
	for _, k in { "car", "boat", "heli" } do
		local v = V.newVehicle(900 + #shown, k, 10, 50, 10, 0.5)
		v.rotor = 1
		Render.make(v, folder)
		local p0 = v.parts and v.parts[#v.parts].CFrame
		Render.pose(v, 0.1, 1)
		v.x += 5
		Render.pose(v, 0.1, 1.1)
		local root = v.model and v.model.PrimaryPart
		table.insert(shown, { k = k, parts = v.parts and #v.parts or 0, moved = root and math.floor((root.Position.X - 45) + 0.5) or -1, rotated = p0 ~= nil and v.parts[#v.parts].CFrame ~= p0 })
	end
	out.render = shown
	folder:Destroy()
	-- secteur qui tombe : les véhicules garés dessus disparaissent
	local before = Vehicles.count()
	local hx = world:hexAt(snap[1][3], snap[1][5])
	Vehicles.dropHex(hx.i)
	out.dropRemoved = before - Vehicles.count()
end)
out.ok, out.err = ok, if ok then nil else tostring(err)
return HttpService:JSONEncode(out)

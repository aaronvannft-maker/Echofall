-- Salon dans le vrai moteur Roblox (lancé par scripts/engine.mjs) : rôle du serveur, île (terrain et décor),
-- canaux du groupe, codes partagés (MemoryStore). Si les scripts du serveur ne tournent pas dans la session
-- d'exécution, l'île est construite ici.
local RS = game:GetService("ReplicatedStorage")
local SSS = game:GetService("ServerScriptService")
local HttpService = game:GetService("HttpService")
local MemoryStoreService = game:GetService("MemoryStoreService")
local out = {}

-- matériau du voxel de terrain qui contient le point (studs)
local function voxel(x: number, y: number, z: number): string
	local lo = Vector3.new(math.floor(x / 4) * 4, math.floor(y / 4) * 4, math.floor(z / 4) * 4)
	local m = workspace.Terrain:ReadVoxels(Region3.new(lo, lo + Vector3.new(4, 4, 4)), 4)
	return m[1][1][1].Name
end

local ok, err = pcall(function()
	out.role = RS:GetAttribute("Role")
	local salon = workspace:FindFirstChild("Salon")
	if not salon then
		local t0 = os.clock()
		while not salon and os.clock() - t0 < 30 do
			task.wait(0.5)
			salon = workspace:FindFirstChild("Salon")
		end
	end
	if not salon then
		out.manual = true
		local t0 = os.clock()
		require(SSS.Server.Lobby.LobbyWorld).build()
		out.buildSeconds = os.clock() - t0
		salon = workspace:FindFirstChild("Salon")
	end
	task.wait(1)
	out.decorParts = #salon:GetChildren()
	out.center = voxel(0, -2, 0)
	out.pond = voxel(39, -2, -33)
	out.grass = voxel(60, -2, 60)
	out.under = voxel(0, -30, 0)
	out.outside = voxel(150, -2, 0)
	out.remotes = {}
	local rem = RS:FindFirstChild("Remotes")
	if rem then
		for _, r in rem:GetChildren() do
			table.insert(out.remotes, r.ClassName .. ":" .. r.Name)
		end
	end
	local map = MemoryStoreService:GetSortedMap("EchofallGroupes")
	local okSet, e = pcall(map.SetAsync, map, "ZZTST", "test", 30)
	out.memoryStore = okSet or tostring(e)
	if okSet then
		out.memoryRead = map:GetAsync("ZZTST")
		pcall(map.RemoveAsync, map, "ZZTST")
	end
	local Party = require(RS.Shared.Logic.Party)
	out.code = Party.makeCode(function()
		return math.random()
	end)
end)
out.ok, out.err = ok, if ok then nil else tostring(err)
print("[lobby]", ok, err)
return HttpService:JSONEncode(out)

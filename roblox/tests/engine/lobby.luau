-- Salon dans le vrai moteur Roblox (lancé par scripts/engine.mjs) : rôle du serveur, île vitrine
-- (terrain, décor, personnage posé face à la caméra), canaux du groupe, codes partagés (MemoryStore).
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
	-- îles vitrines : construites à la demande ; ici l'île n° 1 avec un mannequin posé à la place 0
	local Stages = require(SSS.Server.Lobby.Stages)
	local Stage = require(RS.Shared.Logic.Stage)
	if not workspace:FindFirstChild("Iles") then
		Stages.init()
	end
	local t0 = os.clock()
	local rig = game:GetService("Players"):CreateHumanoidModelFromDescription(Instance.new("HumanoidDescription"), Enum.HumanoidRigType.R15)
	rig.Parent = workspace
	Stages.pose(rig, 1, 0)
	out.buildSeconds = os.clock() - t0
	local isl = workspace.Iles:FindFirstChild("1")
	out.islandParts = if isl then #isl:GetDescendants() else 0
	local f = Stages.frame(1)
	local g = f * Vector3.new(6, -2, 6)
	out.grass = voxel(g.X, g.Y, g.Z)
	local up = f * Vector3.new(0, 6, 0)
	out.air = voxel(up.X, up.Y, up.Z)
	local root = rig:FindFirstChild("HumanoidRootPart")
	local hum = rig:FindFirstChildOfClass("Humanoid")
	out.feet = root and hum and (root.Position.Y - root.Size.Y / 2 - hum.HipHeight - f.Y)
	out.facing = root and root.CFrame.LookVector:Dot(f.ZVector)
	local _ = Stage
	out.anchored = root and root.Anchored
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

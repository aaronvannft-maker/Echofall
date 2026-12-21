-- Dans le vrai moteur : construction complète d'une carte (terrain, collisions, décor), puis chute d'un secteur.
local RS = game:GetService("ReplicatedStorage")
local SSS = game:GetService("ServerScriptService")
local HttpService = game:GetService("HttpService")
local out = { warnings = {} }
game:GetService("LogService").MessageOut:Connect(function(msg, kind)
	if kind == Enum.MessageType.MessageWarning or kind == Enum.MessageType.MessageError then
		if #out.warnings < 15 then
			table.insert(out.warnings, msg)
		end
	end
end)
local ok, err = pcall(function()
	local Shared = RS:WaitForChild("Shared", 10)
	local lualib = require(Shared.Gen.lualib_bundle)
	local W = require(Shared.Gen.world)
	local Builder = require(SSS:WaitForChild("Server").World.Builder)
	local w = lualib.__TS__New(W.World, 12345, { map = "archipel" })
	local steps = {}
	local t0 = os.clock()
	local b = Builder.build(w, "archipel", {
		onProgress = function(step)
			if not steps[step] then
				steps[step] = os.clock() - t0
			end
		end,
	})
	out.buildSeconds = os.clock() - t0
	out.steps = steps
	local parts, cols = 0, 0
	for _, d in workspace.Map:GetDescendants() do
		if d:IsA("BasePart") then
			parts += 1
			if d.CanCollide then
				cols += 1
			end
		end
	end
	out.parts, out.collidable = parts, cols
	local Models = require(SSS.Server.World.Models)
	local meshes = 0
	for _, d in workspace.Map:GetDescendants() do
		if d:IsA("MeshPart") then
			meshes += 1
		end
	end
	out.meshParts = meshes
	out.modelsFailed = Models.failed
	local miss = {}
	for k in Models.missingParts do
		table.insert(miss, k)
	end
	out.missingParts = miss
	-- le terrain est-il là ? rayon vertical au centre de chaque secteur
	local hits, near = 0, 0
	for _, h in w.hexes do
		local r = workspace:Raycast(Vector3.new(h.cx * 3, 400, h.cz * 3), Vector3.new(0, -800, 0))
		if r then
			hits += 1
			local want = w:groundAt(h.cx, h.cz) * 3
			if math.abs(r.Position.Y - want) < 6 then
				near += 1
			end
		end
	end
	out.hexRayHits, out.hexRayNearGround = hits, near
	-- chute d'un secteur : plus de terrain ni de collision à son centre
	local h = w.hexes[2]
	local t1 = os.clock()
	b:dropHex(h.i)
	out.dropSeconds = os.clock() - t1
	-- voxels relus juste après, puis rayon après une seconde (la physique du terrain se met à jour ensuite)
	local c = Vector3.new(math.floor(h.cx * 3 / 4) * 4, 0, math.floor(h.cz * 3 / 4) * 4)
	local mats = workspace.Terrain:ReadVoxels(Region3.new(c + Vector3.new(0, -288, 0), c + Vector3.new(4, 160, 4)), 4)
	local solidLeft = 0
	for y = 1, mats.Size.Y do
		if mats[1][y][1] ~= Enum.Material.Air then
			solidLeft += 1
		end
	end
	out.voxelsLeftAtCenter = solidLeft
	task.wait(1)
	local r = workspace:Raycast(Vector3.new(h.cx * 3, 400, h.cz * 3), Vector3.new(0, -800, 0))
	out.afterDropHit = r and (r.Instance:GetFullName() .. " y=" .. math.floor(r.Position.Y)) or "rien"
end)
out.ok, out.err = ok, if ok then nil else tostring(err)
return HttpService:JSONEncode(out)

-- Dans le vrai moteur : génération du monde traduite (mêmes résultats que le web, durée),
-- découpage en voxels, et état de la boucle de partie si les scripts du lieu tournent.
local RS = game:GetService("ReplicatedStorage")
local HttpService = game:GetService("HttpService")
local out = {}
local ok, err = pcall(function()
	local Shared = RS:WaitForChild("Shared", 10)
	local lualib = require(Shared.Gen.lualib_bundle)
	local W = require(Shared.Gen.world)
	local TG = require(Shared.World.TerrainGrid)
	local t0 = os.clock()
	local w = lualib.__TS__New(W.World, 12345, { map = "archipel" })
	out.genSeconds = os.clock() - t0
	local solid = 0
	for _, p in w.parts do
		solid += #p.solid
	end
	-- référence web : 25 plans d'eau, 5670 collisions, 420 butins, 111 coffres, 8398 pièces solides
	out.counts = { ponds = #w.ponds, cols = #w.colliders, loot = #w.lootSpots, crates = #w.crates, solid = solid }
	out.sameAsWeb = #w.ponds == 25 and #w.colliders == 5670 and #w.lootSpots == 420 and #w.crates == 111 and solid == 8398
	local t1 = os.clock()
	local g = TG.new(w, "archipel")
	local n = 0
	for ix = g.ix0, g.ix1 - 1, 32 do
		for iz = g.iz0, g.iz1 - 1, 32 do
			if g:chunk(ix, iz, 32, 32) then
				n += 1
			end
		end
	end
	out.voxelSeconds, out.chunks = os.clock() - t1, n
end)
out.ok, out.err = ok, if ok then nil else tostring(err)
-- les scripts du lieu tournent-ils pendant ce test ? (boucle de partie)
task.wait(20)
out.phase = RS:GetAttribute("Phase")
out.map = RS:GetAttribute("Map")
out.buildStep = RS:GetAttribute("BuildStep")
out.buildProgress = RS:GetAttribute("BuildProgress")
local m = workspace:FindFirstChild("Map")
out.hexModels = m and #m:GetChildren() or 0
return HttpService:JSONEncode(out)

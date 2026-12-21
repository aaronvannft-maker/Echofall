-- Dans le vrai moteur : la surface du terrain Roblox est-elle à la hauteur du relief web ?
-- Compare, sur toute la carte et sous chaque objet de décor, la hauteur touchée par un rayon (terrain seul)
-- à la hauteur prévue par le web (World:terrainH). Écart en mètres (positif = terrain Roblox plus haut).
local RS = game:GetService("ReplicatedStorage")
local SSS = game:GetService("ServerScriptService")
local HttpService = game:GetService("HttpService")
local out = {}
local ok, err = pcall(function()
	local Shared = RS:WaitForChild("Shared", 10)
	local lualib = require(Shared.Gen.lualib_bundle)
	local W = require(Shared.Gen.world)
	local Builder = require(SSS:WaitForChild("Server").World.Builder)
	local map = "archipel"
	local w = lualib.__TS__New(W.World, 12345, { map = map })
	Builder.build(w, map, {})
	task.wait(1)
	local params = RaycastParams.new()
	params.FilterType = Enum.RaycastFilterType.Include
	params.FilterDescendantsInstances = { workspace.Terrain }
	params.IgnoreWater = true
	local function groundY(x: number, z: number): number?
		local r = workspace:Raycast(Vector3.new(x * 3, 600, z * 3), Vector3.new(0, -1200, 0), params)
		return r and r.Position.Y / 3
	end
	local function stats(list)
		table.sort(list)
		local n = #list
		if n == 0 then
			return { n = 0 }
		end
		local sum = 0
		for _, v in list do
			sum += v
		end
		local function q(f)
			return math.floor(list[math.max(1, math.ceil(n * f))] * 100) / 100
		end
		return { n = n, mean = math.floor(sum / n * 100) / 100, p05 = q(0.05), p50 = q(0.5), p95 = q(0.95), max = q(1) }
	end
	-- 1. relief : points réguliers sur toute la carte (hors eau)
	local rnd = Random.new(7)
	local relief = {}
	for _, h in w.hexes do
		for _ = 1, 60 do
			local a, rr = rnd:NextNumber(0, math.pi * 2), math.sqrt(rnd:NextNumber()) * 20
			local x, z = h.cx + math.cos(a) * rr, h.cz + math.sin(a) * rr
			local g = groundY(x, z)
			if g then
				table.insert(relief, g - w:terrainH(x, z))
			end
		end
	end
	out.relief = stats(relief)
	-- écart selon la position de la surface dans son voxel (pour affiner la correction si besoin)
	local bins = { {}, {}, {}, {} }
	for _, h in w.hexes do
		for _ = 1, 30 do
			local a, rr = rnd:NextNumber(0, math.pi * 2), math.sqrt(rnd:NextNumber()) * 20
			local x, z = h.cx + math.cos(a) * rr, h.cz + math.sin(a) * rr
			local g = groundY(x, z)
			if g then
				local f = ((w:terrainH(x, z) * 3 - 2) / 4) % 1
				table.insert(bins[math.floor(f * 4) + 1], g - w:terrainH(x, z))
			end
		end
	end
	out.byFrac = {}
	for k, list in bins do
		out.byFrac[k] = stats(list)
	end
	-- alerte d'effondrement : construction et nombre de pièces
	local WarnFx = require(SSS.Server.World.WarnFx)
	local t1 = os.clock()
	local fx = WarnFx.build(w, w.hexes[1], workspace.Map:FindFirstChild("Hex_0"))
	out.warnFx = { seconds = os.clock() - t1, cracks = #fx.Cracks:GetChildren(), parts = #fx:GetDescendants() }
	-- 2. sous chaque objet de décor (arbres, rochers, accessoires…) : terrain Roblox − pied de l'objet
	local byType = {}
	for _, h in w.hexes do
		for _, p in w.parts[h.i + 1].solid do
			if p.t ~= "box" and p.x then
				local g = groundY(p.x, p.z)
				if g then
					local k = if p.t == "prop" then "prop:" .. tostring(p.m) else p.t
					byType[k] = byType[k] or {}
					table.insert(byType[k], g - p.y)
				end
			end
		end
	end
	out.decor = {}
	for k, list in byType do
		out.decor[k] = stats(list)
	end
	-- 3. boîtes de bâtiment : hauteur de terrain au centre et aux coins par rapport au bas de la boîte
	local boxes = {}
	for _, h in w.hexes do
		for _, p in w.parts[h.i + 1].solid do
			if p.t == "box" then
				local a = p.a
				local worst = -math.huge
				for _, c in { { a[1], a[3] }, { a[4], a[3] }, { a[1], a[6] }, { a[4], a[6] }, { (a[1] + a[4]) / 2, (a[3] + a[6]) / 2 } } do
					local g = groundY(c[1], c[2])
					if g then
						-- part de la hauteur de la boîte sous le terrain web / Roblox
						worst = math.max(worst, g - w:terrainH(c[1], c[2]))
					end
				end
				if worst > -math.huge then
					table.insert(boxes, worst)
				end
			end
		end
	end
	out.boxCornersRobloxMinusWeb = stats(boxes)
end)
out.ok, out.err = ok, if ok then nil else tostring(err)
return HttpService:JSONEncode(out)

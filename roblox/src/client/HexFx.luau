--!strict
-- Effets des secteurs côté client : alerte (contour rouge qui pulse) puis chute animée.
-- La chute suit la même loi que le web (offsetY = -3,5 d² - 0,6 d mètres) ; le serveur a déjà
-- retiré collisions et terrain, on ne bouge que l'affichage (BulkMoveTo, une seule passe par image).
local RunService = game:GetService("RunService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Scale = require(ReplicatedStorage.Shared.World.Scale)

local S = Scale.S
local HexFx = {}

type Falling = { parts: { BasePart }, base: { CFrame }, t0: number, model: Model }
local falling: { [Model]: Falling } = {}

local function warn(model: Model)
	if model:FindFirstChild("Warn") then
		return
	end
	local hl = Instance.new("Highlight")
	hl.Name = "Warn"
	hl.FillColor = Color3.fromHex("#ff3d5a")
	hl.OutlineColor = Color3.fromHex("#ff3d5a")
	hl.FillTransparency = 1
	hl.DepthMode = Enum.HighlightDepthMode.Occluded
	hl.Parent = model
end

local function startFall(model: Model)
	if falling[model] then
		return
	end
	local parts: { BasePart } = {}
	local base: { CFrame } = {}
	for _, d in model:GetDescendants() do
		if d:IsA("BasePart") then
			table.insert(parts, d)
			table.insert(base, d.CFrame)
		end
	end
	local t0 = model:GetAttribute("falling")
	falling[model] = { parts = parts, base = base, t0 = if type(t0) == "number" then t0 else workspace:GetServerTimeNow(), model = model }
end

local function watch(model: Instance)
	if not model:IsA("Model") then
		return
	end
	local function check()
		if model:GetAttribute("warn") then
			warn(model)
		end
		if model:GetAttribute("falling") then
			-- le bloc de sol arrive juste après l'attribut : on attend une image
			task.defer(startFall, model)
		end
	end
	model.AttributeChanged:Connect(check)
	check()
end

function HexFx.init()
	local function onMap(map: Instance)
		if map.Name ~= "Map" then
			return
		end
		for _, m in map:GetChildren() do
			watch(m)
		end
		map.ChildAdded:Connect(watch)
	end
	for _, c in workspace:GetChildren() do
		onMap(c)
	end
	workspace.ChildAdded:Connect(onMap)

	RunService.RenderStepped:Connect(function()
		local now = workspace:GetServerTimeNow()
		for model, f in falling do
			if not model.Parent then
				falling[model] = nil
				continue
			end
			local d = math.max(0, now - f.t0)
			local dy = -(3.5 * d * d + 0.6 * d) * S
			local cfs: { CFrame } = {}
			for i, cf in f.base do
				cfs[i] = cf + Vector3.new(0, dy, 0)
			end
			workspace:BulkMoveTo(f.parts, cfs, Enum.BulkMoveMode.FireCFrameChanged)
		end
		-- l'alerte pulse
		local k = 0.5 + 0.5 * math.sin(now * 8)
		local map = workspace:FindFirstChild("Map")
		if map then
			for _, m in map:GetChildren() do
				local hl = m:FindFirstChild("Warn")
				if hl and hl:IsA("Highlight") then
					hl.OutlineTransparency = 0.15 + 0.6 * k
				end
			end
		end
	end)
end

return HexFx

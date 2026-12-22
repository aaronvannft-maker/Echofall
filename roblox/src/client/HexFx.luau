--!strict
-- Effets des secteurs côté client, comme sur le web :
--   • alerte : rideau rouge qui pulse, fissures lumineuses qui s'étendent jusqu'à la chute,
--     puis dans les 4 dernières secondes poussière et secousse de la caméra si l'on est dessus ;
--   • chute : même loi que le web (offsetY = -3,5 d² - 0,6 d mètres). Le serveur a déjà retiré
--     collisions et terrain, on ne bouge que l'affichage (BulkMoveTo, une seule passe par image).
local RunService = game:GetService("RunService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Scale = require(ReplicatedStorage.Shared.World.Scale)
local Sfx = require(script.Parent.Sfx)
local lastWave: any = nil

local S = Scale.S
local HexFx = {}

type Falling = { parts: { BasePart }, base: { CFrame }, t0: number, model: Model }
type Warning = {
	model: Model,
	warnAt: number,
	fallAt: number,
	cx: number,
	cz: number,
	glows: { Frame },
	cracks: { BasePart },
	gs: { number },
	next: number,
	emitters: { ParticleEmitter },
}
local falling: { [Model]: Falling } = {}
local warnings: { [Model]: Warning } = {}
local shake = 0

local function num(v: any, default: number): number
	return if type(v) == "number" then v else default
end

local function startWarn(model: Model)
	if warnings[model] then
		return
	end
	-- sirène une fois par vague d'alerte (tous les secteurs d'une phase passent en alerte ensemble)
	local wa = model:GetAttribute("warnAt")
	if wa ~= lastWave then
		lastWave = wa
		Sfx.play("warn")
	end
	local fx = model:WaitForChild("WarnFx", 10)
	if not fx or warnings[model] or model:GetAttribute("falling") then
		return
	end
	local now = workspace:GetServerTimeNow()
	local w: Warning = {
		model = model,
		warnAt = num(model:GetAttribute("warnAt"), now),
		fallAt = num(model:GetAttribute("fallAt"), now + 30),
		cx = num(model:GetAttribute("cx"), 0),
		cz = num(model:GetAttribute("cz"), 0),
		glows = {},
		cracks = {},
		gs = {},
		next = 1,
		emitters = {},
	}
	for _, d in fx:GetDescendants() do
		if d:IsA("Frame") and d.Name == "Glow" then
			table.insert(w.glows, d)
		elseif d:IsA("ParticleEmitter") then
			table.insert(w.emitters, d)
		end
	end
	local cracks = fx:FindFirstChild("Cracks")
	if cracks then
		local list: { BasePart } = {}
		for _, p in cracks:GetChildren() do
			if p:IsA("BasePart") then
				table.insert(list, p)
			end
		end
		-- dans l'ordre d'apparition (les noms suivent l'ordre trié par le serveur)
		table.sort(list, function(a: BasePart, b: BasePart)
			return (tonumber(a.Name) or 0) < (tonumber(b.Name) or 0)
		end)
		for _, p in list do
			table.insert(w.cracks, p)
			table.insert(w.gs, num(p:GetAttribute("g"), 0))
		end
	end
	warnings[model] = w
end

local function startFall(model: Model)
	warnings[model] = nil
	if falling[model] then
		return
	end
	local cx, cz = model:GetAttribute("cx"), model:GetAttribute("cz")
	if type(cx) == "number" and type(cz) == "number" then
		Sfx.play("rumble", Vector3.new(cx * S, workspace.CurrentCamera.CFrame.Position.Y, cz * S))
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
		if model:GetAttribute("falling") then
			-- le bloc de sol arrive juste après l'attribut : on attend une image
			task.defer(startFall, model)
		elseif model:GetAttribute("warn") then
			task.spawn(startWarn, model)
		end
	end
	model.AttributeChanged:Connect(check)
	check()
end

local function updateWarn(w: Warning, now: number, me: Vector3?)
	local left = w.fallAt - now
	local dur = math.max(1, w.fallAt - w.warnAt)
	local prog = math.clamp(1 - left / dur, 0, 1)
	-- rideau : opacité 0,55 + 0,45 sin(4t) comme sur le web
	local k = 0.55 + 0.45 * math.sin(now * 4)
	for _, g in w.glows do
		g.BackgroundTransparency = 1 - k * 0.85
	end
	-- fissures : révélées jusqu'au front de progression
	local front = 0.15 + prog * 0.85
	while w.next <= #w.cracks and w.gs[w.next] <= front do
		w.cracks[w.next].Transparency = 0
		w.next += 1
	end
	-- 4 dernières secondes : poussière, secousse si l'on est sur le secteur
	if left < 4 then
		local kk = (1 - math.max(0, left) / 4) ^ 2
		for _, e in w.emitters do
			e.Rate = kk * 6
		end
		if me and math.sqrt((me.X / S - w.cx) ^ 2 + (me.Z / S - w.cz) ^ 2) < 52 then
			shake = math.max(shake, kk * 0.22)
		end
	end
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
		local char = Players.LocalPlayer.Character
		local root = char and char:FindFirstChild("HumanoidRootPart")
		local me = if root and root:IsA("BasePart") then root.Position else nil
		for model, w in warnings do
			if not model.Parent or not model:FindFirstChild("WarnFx") then
				warnings[model] = nil
				continue
			end
			updateWarn(w, now, me)
		end
	end)

	-- secousse de la caméra, appliquée après la caméra par défaut
	RunService:BindToRenderStep("EchofallShake", Enum.RenderPriority.Camera.Value + 1, function(dt: number)
		if shake <= 0.001 then
			shake = 0
			return
		end
		local cam = workspace.CurrentCamera
		local a = shake * 0.06
		cam.CFrame *= CFrame.Angles((math.random() - 0.5) * a, (math.random() - 0.5) * a, (math.random() - 0.5) * a * 0.5)
		shake = math.max(0, shake - dt * 1.5)
	end)
end

return HexFx

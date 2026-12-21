--!nonstrict
-- Viseur toujours au-dessus de tout (jamais masqué par l'arme), qui s'écarte avec la dispersion ;
-- marqueur de touche (rouge sur élimination) et flèches rouges vers celui qui nous touche.
local TweenService = game:GetService("TweenService")

local Crosshair = {}
local root: Frame
local bars = {}
local hit: Frame
local hurtHost: Frame
local gap = 10

local function line(parent: Instance, w: number, h: number): Frame
	local f = Instance.new("Frame")
	f.AnchorPoint = Vector2.new(0.5, 0.5)
	f.Size = UDim2.fromOffset(w, h)
	f.BackgroundColor3 = Color3.new(1, 1, 1)
	f.BorderSizePixel = 0
	local s = Instance.new("UIStroke")
	s.Color = Color3.fromHex("#170a33")
	s.Thickness = 1
	s.Transparency = 0.3
	s.Parent = f
	f.Parent = parent
	return f
end

function Crosshair.build(gui: ScreenGui)
	root = Instance.new("Frame")
	root.Name = "Crosshair"
	root.BackgroundTransparency = 1
	root.AnchorPoint = Vector2.new(0.5, 0.5)
	root.Position = UDim2.fromScale(0.5, 0.5)
	root.Size = UDim2.fromOffset(120, 120)
	root.ZIndex = 50
	root.Parent = gui
	local dot = line(root, 3, 3)
	dot.Position = UDim2.fromScale(0.5, 0.5)
	for i = 1, 4 do
		bars[i] = line(root, if i <= 2 then 2 else 9, if i <= 2 then 9 else 2)
	end
	hit = Instance.new("Frame")
	hit.BackgroundTransparency = 1
	hit.AnchorPoint = Vector2.new(0.5, 0.5)
	hit.Position = UDim2.fromScale(0.5, 0.5)
	hit.Size = UDim2.fromOffset(34, 34)
	hit.Visible = false
	hit.Parent = root
	for i = 1, 4 do
		local l = line(hit, 2, 11)
		local a = math.rad(45 + 90 * i)
		l.Position = UDim2.new(0.5, math.cos(a) * 12, 0.5, math.sin(a) * 12)
		l.Rotation = math.deg(a) + 90
	end
	hurtHost = Instance.new("Frame")
	hurtHost.BackgroundTransparency = 1
	hurtHost.AnchorPoint = Vector2.new(0.5, 0.5)
	hurtHost.Position = UDim2.fromScale(0.5, 0.5)
	hurtHost.Size = UDim2.fromOffset(260, 260)
	hurtHost.Parent = gui
end

-- écart des branches selon la dispersion (radians) ; caché quand rien n'est en main
function Crosshair.update(spread: number, visible: boolean)
	root.Visible = visible
	local target = 6 + spread * 420
	gap += (target - gap) * 0.35
	bars[1].Position = UDim2.new(0.5, 0, 0.5, -gap - 4)
	bars[2].Position = UDim2.new(0.5, 0, 0.5, gap + 4)
	bars[3].Position = UDim2.new(0.5, -gap - 4, 0.5, 0)
	bars[4].Position = UDim2.new(0.5, gap + 4, 0.5, 0)
end

local hitToken = 0
function Crosshair.hit(kill: boolean, head: boolean)
	hitToken += 1
	local my = hitToken
	hit.Visible = true
	local c = if kill then Color3.fromHex("#ff5c74") elseif head then Color3.fromHex("#ffcf3d") else Color3.new(1, 1, 1)
	for _, l in hit:GetChildren() do
		if l:IsA("Frame") then
			l.BackgroundColor3 = c
		end
	end
	hit.Size = UDim2.fromOffset(if kill then 46 else 30, if kill then 46 else 30)
	TweenService:Create(hit, TweenInfo.new(0.12), { Size = UDim2.fromOffset(34, 34) }):Play()
	task.delay(if kill then 0.35 else 0.18, function()
		if my == hitToken then
			hit.Visible = false
		end
	end)
end

-- flèche rouge autour du viseur, tournée vers l'attaquant (attribut Actor de son personnage)
function Crosshair.hurt(fromActor: number?)
	local cam = workspace.CurrentCamera
	local angle = 0
	if fromActor then
		for _, m in workspace:GetChildren() do
			if m:IsA("Model") and m:GetAttribute("Actor") == fromActor and m.PrimaryPart then
				local rel = cam.CFrame:PointToObjectSpace(m.PrimaryPart.Position)
				angle = math.atan2(rel.X, -rel.Z)
				break
			end
		end
	end
	local arc = Instance.new("TextLabel")
	arc.BackgroundTransparency = 1
	arc.AnchorPoint = Vector2.new(0.5, 0.5)
	arc.Size = UDim2.fromOffset(60, 30)
	arc.Position = UDim2.new(0.5, math.sin(angle) * 110, 0.5, -math.cos(angle) * 110)
	arc.Rotation = math.deg(angle)
	arc.Text = "▲"
	arc.TextScaled = true
	arc.TextColor3 = Color3.fromHex("#ff5c74")
	arc.TextStrokeTransparency = 0.4
	arc.Parent = hurtHost
	TweenService:Create(arc, TweenInfo.new(0.9), { TextTransparency = 1, TextStrokeTransparency = 1 }):Play()
	task.delay(1, function()
		arc:Destroy()
	end)
end

return Crosshair

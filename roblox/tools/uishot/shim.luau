-- Faux moteur pour dessiner les écrans hors de Roblox : charge les vrais modules du client avec Lune
-- (objets d'interface de @lune/roblox), simule les services et les signaux, puis exporte l'arbre
-- d'interface en JSON pour tools/uishot/render.mjs.
-- Usage dans un scénario : local Shim = require("./shim") ; Shim.setup({ w = 844, h = 390, touch = true }) ;
-- local Style = Shim.client("Ui/Style") ; … ; Shim.dump(gui, "sortie.json")
local fs = require("@lune/fs")
local luau = require("@lune/luau")
local serde = require("@lune/serde")
local roblox = require("@lune/roblox")

local Instance = roblox.Instance
local Shim = {}
local ROOT = "src"

-- ---------- signaux ----------
local Signal = {}
Signal.__index = Signal
function Signal.new()
	return setmetatable({ fns = {} }, Signal)
end
function Signal:Connect(fn)
	table.insert(self.fns, fn)
	local list = self.fns
	return {
		Connected = true,
		Disconnect = function()
			local i = table.find(list, fn)
			if i then
				table.remove(list, i)
			end
		end,
	}
end
function Signal:Once(fn)
	local c
	c = self:Connect(function(...)
		c.Disconnect()
		fn(...)
	end)
	return c
end
function Signal:Wait()
	return nil
end
function Signal:Fire(...)
	for _, fn in table.clone(self.fns) do
		fn(...)
	end
end

-- les objets de Lune changent d'enveloppe à chaque accès : on les repère par un attribut numéroté
local signals = {}
local nextId = 0
local function idOf(inst): number
	local id = inst:GetAttribute("_shim")
	if not id then
		nextId += 1
		id = nextId
		inst:SetAttribute("_shim", id)
	end
	return id
end
local function signalOf(inst, name)
	local id = idOf(inst)
	signals[id] = signals[id] or {}
	local s = signals[id][name]
	if not s then
		s = Signal.new()
		signals[id][name] = s
	end
	return s
end
Shim.signal = signalOf

local EVENTS = {
	Instance = { "ChildAdded", "ChildRemoved", "DescendantAdded", "DescendantRemoving", "AncestryChanged", "Destroying", "Changed", "AttributeChanged" },
	GuiObject = { "MouseEnter", "MouseLeave", "MouseMoved", "InputBegan", "InputEnded", "InputChanged", "TouchTap", "SelectionGained", "SelectionLost" },
	GuiButton = { "Activated", "MouseButton1Click", "MouseButton1Down", "MouseButton1Up", "MouseButton2Click" },
	TextBox = { "FocusLost", "Focused", "ReturnPressedFromOnScreenKeyboard" },
	ScrollingFrame = {},
	RemoteEvent = { "OnClientEvent", "OnServerEvent" },
	BindableEvent = { "Event" },
	UserInputService = { "InputBegan", "InputEnded", "InputChanged", "TouchStarted", "TouchEnded", "LastInputTypeChanged", "GamepadConnected", "GamepadDisconnected" },
	RunService = { "Heartbeat", "RenderStepped", "Stepped", "PreRender", "PostSimulation" },
	Players = { "PlayerAdded", "PlayerRemoving" },
	Player = { "CharacterAdded", "CharacterRemoving" },
	Humanoid = { "Died", "HealthChanged", "StateChanged" },
	MarketplaceService = { "PromptProductPurchaseFinished", "PromptGamePassPurchaseFinished", "PromptPurchaseFinished" },
	GuiService = { "MenuOpened", "MenuClosed" },
	Workspace = {},
	Camera = {},
	Sound = { "Ended", "Loaded" },
}
for class, names in EVENTS do
	for _, name in names do
		roblox.implementProperty(class, name, function(self)
			return signalOf(self, name)
		end)
	end
end
roblox.implementMethod("Instance", "GetPropertyChangedSignal", function(self, prop)
	return signalOf(self, "prop:" .. prop)
end)
roblox.implementMethod("Instance", "GetAttributeChangedSignal", function(self, a)
	return signalOf(self, "attr:" .. a)
end)
roblox.implementMethod("Instance", "WaitForChild", function(self, name)
	local c = self:FindFirstChild(name)
	if not c then
		error("WaitForChild : " .. name .. " absent de " .. self:GetFullName())
	end
	return c
end)
for _, m in { "CaptureFocus", "ReleaseFocus" } do
	roblox.implementMethod("TextBox", m, function() end)
end
roblox.implementMethod("TextBox", "IsFocused", function()
	return false
end)

-- ---------- services ----------
local screen = { w = 1280, h = 720, touch = false, keyboard = true, gamepad = false, inset = 58 }
Shim.screen = screen
local game = Instance.new("DataModel")
Shim.game = game
local workspace = game:GetService("Workspace")
local camera = Instance.new("Camera")
camera.Parent = workspace
roblox.implementProperty("Workspace", "CurrentCamera", function()
	return camera
end, function() end)
roblox.implementProperty("Camera", "ViewportSize", function()
	return roblox.Vector2.new(screen.w, screen.h)
end)
roblox.implementProperty("GuiObject", "AbsoluteSize", function()
	return roblox.Vector2.new(0, 0)
end)
roblox.implementProperty("GuiObject", "AbsolutePosition", function()
	return roblox.Vector2.new(0, 0)
end)
roblox.implementProperty("ScreenGui", "AbsoluteSize", function()
	return roblox.Vector2.new(screen.w, screen.h - screen.inset)
end)
roblox.implementProperty("TextLabel", "TextBounds", function(self)
	return roblox.Vector2.new(#self.Text * self.TextSize * 0.55, self.TextSize)
end)
roblox.implementProperty("TextButton", "TextBounds", function(self)
	return roblox.Vector2.new(#self.Text * self.TextSize * 0.55, self.TextSize)
end)
roblox.implementProperty("UserInputService", "TouchEnabled", function()
	return screen.touch
end)
roblox.implementProperty("UserInputService", "KeyboardEnabled", function()
	return screen.keyboard
end)
roblox.implementProperty("UserInputService", "GamepadEnabled", function()
	return screen.gamepad
end)
roblox.implementProperty("UserInputService", "MouseEnabled", function()
	return screen.keyboard
end)
roblox.implementProperty("UserInputService", "MouseBehavior", function()
	return roblox.Enum.MouseBehavior.Default
end, function() end)
roblox.implementProperty("UserInputService", "MouseIconEnabled", function()
	return true
end, function() end)
roblox.implementMethod("UserInputService", "GetLastInputType", function()
	return if screen.touch then roblox.Enum.UserInputType.Touch else roblox.Enum.UserInputType.MouseButton1
end)
roblox.implementMethod("UserInputService", "IsKeyDown", function()
	return false
end)
roblox.implementMethod("UserInputService", "GetConnectedGamepads", function()
	return {}
end)
roblox.implementProperty("Player", "LocaleId", function()
	return screen.locale or "fr-fr"
end)
roblox.implementMethod("RunService", "IsStudio", function()
	return false
end)
roblox.implementMethod("RunService", "IsClient", function()
	return true
end)
roblox.implementMethod("RunService", "IsServer", function()
	return false
end)
roblox.implementMethod("RunService", "BindToRenderStep", function() end)
roblox.implementMethod("RunService", "UnbindFromRenderStep", function() end)
roblox.implementMethod("GuiService", "GetGuiInset", function()
	return roblox.Vector2.new(0, screen.inset), roblox.Vector2.new(0, 0)
end)
roblox.implementProperty("GuiService", "SelectedObject", function()
	return nil
end, function() end)
roblox.implementProperty("GuiService", "TouchControlsEnabled", function()
	return true
end, function() end)
roblox.implementMethod("SoundService", "PlayLocalSound", function() end)
roblox.implementMethod("Sound", "Play", function() end)
roblox.implementMethod("Sound", "Stop", function() end)
roblox.implementMethod("MarketplaceService", "PromptProductPurchase", function() end)
roblox.implementMethod("MarketplaceService", "PromptGamePassPurchase", function() end)
-- largeur moyenne d'un caractère ≈ 0,55 de la taille ; repli en lignes dans la largeur donnée
roblox.implementMethod("TextService", "GetTextSize", function(_, text, size, _font, bounds)
	local w = (utf8.len(text) or #text) * size * 0.55
	local maxW = if bounds and bounds.X > 0 then bounds.X else math.huge
	local lines = math.max(1, math.ceil(w / maxW))
	return roblox.Vector2.new(math.min(w, maxW), lines * size)
end)
-- modèles 3D (vignettes des ViewportFrame, pas rendues ici) : placement neutre
roblox.implementMethod("Model", "PivotTo", function() end)
roblox.implementMethod("Model", "GetPivot", function()
	return roblox.CFrame.new()
end)
roblox.implementMethod("Model", "GetBoundingBox", function()
	return roblox.CFrame.new(), roblox.Vector3.new(1, 1, 1)
end)
roblox.implementMethod("Model", "ScaleTo", function() end)
roblox.implementMethod("Model", "GetScale", function()
	return 1
end)
roblox.implementMethod("BasePart", "PivotTo", function() end)
roblox.implementMethod("ContextActionService", "BindAction", function() end)
roblox.implementMethod("ContextActionService", "UnbindAction", function() end)
roblox.implementMethod("StarterGui", "SetCoreGuiEnabled", function() end)
roblox.implementMethod("StarterGui", "SetCore", function() end)

-- joueur local
local players = game:GetService("Players")
local me = Instance.new("Player")
me.Name = "Voyageur"
me.DisplayName = "Asko"
me.UserId = 1
me.Parent = players
local playerGui = Instance.new("PlayerGui")
playerGui.Parent = me
players.LocalPlayer = me
roblox.implementMethod("Players", "GetPlayerByUserId", function(_, id)
	return if id == 1 then me else nil
end)
roblox.implementMethod("Player", "GetMouse", function()
	return { Hit = roblox.CFrame.new(), X = 0, Y = 0 }
end)
Shim.me = me
Shim.playerGui = playerGui

-- télécommandes : le scénario fournit les réponses du « serveur »
Shim.server = {} -- [nom] = function(action, ...) → réponse
Shim.fired = {}
roblox.implementMethod("RemoteFunction", "InvokeServer", function(self, ...)
	local h = Shim.server[self.Name]
	if h then
		return h(...)
	end
	return nil
end)
roblox.implementMethod("RemoteEvent", "FireServer", function(self, ...)
	table.insert(Shim.fired, { self.Name, ... })
end)
local remotes = Instance.new("Folder")
remotes.Name = "Remotes"
remotes.Parent = game:GetService("ReplicatedStorage")
function Shim.remote(name: string, class: string)
	local r = remotes:FindFirstChild(name) or Instance.new(class)
	r.Name = name
	r.Parent = remotes
	return r
end

-- TweenService : l'état final s'applique tout de suite (l'image montre l'écran posé)
local TweenInfo = {
	new = function(...)
		return { ... }
	end,
}
roblox.implementMethod("TweenService", "Create", function(_, inst, _info, goals)
	local tw = { Completed = Signal.new() }
	function tw:Play()
		for k, v in goals do
			pcall(function()
				inst[k] = v
			end)
		end
	end
	function tw:Cancel() end
	function tw:Pause() end
	return tw
end)

-- ---------- task : rien de différé ne s'exécute ----------
local task = {
	spawn = function(fn, ...)
		if type(fn) == "function" then
			local co = coroutine.create(fn)
			local ok, err = coroutine.resume(co, ...)
			if not ok then
				warn("task.spawn : " .. tostring(err))
			end
		end
	end,
	defer = function() end,
	delay = function() end,
	-- dans une tâche, attendre suspend la tâche pour toujours (les boucles d'arrière-plan ne tournent pas)
	wait = function()
		if coroutine.isyieldable() then
			coroutine.yield()
		end
		return 0
	end,
	cancel = function() end,
	synchronize = function() end,
	desynchronize = function() end,
}
task.spawn = task.spawn

-- Random (absent de Lune) : générateur simple et déterministe
local RandomT = {}
RandomT.__index = RandomT
function RandomT.new(seed)
	return setmetatable({ s = (seed or 1) % 2147483647 }, RandomT)
end
function RandomT:NextNumber(a, b)
	self.s = (self.s * 48271) % 2147483647
	local f = self.s / 2147483647
	return if a then a + (b - a) * f else f
end
function RandomT:NextInteger(a, b)
	return math.floor(self:NextNumber(a, b + 1))
end

local DateTimeT = {
	now = function()
		return { UnixTimestamp = os.time(), UnixTimestampMillis = os.time() * 1000 }
	end,
}

-- ---------- arbre des modules (comme le projet Rojo) ----------
local paths = {} -- numéro du ModuleScript → fichier
local byFile = {} -- fichier → ModuleScript (pour « script » d'un module chargé par chemin)
local function mount(dir: string, parent, name: string)
	local initFile = nil
	for _, n in { "init.luau", "init.client.luau", "init.server.luau" } do
		if fs.isFile(dir .. "/" .. n) then
			initFile = dir .. "/" .. n
		end
	end
	local node
	if initFile and string.find(initFile, "init.luau$") then
		node = Instance.new("ModuleScript")
		paths[idOf(node)] = initFile
		byFile[initFile] = node
	else
		node = Instance.new("Folder")
	end
	node.Name = name
	node.Parent = parent
	for _, entry in fs.readDir(dir) do
		local full = dir .. "/" .. entry
		if fs.isDir(full) then
			mount(full, node, entry)
		elseif string.match(entry, "%.luau$") and not string.match(entry, "^init%.") then
			if not string.match(entry, "%.server%.luau$") and not string.match(entry, "%.client%.luau$") then
				local m = Instance.new("ModuleScript")
				m.Name = string.gsub(entry, "%.luau$", "")
				m.Parent = node
				paths[idOf(m)] = full
				byFile[full] = m
			end
		end
	end
	return node
end
local shared = mount(ROOT .. "/shared", game:GetService("ReplicatedStorage"), "Shared")
local spsFolder = game:GetService("StarterPlayer"):FindFirstChild("StarterPlayerScripts") or Instance.new("StarterPlayerScripts")
spsFolder.Parent = game:GetService("StarterPlayer")
local client = mount(ROOT .. "/client", spsFolder, "Client")

local cache = {}
local requireModule
local base = {
	game = game,
	workspace = workspace,
	Instance = Instance,
	UDim = roblox.UDim,
	UDim2 = roblox.UDim2,
	Vector2 = roblox.Vector2,
	Vector3 = roblox.Vector3,
	CFrame = roblox.CFrame,
	Color3 = roblox.Color3,
	ColorSequence = roblox.ColorSequence,
	ColorSequenceKeypoint = roblox.ColorSequenceKeypoint,
	NumberSequence = roblox.NumberSequence,
	NumberSequenceKeypoint = roblox.NumberSequenceKeypoint,
	NumberRange = roblox.NumberRange,
	Font = roblox.Font,
	Enum = roblox.Enum,
	Rect = roblox.Rect,
	BrickColor = roblox.BrickColor,
	PhysicalProperties = roblox.PhysicalProperties,
	TweenInfo = TweenInfo,
	Random = RandomT,
	DateTime = DateTimeT,
	task = task,
	tick = os.clock,
	time = os.clock,
	wait = function()
		return 0
	end,
	delay = function() end,
	spawn = function() end,
}
local function loadFile(file: string, m)
	if cache[file] ~= nil then
		return cache[file]
	end
	local env = table.clone(base)
	env.script = m or byFile[file]
	local dir = string.match(file, "^(.*)/[^/]+$")
	env.require = function(x)
		if type(x) == "string" then
			local rel = string.gsub(x, "^%./", "")
			local target = dir .. "/" .. rel
			while string.find(target, "/[^/]+/%.%./") do
				target = string.gsub(target, "/[^/]+/%.%./", "/", 1)
			end
			for _, cand in { target .. ".luau", target .. "/init.luau" } do
				if fs.isFile(cand) then
					return loadFile(cand, nil)
				end
			end
			error("module introuvable : " .. x .. " depuis " .. file)
		end
		return requireModule(x)
	end
	local fn = luau.load(fs.readFile(file), { debugName = file, environment = env })
	local result = fn()
	cache[file] = result
	return result
end
function requireModule(m)
	local file = paths[idOf(m)]
	if not file then
		error("module inconnu : " .. tostring(m and m:GetFullName()))
	end
	return loadFile(file, m)
end

function Shim.setup(opts)
	for k, v in opts or {} do
		screen[k] = v
	end
	-- propriétés réelles sans valeur par défaut dans Lune : on les pose directement
	game:GetService("LocalizationService").RobloxLocaleId = screen.locale or "fr-fr"
	me.LocaleId = screen.locale or "fr-fr"
	camera.ViewportSize = roblox.Vector2.new(screen.w, screen.h)
	local uis = game:GetService("UserInputService")
	for k, v in { TouchEnabled = screen.touch, KeyboardEnabled = screen.keyboard, GamepadEnabled = screen.gamepad, MouseEnabled = screen.keyboard } do
		pcall(function()
			uis[k] = v
		end)
	end
end

-- module du client par chemin relatif à src/client (ex. "Ui/Style")
function Shim.client(path: string)
	local node = client
	for part in string.gmatch(path, "[^/]+") do
		node = node:FindFirstChild(part) or error("introuvable : " .. path)
	end
	return requireModule(node)
end
function Shim.shared(path: string)
	local node = shared
	for part in string.gmatch(path, "[^/]+") do
		node = node:FindFirstChild(part) or error("introuvable : " .. path)
	end
	return requireModule(node)
end

-- ---------- export ----------
local function udim2(u)
	return { u.X.Scale, u.X.Offset, u.Y.Scale, u.Y.Offset }
end
local function udim(u)
	return { u.Scale, u.Offset }
end
local function hex(c)
	return string.format("#%02x%02x%02x", math.floor(c.R * 255 + 0.5), math.floor(c.G * 255 + 0.5), math.floor(c.B * 255 + 0.5))
end
local function enum(e)
	return e and e.Name
end
local function font(inst)
	local ok, f = pcall(function()
		return inst.FontFace
	end)
	if ok and f then
		return { f.Family, f.Weight.Value }
	end
	return { "?", 400 }
end

local function mod(inst)
	local c = inst.ClassName
	if c == "UICorner" then
		return { c = c, r = udim(inst.CornerRadius) }
	elseif c == "UIStroke" then
		return { c = c, col = hex(inst.Color), th = inst.Thickness, tr = inst.Transparency, mode = enum(inst.ApplyStrokeMode), on = inst.Enabled, pos = enum(inst.BorderStrokePosition) }
	elseif c == "UIGradient" then
		local cols, trs = {}, {}
		for _, k in inst.Color.Keypoints do
			table.insert(cols, { k.Time, hex(k.Value) })
		end
		for _, k in inst.Transparency.Keypoints do
			table.insert(trs, { k.Time, k.Value })
		end
		return { c = c, col = cols, tr = trs, rot = inst.Rotation, off = { inst.Offset.X, inst.Offset.Y }, on = inst.Enabled }
	elseif c == "UIListLayout" then
		return {
			c = c,
			dir = enum(inst.FillDirection),
			pad = udim(inst.Padding),
			ha = enum(inst.HorizontalAlignment),
			va = enum(inst.VerticalAlignment),
			sort = enum(inst.SortOrder),
			wraps = inst.Wraps,
			hflex = enum(inst.HorizontalFlex),
			vflex = enum(inst.VerticalFlex),
			ila = enum(inst.ItemLineAlignment),
		}
	elseif c == "UIGridLayout" then
		return {
			c = c,
			cell = udim2(inst.CellSize),
			pad = udim2(inst.CellPadding),
			dir = enum(inst.FillDirection),
			max = inst.FillDirectionMaxCells,
			ha = enum(inst.HorizontalAlignment),
			va = enum(inst.VerticalAlignment),
			sort = enum(inst.SortOrder),
		}
	elseif c == "UIPadding" then
		return { c = c, t = udim(inst.PaddingTop), b = udim(inst.PaddingBottom), l = udim(inst.PaddingLeft), r = udim(inst.PaddingRight) }
	elseif c == "UIScale" then
		return { c = c, s = inst.Scale }
	elseif c == "UIAspectRatioConstraint" then
		return { c = c, r = inst.AspectRatio, dom = enum(inst.DominantAxis), t = enum(inst.AspectType) }
	elseif c == "UISizeConstraint" then
		-- MaxSize vaut l'infini par défaut, que le JSON ne sait pas écrire
		return { c = c, min = { inst.MinSize.X, inst.MinSize.Y }, max = { math.min(inst.MaxSize.X, 1e9), math.min(inst.MaxSize.Y, 1e9) } }
	elseif c == "UITextSizeConstraint" then
		return { c = c, min = inst.MinTextSize, max = inst.MaxTextSize }
	elseif c == "UIFlexItem" then
		return { c = c, mode = enum(inst.FlexMode) }
	end
	return nil
end

local function node(inst)
	local c = inst.ClassName
	local out = { c = c, n = inst.Name, kids = {}, mods = {} }
	local isGui = inst:IsA("GuiObject")
	if inst:IsA("LayerCollector") then
		out.on = inst.Enabled
		if c == "ScreenGui" then
			out.order = inst.DisplayOrder
			out.ignoreInset = inst.IgnoreGuiInset
		end
	end
	if isGui then
		out.sz = udim2(inst.Size)
		out.pos = udim2(inst.Position)
		out.ap = { inst.AnchorPoint.X, inst.AnchorPoint.Y }
		out.vis = inst.Visible
		out.bg = hex(inst.BackgroundColor3)
		out.bgt = inst.BackgroundTransparency
		out.z = inst.ZIndex
		out.lo = inst.LayoutOrder
		out.rot = inst.Rotation
		out.as = enum(inst.AutomaticSize)
		out.clip = inst.ClipsDescendants
		if c == "TextLabel" or c == "TextButton" or c == "TextBox" then
			out.t = inst.Text
			if c == "TextBox" and inst.Text == "" then
				out.ph = inst.PlaceholderText
				out.phc = hex(inst.PlaceholderColor3)
			end
			out.ts = inst.TextSize
			out.f = font(inst)
			out.tc = hex(inst.TextColor3)
			out.tt = inst.TextTransparency
			out.tsc = hex(inst.TextStrokeColor3)
			out.tst = inst.TextStrokeTransparency
			out.xa = enum(inst.TextXAlignment)
			out.ya = enum(inst.TextYAlignment)
			out.wrap = inst.TextWrapped
			out.scaled = inst.TextScaled
			out.rich = inst.RichText
			out.lh = inst.LineHeight
			out.trunc = enum(inst.TextTruncate)
		end
		if c == "ImageLabel" or c == "ImageButton" then
			out.img = inst.Image
			out.imgc = hex(inst.ImageColor3)
			out.imgt = inst.ImageTransparency
			out.st = enum(inst.ScaleType)
		end
		if c == "ScrollingFrame" then
			out.canvas = udim2(inst.CanvasSize)
			out.acs = enum(inst.AutomaticCanvasSize)
		end
	end
	for _, ch in inst:GetChildren() do
		if ch:IsA("GuiObject") or ch:IsA("LayerCollector") or ch:IsA("Folder") then
			table.insert(out.kids, node(ch))
		else
			local m = mod(ch)
			if m then
				table.insert(out.mods, m)
			end
		end
	end
	return out
end

-- écrit l'arbre (ScreenGui ou dossier) et la taille d'écran pour le rendu
function Shim.dump(roots, file: string)
	-- les signaux de propriété ne se déclenchent pas ici : on recopie le texte des ombres sur leur face
	-- (Blocky.text relie .Text de l'ombre à celui de la face, sauf en texte riche)
	for _, r in if type(roots) == "table" then roots else { roots } do
		for _, d in r:GetDescendants() do
			if d.Name == "Face" and d:IsA("TextLabel") and not d.RichText then
				local p = d.Parent
				if p and (p:IsA("TextLabel") or p:IsA("TextButton")) and not p.RichText then
					d.Text = p.Text
				end
			end
		end
	end
	local list = {}
	for _, r in if type(roots) == "table" then roots else { roots } do
		table.insert(list, node(r))
	end
	fs.writeFile(file, serde.encode("json", { screen = screen, roots = list }))
end

return Shim

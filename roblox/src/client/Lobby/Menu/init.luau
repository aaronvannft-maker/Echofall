--!strict
-- Menus du salon, comme le web (src/ui.js) : menu principal, « Rejoindre un salon » et écran du salon
-- (avec ses réglages). Un seul écran à la fois, la caméra suit l'écran (Camera). L'état du groupe vient du
-- serveur (PartyState) ; les actions passent par la fonction Party. Sur un écran bas (téléphone couché),
-- les écrans prennent les mesures compactes du web ; ils sont reconstruits quand on change de format.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local TweenService = game:GetService("TweenService")
local Lang = require(ReplicatedStorage.Shared.Lang)
local Blocky = require(script.Parent.Parent.Ui.Blocky)
local Camera = require(script.Camera)
local Main = require(script.Main)
local Join = require(script.Join)
local Salon = require(script.Salon)
local Casier = require(script.Casier)
local Boutique = require(script.Boutique)
local Aide = require(script.Aide)
local Arsenal = require(script.Arsenal)
local Profil = require(script.Profil)
local Compte = require(script.Compte)
local Tags = require(script.Tags)
local Vitrine = require(script.Vitrine)
local Sfx = require(script.Parent.Parent.Sfx) :: any

local Menu = {}

export type Ctx = {
	gui: ScreenGui,
	compact: boolean,
	call: (string, ...any) -> (boolean, string?), -- action du groupe : réussite, clé d'erreur
	go: (string, any?) -> (), -- "main", "join", "salon", "locker" (avec l'onglet à ouvrir)
	back: () -> (), -- écran précédent (bouton Retour)
	state: () -> any?, -- dernier état du groupe
	toast: (string, boolean?) -> (), -- message (erreur si vrai)
	click: () -> (), -- son d'un bouton
	open: (string) -> (), -- écrans du jeu : locker, shop, profile, settings, howto, arsenal, account, cases
}
export type Screen = { frame: Frame, refresh: (any?) -> (), shown: ((any?) -> ())?, hidden: (() -> ())? }

local me = Players.LocalPlayer

function Menu.init(openScreen: (string) -> boolean)
	local remotes = ReplicatedStorage:WaitForChild("Remotes")
	local actionFn = remotes:WaitForChild("Party") :: RemoteFunction
	local stateEv = remotes:WaitForChild("PartyState") :: RemoteEvent
	local toastEv = remotes:WaitForChild("Toast") :: RemoteEvent

	local gui = Instance.new("ScreenGui")
	gui.Name = "Menu"
	gui.ResetOnSpawn = false
	gui.IgnoreGuiInset = true
	gui.ScreenInsets = Enum.ScreenInsets.DeviceSafeInsets
	gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
	gui.DisplayOrder = 2
	gui.Parent = me:WaitForChild("PlayerGui")

	-- ---------- messages (.notify du web) ----------
	local toastHost = Instance.new("Frame")
	toastHost.Name = "Messages"
	toastHost.BackgroundTransparency = 1
	toastHost.AnchorPoint = Vector2.new(0.5, 0)
	toastHost.Position = UDim2.new(0.5, 0, 0.22, 0)
	toastHost.Size = UDim2.fromOffset(520, 10)
	toastHost.AutomaticSize = Enum.AutomaticSize.Y
	toastHost.ZIndex = 50
	toastHost.Parent = gui
	Blocky.list(toastHost, 6, false, Enum.HorizontalAlignment.Center)
	local function toast(text: string, isErr: boolean?)
		local pill = Instance.new("Frame")
		pill.Name = "Message"
		pill.BackgroundColor3 = Color3.new(1, 1, 1)
		pill.AutomaticSize = Enum.AutomaticSize.XY
		pill.Size = UDim2.new()
		Blocky.corner(pill, 14)
		Blocky.vgrad(pill, if isErr then { { 0, Color3.fromHex("#ff8094"), 1 }, { 1, Color3.fromHex("#c8203c"), 1 } } else { { 0, Blocky.C.p1, 0.97 }, { 1, Blocky.C.p3, 0.97 } })
		Blocky.border(pill, 3, Color3.new(1, 1, 1), 0.5)
		local pad = Instance.new("UIPadding")
		pad.PaddingLeft, pad.PaddingRight = UDim.new(0, 16), UDim.new(0, 16)
		pad.PaddingTop, pad.PaddingBottom = UDim.new(0, 8), UDim.new(0, 9)
		pad.Parent = pill
		local t = Blocky.text(pill, { text = text, px = 15, kind = "display", stroke = 3, shadow = 2, size = UDim2.new(), auto = Enum.AutomaticSize.XY })
		t.TextWrapped = false
		pill.Parent = toastHost
		local scale = Instance.new("UIScale")
		scale.Scale = 0.6
		scale.Parent = pill
		TweenService:Create(scale, TweenInfo.new(0.35, Enum.EasingStyle.Back, Enum.EasingDirection.Out), { Scale = 1 }):Play()
		task.delay(3.2, function()
			TweenService:Create(scale, TweenInfo.new(0.2), { Scale = 0 }):Play()
			task.wait(0.2)
			pill:Destroy()
		end)
	end

	-- ---------- état et actions ----------
	local state: any = nil
	local function call(action: string, ...: any): (boolean, string?)
		local ok, res, err = pcall(actionFn.InvokeServer, actionFn, action, ...)
		if not ok then
			return false, "err_?"
		end
		if res ~= true then
			return false, "err_" .. tostring(err or "?")
		end
		return true, nil
	end

	local screens: { [string]: Screen } = {}
	local current = "main"
	local root: Frame? = nil
	local ctx: Ctx

	-- écrans de vitrine (le héros à droite) : casier et boutique
	local VITRINE = { locker = true, shop = true }
	-- écrans ouverts depuis un autre (Retour ramène à celui d'avant)
	local SUB = { locker = true, shop = true, howto = true, arsenal = true, profile = true, account = true }
	local previous = "main"

	local function camFor(name: string)
		local n = if state and state.members then #state.members else 1
		Camera.set(if VITRINE[name] then "locker" elseif name == "salon" then "salon" else "main", n)
	end

	local function go(name: string, arg: any?)
		if name ~= current then
			local old = screens[current]
			if old and old.hidden then
				old.hidden()
			end
			if not SUB[current] then
				previous = current
			end
		end
		current = name
		for key, s in screens do
			s.frame.Visible = key == name
		end
		local s = screens[name]
		if s then
			s.refresh(state)
			if s.shown then
				s.shown(arg)
			end
		end
		camFor(name)
		Tags.visible(name == "salon")
	end

	local function build()
		if root then
			root:Destroy()
		end
		local vs = workspace.CurrentCamera.ViewportSize
		local r = Instance.new("Frame")
		r.Name = "Ecrans"
		r.BackgroundTransparency = 1
		r.Size = UDim2.fromScale(1, 1)
		r.Parent = gui
		root = r
		ctx = {
			gui = gui,
			compact = vs.Y <= 500,
			call = call,
			go = go,
			back = function()
				Sfx.play("uiback")
				go(previous)
			end,
			state = function()
				return state
			end,
			toast = toast,
			click = function()
				Sfx.play("ui")
			end,
			open = function(key: string)
				if key == "knife" then
					go("locker", "knife")
				elseif key == "cases" then
					go("shop", "cases")
				elseif screens[key] then
					go(key)
				elseif not openScreen(key) then
					toast(Lang.t("lb_soon"))
				end
			end,
		}
		screens = {
			main = Main.build(ctx, r),
			join = Join.build(ctx, r),
			salon = Salon.build(ctx, r),
			locker = Casier.build(ctx, r),
			shop = Boutique.build(ctx, r),
			howto = Aide.build(ctx, r),
			arsenal = Arsenal.build(ctx, r),
			profile = Profil.build(ctx, r),
			account = Compte.build(ctx, r),
		}
		go(current)
	end

	local function apply(s: any)
		state = s
		-- un ami rejoint le groupe, on arrive dans le groupe de quelqu'un, ou une recherche est en cours :
		-- direction le salon
		if s and s.members and (#s.members > 1 or s.search) and (current == "main" or current == "join") then
			go("salon")
		end
		for _, sc in screens do
			sc.refresh(state)
		end
		camFor(current)
		Tags.update(state)
	end
	stateEv.OnClientEvent:Connect(apply)
	toastEv.OnClientEvent:Connect(function(key: string, arg: any)
		local isErr = string.sub(key, 1, 4) == "err_" or key == "invite_off" or key == "t_kicked"
		toast(if arg ~= nil then Lang.t(key, arg) else Lang.t(key), isErr)
	end)

	Camera.init()
	Vitrine.init()
	Tags.init(function(uid: number)
		local ok, err = call("kick", uid)
		if not ok then
			toast(Lang.t(err or "err_?"), true)
		end
	end)
	build()
	-- format de l'écran : on reconstruit si on passe de compact à normal (rotation, fenêtre)
	local wasCompact = ctx.compact
	workspace.CurrentCamera:GetPropertyChangedSignal("ViewportSize"):Connect(function()
		local c = workspace.CurrentCamera.ViewportSize.Y <= 500
		if c ~= wasCompact then
			wasCompact = c
			build()
		end
	end)
	task.spawn(function()
		local ok, res, snap = pcall(actionFn.InvokeServer, actionFn, "state")
		if ok and res == true and snap then
			apply(snap)
		end
	end)
end

return Menu

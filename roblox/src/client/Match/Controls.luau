--!nonstrict
-- Commandes de la partie : clavier et souris (touches du web), manette, boutons tactiles.
-- Chaque entrée devient une action nommée ; les modules s'y abonnent avec Controls.on(action, fn(appuyé)).
local UserInputService = game:GetService("UserInputService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Settings = require(script.Parent.Parent.Settings)

local Controls = {}
local handlers: { [string]: { (boolean) -> () } } = {}
local held: { [string]: boolean } = {}

-- touches : celles du web (src/settings.js, DEFAULT_BINDS), remplacées par les paramètres du joueur ;
-- Ctrl gauche s'accroupit aussi tant qu'elle ne sert à rien d'autre
local KEYS: { [Enum.KeyCode]: string } = {}
local MOUSE: { [Enum.UserInputType]: string } = {
	[Enum.UserInputType.MouseButton1] = "fire",
	[Enum.UserInputType.MouseButton2] = "ads",
	[Enum.UserInputType.MouseButton3] = "ping",
}
-- manette (disposition standard du web : DEFAULT_PAD), remplacée par les paramètres du joueur
local PAD: { [Enum.KeyCode]: string } = {}

local function codes(defaults: { [string]: string }, binds: { [string]: string }): { [Enum.KeyCode]: string }
	local out = {}
	for name, action in Settings.Logic.keymap(defaults, binds or {}) do
		local ok, kc = pcall(function()
			return (Enum.KeyCode :: any)[name]
		end)
		if ok and kc then
			out[kc] = action
		end
	end
	return out
end

local function rebuild()
	KEYS = codes(Settings.Logic.KEYS, Settings.get("binds"))
	if not KEYS[Enum.KeyCode.LeftControl] then
		KEYS[Enum.KeyCode.LeftControl] = "crouch"
	end
	PAD = codes(Settings.Logic.PAD, Settings.get("padBinds"))
end
rebuild()
Settings.changed:Connect(function(k)
	if k == "*" or k == "binds" or k == "padBinds" then
		rebuild()
	end
end)

function Controls.on(action: string, fn: (boolean) -> ())
	handlers[action] = handlers[action] or {}
	table.insert(handlers[action], fn)
end

-- déclenche une action (utilisé aussi par les boutons tactiles)
function Controls.press(action: string, down: boolean)
	if held[action] == down then
		return
	end
	held[action] = down
	for _, fn in handlers[action] or {} do
		task.spawn(fn, down)
	end
end

function Controls.held(action: string): boolean
	return held[action] == true
end

local function tap(action: string)
	Controls.press(action, true)
	Controls.press(action, false)
end

-- une touche, deux actions (manette) : appui court → tapAction, appui long (0,35 s) → holdAction ;
-- quand canHold() est faux, tapAction part dès l'appui
function Controls.tapHold(action: string, tapAction: string, holdAction: string, canHold: () -> boolean)
	local at, long = 0, false
	Controls.on(action, function(down)
		if down and not canHold() then
			at = 0
			tap(tapAction)
		elseif down then
			local t = os.clock()
			at, long = t, false
			task.delay(0.35, function()
				if at == t and held[action] then
					long = true
					tap(holdAction)
				end
			end)
		elseif at ~= 0 and not long then
			at = 0
			tap(tapAction)
		end
	end)
end

Controls.tapHold("padPing", "ping", "emote", function()
	return true
end)
Controls.tapHold("padInv", "inventory", "creative", function()
	return ReplicatedStorage:GetAttribute("Creative") == true
end)

local function actionOf(input: InputObject): string?
	return MOUSE[input.UserInputType] or KEYS[input.KeyCode] or PAD[input.KeyCode]
end

UserInputService.InputBegan:Connect(function(input, processed)
	local action = actionOf(input)
	if action and not Settings.capturing and (not processed or MOUSE[input.UserInputType] ~= nil and UserInputService.MouseBehavior == Enum.MouseBehavior.LockCenter) then
		Controls.press(action, true)
	end
end)
UserInputService.InputEnded:Connect(function(input)
	local action = actionOf(input)
	if action then
		Controls.press(action, false)
	end
end)

return Controls

--!nonstrict
-- Commandes de la partie : clavier et souris (touches du web), manette, boutons tactiles.
-- Chaque entrée devient une action nommée ; les modules s'y abonnent avec Controls.on(action, fn(appuyé)).
local UserInputService = game:GetService("UserInputService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Controls = {}
local handlers: { [string]: { (boolean) -> () } } = {}
local held: { [string]: boolean } = {}

-- touches par défaut du web (src/settings.js, DEFAULT_BINDS)
local KEYS: { [Enum.KeyCode]: string } = {
	[Enum.KeyCode.R] = "reload",
	[Enum.KeyCode.E] = "interact",
	[Enum.KeyCode.One] = "slot1",
	[Enum.KeyCode.Two] = "slot2",
	[Enum.KeyCode.Three] = "slot3",
	[Enum.KeyCode.X] = "swap",
	[Enum.KeyCode.Four] = "heal1",
	[Enum.KeyCode.Five] = "heal2",
	[Enum.KeyCode.Six] = "shield1",
	[Enum.KeyCode.Seven] = "shield2",
	[Enum.KeyCode.G] = "grenade",
	[Enum.KeyCode.T] = "smoke",
	[Enum.KeyCode.Space] = "jump",
	[Enum.KeyCode.C] = "crouch",
	[Enum.KeyCode.LeftControl] = "crouch",
	[Enum.KeyCode.M] = "map",
	[Enum.KeyCode.V] = "emote",
	[Enum.KeyCode.LeftShift] = "sprint",
	[Enum.KeyCode.F] = "grapple",
	[Enum.KeyCode.Q] = "pulse",
	[Enum.KeyCode.Tab] = "inventory",
	[Enum.KeyCode.Y] = "inspect",
	[Enum.KeyCode.B] = "creative",
}
local MOUSE: { [Enum.UserInputType]: string } = {
	[Enum.UserInputType.MouseButton1] = "fire",
	[Enum.UserInputType.MouseButton2] = "ads",
	[Enum.UserInputType.MouseButton3] = "ping",
}
-- manette (disposition standard du web : DEFAULT_PAD)
local PAD: { [Enum.KeyCode]: string } = {
	[Enum.KeyCode.ButtonR2] = "fire",
	[Enum.KeyCode.ButtonL2] = "ads",
	[Enum.KeyCode.ButtonX] = "padAction", -- ramasser s'il y a quelque chose, sinon recharger
	[Enum.KeyCode.ButtonY] = "swap",
	[Enum.KeyCode.ButtonR1] = "grenade",
	[Enum.KeyCode.ButtonA] = "jump",
	[Enum.KeyCode.ButtonB] = "crouch",
	[Enum.KeyCode.DPadUp] = "healBest",
	[Enum.KeyCode.DPadDown] = "shieldBest",
	[Enum.KeyCode.ButtonSelect] = "map",
	[Enum.KeyCode.ButtonL1] = "grapple",
	[Enum.KeyCode.ButtonL3] = "sprint",
	[Enum.KeyCode.ButtonR3] = "pulse",
	[Enum.KeyCode.DPadLeft] = "padPing", -- appui court : ping ; appui long : roue des émotes
	[Enum.KeyCode.DPadRight] = "padInv", -- appui court : inventaire ; appui long : menu créatif
}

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
	if action and (not processed or MOUSE[input.UserInputType] ~= nil and UserInputService.MouseBehavior == Enum.MouseBehavior.LockCenter) then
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

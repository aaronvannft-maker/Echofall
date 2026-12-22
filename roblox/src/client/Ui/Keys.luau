--!strict
-- Noms lisibles des touches du clavier et des boutons de la manette (noms d'Enum.KeyCode), comme
-- keyLabel / padLabel du web (src/input.js).
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Lang = require(ReplicatedStorage.Shared.Lang)

local Keys = {}

local COMMON: { [string]: string } = {
	One = "1", Two = "2", Three = "3", Four = "4", Five = "5", Six = "6", Seven = "7", Eight = "8", Nine = "9", Zero = "0",
	Tab = "Tab", Escape = "Échap", Return = "Entrée", Backspace = "⌫",
	ButtonR2 = "R2", ButtonL2 = "L2", ButtonR1 = "R1", ButtonL1 = "L1", ButtonR3 = "R3", ButtonL3 = "L3",
	ButtonA = "A", ButtonB = "B", ButtonX = "X", ButtonY = "Y", ButtonSelect = "Select", ButtonStart = "Start",
}
local FR: { [string]: string } = {
	LeftShift = "Maj", RightShift = "Maj D", LeftControl = "Ctrl", RightControl = "Ctrl D", LeftAlt = "Alt", Space = "Espace",
	DPadUp = "Croix ↑", DPadDown = "Croix ↓", DPadLeft = "Croix ←", DPadRight = "Croix →",
}
local EN: { [string]: string } = {
	LeftShift = "Shift", RightShift = "R-Shift", LeftControl = "Ctrl", RightControl = "R-Ctrl", LeftAlt = "Alt", Space = "Space",
	DPadUp = "D-pad ↑", DPadDown = "D-pad ↓", DPadLeft = "D-pad ←", DPadRight = "D-pad →",
	Escape = "Esc", Return = "Enter",
}

function Keys.label(name: string?): string
	if not name or name == "" then
		return "—"
	end
	local own = if Lang.lang == "fr" then FR else EN
	return own[name] or COMMON[name] or name
end

-- pastille de touche pour le texte riche des écrans (voir Menu/Sheet : [[touche]])
function Keys.kbd(name: string?): string
	return "[[" .. Keys.label(name) .. "]]"
end

return Keys

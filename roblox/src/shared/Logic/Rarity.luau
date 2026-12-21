--!strict
-- Couleur d'une rareté (0 commun → 3 légendaire) et recoloration du liseré lumineux d'une arme.
local Config = require("../Data/Config") :: any

local Rarity = {}

function Rarity.color(rar: number): Color3
	return Color3.fromHex(Config.RARITY[math.clamp(rar, 0, 3) + 1].color)
end

-- les pièces nommées « glow » prennent la couleur de la rareté (modèle au sol, outil ou arme en main)
function Rarity.paint(root: Instance, rar: number)
	local c = Rarity.color(rar)
	for _, d in root:GetDescendants() do
		if d:IsA("BasePart") and d.Name == "glow" then
			d.Color = c
		end
	end
end

return Rarity

--!nonstrict
-- Peint une arme (ou un couteau) aux couleurs d'une finition de skin d'arme : les plus grosses pièces prennent
-- la première couleur, les suivantes les autres ; métal ou mat selon la finition ; les finitions lumineuses
-- éclairent autour d'elles. Les pièces « glow » gardent la couleur de rareté de l'arme (info de jeu).
local Cosmetics = require("../Data/Cosmetics") :: any

local Finish = {}
local SKIP = { Handle = true, glow = true, glass = true }

function Finish.paint(root: Instance, fkey: string)
	local f = Cosmetics.FINISHES[fkey]
	if not f then
		return
	end
	local cols = {}
	for _, c in f.cols do
		table.insert(cols, Color3.fromHex(c))
	end
	local parts = {}
	for _, p in root:GetDescendants() do
		if p:IsA("BasePart") and not SKIP[p.Name] then
			table.insert(parts, p)
		end
	end
	table.sort(parts, function(a, b)
		return a.Size.Magnitude > b.Size.Magnitude
	end)
	local mat = if (f.metal or 0) >= 0.5 then Enum.Material.Metal else Enum.Material.SmoothPlastic
	for i, p in parts do
		p.Color = cols[(i - 1) % #cols + 1]
		p.Material = mat
	end
	if f.glow and parts[1] then
		local light = Instance.new("PointLight")
		light.Name = "FinishLight"
		light.Color = cols[#cols]
		light.Range = 6
		light.Brightness = f.glow
		light.Parent = parts[1]
	end
end

return Finish

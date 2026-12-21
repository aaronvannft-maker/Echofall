--!nonstrict
-- Bibliothèque des modèles 3D du web, importés sur Roblox (scripts/upload-models.mjs) :
-- chargement au démarrage du serveur (InsertService), puis pose d'un modèle selon une entrée de DecorPlan
-- (position, normale, rotation, échelle par axe, couleur de chaque partie).
-- L'import Roblox tourne les modèles d'un demi-tour autour de la verticale : chaque partie est donc remise
-- à l'endroit (HALF) et placée au centre exporté (Gen/models), mis à l'échelle.
local InsertService = game:GetService("InsertService")
local ServerStorage = game:GetService("ServerStorage")
local RS = game:GetService("ReplicatedStorage")
local Lib = require(RS.Shared.Gen.models)
local Ids = require(RS.Shared.Gen.assetIds)
local Scale = require(RS.Shared.World.Scale)

local S = Scale.S
local HALF = CFrame.Angles(0, math.pi, 0)
local Models = { ready = false, failed = {}, missingParts = {} }
local templates: { [string]: { [string]: MeshPart } } = {}

-- les noms de parties peuvent être retouchés à l'import : on compare sans ponctuation
local function norm(s: string): string
	return (string.gsub(string.lower(s), "[^%w]", ""))
end

-- Charge les modèles en parallèle : tous, ou seulement ceux de la liste only (le salon n'en utilise que quelques-uns).
-- Sans effet si tout est déjà chargé.
function Models.load(timeout: number?, only: { string }?)
	if Models.ready then
		return
	end
	local wanted: { [string]: boolean }? = nil
	if only then
		wanted = {}
		for _, name in only do
			(wanted :: any)[name] = true
		end
	end
	local folder = ServerStorage:FindFirstChild("ModelLib") or Instance.new("Folder")
	folder.Name = "ModelLib"
	folder.Parent = ServerStorage
	local pending = 0
	for name, id in Ids.models do
		if not Lib.models[name] or templates[name] or (wanted and not wanted[name]) then
			continue
		end
		pending += 1
		task.spawn(function()
			local ok, model = pcall(InsertService.LoadAsset, InsertService, id)
			if ok and model then
				local parts = {}
				for _, d in model:GetDescendants() do
					if d:IsA("MeshPart") then
						d.Anchored = true
						d.CanCollide = false
						d.CanQuery = false
						d.CanTouch = false
						parts[norm(d.Name)] = d
					end
				end
				model.Name = name
				model.Parent = folder
				templates[name] = parts
			else
				Models.failed[name] = tostring(model)
			end
			pending -= 1
		end)
	end
	local t0 = os.clock()
	while pending > 0 and os.clock() - t0 < (timeout or 90) do
		task.wait(0.05)
	end
	Models.ready = wanted == nil
	for name, err in Models.failed do
		warn("[ECHOFALL] modèle non chargé :", name, err)
	end
end

function Models.has(name: string): boolean
	return templates[name] ~= nil
end

-- repère d'une entrée : position, inclinaison selon la normale du terrain, rotation ry
function Models.frame(e): CFrame
	local cf = CFrame.new(e.x * S, e.y * S, e.z * S)
	local n = e.n
	if n and n.y < 0.999 then
		local axis = Vector3.yAxis:Cross(Vector3.new(n.x, n.y, n.z))
		if axis.Magnitude > 1e-5 then
			cf *= CFrame.fromAxisAngle(axis.Unit, math.acos(math.clamp(n.y, -1, 1)))
		end
	end
	return cf * CFrame.Angles(0, e.ry or 0, 0)
end

-- Pose le modèle d'une entrée de DecorPlan dans parent. Renvoie le nombre de pièces posées (0 si absent).
function Models.place(parent: Instance, e, base: CFrame?): number
	local def = Lib.models[e.m]
	local tpl = templates[e.m]
	if not def or not tpl then
		return 0
	end
	local cf = base or Models.frame(e)
	local n = 0
	for _, pd in def.parts do
		local t = tpl[norm(pd.name)]
		if not t then
			Models.missingParts[e.m .. "/" .. pd.name] = true
			continue
		end
		local p = t:Clone()
		p.Size = Vector3.new(math.max(pd.s[1] * e.sx, 0.002), math.max(pd.s[2] * e.sy, 0.002), math.max(pd.s[3] * e.sz, 0.002)) * S
		p.CFrame = cf * CFrame.new(pd.c[1] * e.sx * S, pd.c[2] * e.sy * S, pd.c[3] * e.sz * S) * HALF
		local glow = e.neon or pd.glow
		if not pd.tex or e.notex then
			if pd.tex then
				pcall(function()
					p.TextureID = ""
				end)
			end
			p.Color = Color3.fromHex(e.col[pd.name] or pd.color)
		end
		p.Material = if glow then Enum.Material.Neon else Enum.Material.SmoothPlastic
		p.CastShadow = not glow
		p.Parent = parent
		n += 1
	end
	return n
end

return Models

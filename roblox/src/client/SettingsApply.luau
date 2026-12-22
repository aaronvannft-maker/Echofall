--!nonstrict
-- Réglages qui valent partout (salon et partie) : volumes, ombres, effets de lumière (halo, rayons, flou de
-- profondeur) et compteur d'images en haut à gauche. Appliqués au chargement puis à chaque changement.
local Lighting = game:GetService("Lighting")
local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local Settings = require(script.Parent.Settings)
local Sfx = require(script.Parent.Sfx)
local Style = require(script.Parent.Ui.Style)

local SettingsApply = {}
local EFFECTS = { "BloomEffect", "SunRaysEffect", "DepthOfFieldEffect" }
local fpsLabel: TextLabel? = nil

-- les effets ajoutés plus tard (cinématiques du casier) suivent aussi le réglage
local function effect(d: Instance)
	for _, cls in EFFECTS do
		if d:IsA(cls) then
			(d :: any).Enabled = Settings.get("effects")
		end
	end
end

local function fps()
	if fpsLabel then
		return
	end
	local gui = Instance.new("ScreenGui")
	gui.Name = "Fps"
	gui.ResetOnSpawn = false
	gui.DisplayOrder = 100
	gui.Parent = Players.LocalPlayer:WaitForChild("PlayerGui")
	local l = Style.text(gui, "", 14, Style.C.muted)
	l.AnchorPoint = Vector2.new(0, 1)
	l.Position = UDim2.new(0, 10, 1, -8)
	l.Size = UDim2.fromOffset(90, 18)
	l.TextXAlignment = Enum.TextXAlignment.Left
	fpsLabel = l
	local frames, t0 = 0, os.clock()
	RunService.RenderStepped:Connect(function()
		frames += 1
		local now = os.clock()
		if now - t0 >= 0.5 then
			l.Text = string.format("%d i/s", math.floor(frames / (now - t0) + 0.5))
			frames, t0 = 0, now
		end
		l.Visible = Settings.get("showFps")
	end)
end

local function apply(k: string)
	local all = k == "*"
	if all or k == "master" or k == "sfx" or k == "music" then
		Sfx.volumes(Settings.get("master"), Settings.get("sfx"), Settings.get("music"))
	end
	if all or k == "shadows" then
		Lighting.GlobalShadows = Settings.get("shadows")
	end
	if all or k == "effects" then
		for _, d in Lighting:GetDescendants() do
			effect(d)
		end
	end
	if (all or k == "showFps") and Settings.get("showFps") then
		fps()
	end
end

function SettingsApply.init()
	Settings.changed:Connect(apply)
	Lighting.DescendantAdded:Connect(effect)
	apply("*")
end

return SettingsApply

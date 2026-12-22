--!strict
-- Ciel et lumière d'une carte, comme le web (src/render.js createSky, fog et lumières) : soleil bas de fin
-- d'après-midi, lumière d'hémisphère violette et pêche, brume de la couleur du brouillard de la carte,
-- dégradé du ciel rendu par l'atmosphère (couleur de l'horizon, déclin vers le violet du zénith).
local Lighting = game:GetService("Lighting")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Data.Config) :: any

local SkyLook = {}

local function hex(s: string): Color3
	return Color3.fromHex(s)
end

local function one(class: string, name: string): any
	local o = Lighting:FindFirstChild(name)
	if not o then
		o = Instance.new(class)
		o.Name = name
		o.Parent = Lighting
	end
	return o
end

function SkyLook.apply(mapKey: string)
	local M = Config.MAPS[mapKey] or Config.MAPS.archipel
	local s = M.sky
	-- soleil du web : direction (-0.55, 0.32, -0.77), soit environ 19° au-dessus de l'horizon
	Lighting.ClockTime = 16.9
	Lighting.GeographicLatitude = 23
	Lighting.Brightness = 2.4
	Lighting.EnvironmentDiffuseScale = 0.6
	Lighting.EnvironmentSpecularScale = 0.5
	Lighting.Ambient = hex(s.mid):Lerp(Color3.new(0, 0, 0), 0.55)
	Lighting.OutdoorAmbient = hex("#d7c8ff"):Lerp(hex(M.fog), 0.35)
	Lighting.ColorShift_Top = hex(s.sun)
	Lighting.ColorShift_Bottom = hex("#ffa58a")
	local atm = one("Atmosphere", "Atmosphere")
	atm.Density = 0.3
	atm.Offset = 0.22
	atm.Color = hex(s.hor):Lerp(hex(M.fog), 0.5)
	atm.Decay = hex(s.mid)
	atm.Glare = 0.45
	atm.Haze = 1.6
	local sky = one("Sky", "Ciel")
	sky.CelestialBodiesShown = true
	sky.SunAngularSize = 16
	sky.MoonAngularSize = 9
	sky.StarCount = if s.stars and s.stars > 0 then 3000 else 0
	local bloom = one("BloomEffect", "Halo")
	bloom.Intensity = 0.5
	bloom.Size = 28
	bloom.Threshold = 1.4
	local cc = one("ColorCorrectionEffect", "Teinte")
	cc.Saturation = 0.12
	cc.Contrast = 0.05
	cc.TintColor = Color3.new(1, 1, 1)
end

return SkyLook

--!nonstrict
-- Cinématique d'un couteau « Légende » (une scène par couteau, voir Scenes/), jouée avant la révélation.
-- Rend la main quand la scène est finie ou passée.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Cases = require(ReplicatedStorage.Shared.Logic.Cases)
local Kit = require(script.Kit)

local Cinematic = {}

function Cinematic.has(item): boolean
	local k = item.kind == "knife" and Cases.knifeById(item.id)
	return k ~= nil and k ~= false and k.legend ~= nil and script.Scenes:FindFirstChild(k.legend) ~= nil
end

function Cinematic.play(gui: ScreenGui, item)
	local k = Cases.knifeById(item.id)
	local scene = require(script.Scenes:FindFirstChild(k.legend))
	local st = Kit.open(gui, scene.SKY)
	local ok, err = pcall(scene.play, st, k)
	st:close()
	if not ok then
		warn("[ECHOFALL] cinématique : " .. tostring(err))
	end
end

return Cinematic

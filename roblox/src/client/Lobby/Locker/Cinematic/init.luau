--!nonstrict
-- Cinématique d'un couteau « Légende » (une scène par couteau, voir Scenes/) ou d'un couteau ultra (scène
-- courte commune), jouée avant la révélation.
-- Rend la main quand la scène est finie ou passée.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Cases = require(ReplicatedStorage.Shared.Logic.Cases)
local Cosmetics = require(ReplicatedStorage.Shared.Data.Cosmetics)
local Kit = require(script.Kit)

local Cinematic = {}

-- scène d'un couteau : la sienne pour une Légende, la scène courte pour un couteau ultra
local function sceneOf(item): ModuleScript?
	local k = item.kind == "knife" and Cases.knifeById(item.id)
	if not k then
		return nil
	end
	if k.legend then
		return script.Scenes:FindFirstChild(k.legend)
	end
	local f = Cosmetics.FINISHES[k.f]
	if k.grade == "ultra" or (f and f.rar == "ultra") then
		return script.Scenes.ultra
	end
	return nil
end

function Cinematic.has(item): boolean
	return sceneOf(item) ~= nil
end

function Cinematic.play(gui: ScreenGui, item)
	local k = Cases.knifeById(item.id)
	local scene = require(sceneOf(item) :: ModuleScript)
	local st = Kit.open(gui, scene.SKY)
	local ok, err = pcall(scene.play, st, k)
	st:close()
	if not ok then
		warn("[ECHOFALL] cinématique : " .. tostring(err))
	end
end

return Cinematic

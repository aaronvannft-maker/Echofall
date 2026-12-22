-- Dans le vrai moteur : données de carte d'un vrai monde (secteurs, calendrier), puis minicarte et grande
-- carte construites et animées à plusieurs instants de la partie (avant, pendant une alerte, après des chutes).
local RS = game:GetService("ReplicatedStorage")
local SSS = game:GetService("ServerScriptService")
local HttpService = game:GetService("HttpService")
local out = {}
local ok, err = pcall(function()
	local lualib = require(RS.Shared.Gen.lualib_bundle)
	local W = require(RS.Shared.Gen.world)
	local MapInfo = require(SSS.Server.World.MapInfo)
	local world = lualib.__TS__New(W.World, 777, { map = "archipel" })
	local sc = W.makeSchedule(world, 777, 1)
	world:applySchedule(sc)
	local info = MapInfo.of(world, sc)
	out.hexes = #info.hexes
	local falling = 0
	for _, h in info.hexes do
		if h.f >= 0 then
			falling += 1
		end
	end
	out.falling = falling
	local phases = {}
	for _, p in sc.phases do
		table.insert(phases, { warn = p.warn, fall = p.fall })
	end
	RS:SetAttribute("Schedule", HttpService:JSONEncode({ phases = phases, voidStart = sc.voidStart }))
	RS:SetAttribute("MapInfo", HttpService:JSONEncode(info))
	local Map = require(game:GetService("StarterPlayer").StarterPlayerScripts.Client.Match.Hud.Map)
	local gui = Instance.new("ScreenGui")
	Map.build(gui)
	task.wait(0.2)
	Map.toggle(true)
	local states = {}
	for _, t in { 0, sc.phases[1].warn + 1, sc.phases[2].fall + 1 } do
		RS:SetAttribute("MatchStart", workspace:GetServerTimeNow() - t)
		Map.update()
		local visible = 0
		for _, d in gui:GetDescendants() do
			if d:IsA("Frame") and d.Parent and d.Parent:IsA("Frame") and #d.Parent:GetChildren() == 3 and d.Parent.Visible then
				visible += 1
			end
		end
		table.insert(states, math.floor(visible / 3))
	end
	out.visibleHexesOverTime = states -- (mini + grande) : de moins en moins de secteurs
	out.guiObjects = #gui:GetDescendants()
end)
out.ok, out.err = ok, if ok then nil else tostring(err)
return HttpService:JSONEncode(out)

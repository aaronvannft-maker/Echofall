-- Dans le vrai moteur : les 7 cinématiques des couteaux « Légende » se jouent jusqu'au bout sans erreur
-- (côté serveur, sans image : on vérifie le déroulé, pas le rendu), et le ciel est rendu après chacune.
local RS = game:GetService("ReplicatedStorage")
local Lighting = game:GetService("Lighting")
local HttpService = game:GetService("HttpService")
local out = { scenes = {} }
local ok, err = pcall(function()
	local Cases = require(RS.Shared.Logic.Cases)
	local Client = game:GetService("StarterPlayer").StarterPlayerScripts:FindFirstChild("Client")
	local Cin = Client.Lobby.Locker.Cinematic
	local Kit = require(Cin.Kit)
	local clock0 = Lighting.ClockTime
	for _, k in Cases.LEGENDS do
		local scene = require(Cin.Scenes:FindFirstChild(k.legend))
		local gui = Instance.new("ScreenGui")
		local t0 = os.clock()
		local st = Kit.open(gui, scene.SKY)
		local okS, errS = pcall(scene.play, st, k)
		local parts = #st.folder:GetDescendants()
		st:close()
		out.scenes[k.legend] = { ok = okS, err = if okS then nil else tostring(errS), seconds = math.floor((os.clock() - t0) * 10) / 10, parts = parts }
	end
	out.skyRestored = Lighting.ClockTime == clock0
	out.leftovers = workspace:FindFirstChild("Cinematique") ~= nil
end)
out.ok, out.err = ok, if ok then nil else tostring(err)
return HttpService:JSONEncode(out)

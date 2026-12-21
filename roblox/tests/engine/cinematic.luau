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
	-- les 7 Légendes, puis la scène courte d'un couteau ultra
	local list = table.clone(Cases.LEGENDS)
	for _, k in require(RS.Shared.Data.Cosmetics).KNIVES do
		if k.grade == "ultra" and not k.legend then
			table.insert(list, k)
			break
		end
	end
	for _, k in list do
		local scene = require(Cin.Scenes:FindFirstChild(k.legend or "ultra"))
		local gui = Instance.new("ScreenGui")
		local t0 = os.clock()
		local st = Kit.open(gui, scene.SKY)
		local okS, errS = pcall(scene.play, st, k)
		local parts = #st.folder:GetDescendants()
		st:close()
		out.scenes[k.legend or "ultra"] = { ok = okS, err = if okS then nil else tostring(errS), seconds = math.floor((os.clock() - t0) * 10) / 10, parts = parts }
	end
	-- éléments en orbite : chaque thème se construit et s'anime, en vrai monde et en fenêtre 3D
	local Orbit = require(RS.Shared.Visual.Orbit)
	out.orbits = {}
	for _, k in Cases.LEGENDS do
		local f = Instance.new("Folder")
		f.Parent = workspace
		local okW = pcall(function()
			local w = Orbit.build(f, k.legend, true)
			local v = Orbit.build(Instance.new("ViewportFrame"), k.legend, false)
			for i = 1, 20 do
				w.step(i * 0.1, CFrame.new(0, 50, 0), 3.2)
				v.step(i * 0.1, CFrame.identity, 2)
			end
			w.destroy()
			v.destroy()
		end)
		out.orbits[k.legend] = okW and #f:GetChildren() == 0
		f:Destroy()
	end
	out.skyRestored = Lighting.ClockTime == clock0
	out.leftovers = workspace:FindFirstChild("Cinematique") ~= nil
end)
out.ok, out.err = ok, if ok then nil else tostring(err)
return HttpService:JSONEncode(out)

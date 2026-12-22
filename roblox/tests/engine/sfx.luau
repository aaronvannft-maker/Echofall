-- Dans le vrai moteur : chaque son de la planche se joue sans erreur (avec et sans position), et la
-- planche audio se charge (validée par la modération Roblox) avec la bonne durée.
local RS = game:GetService("ReplicatedStorage")
local HttpService = game:GetService("HttpService")
local out = {}
local ok, err = pcall(function()
	local Client = game:GetService("StarterPlayer").StarterPlayerScripts:FindFirstChild("Client")
	local Sfx = require(Client.Sfx)
	local Data = require(RS.Shared.Data.Sounds)
	local n, bad = 0, {}
	for name in Data.sounds do
		if name ~= "music" then
			local okP, e = pcall(Sfx.play, name, nil, 1)
			local okQ, e2 = pcall(Sfx.play, name, Vector3.new(0, 10, 0), 1)
			if okP and okQ then
				n += 1
			else
				table.insert(bad, name .. " : " .. tostring(e or e2))
			end
		end
	end
	out.played, out.bad = n, bad
	Sfx.music(true, 0.3)
	Sfx.music(false)
	local s = Instance.new("Sound")
	s.SoundId = "rbxassetid://" .. Data.id
	s.Parent = workspace
	local t0 = os.clock()
	while not s.IsLoaded and os.clock() - t0 < 15 do
		task.wait(0.2)
	end
	out.loaded, out.length = s.IsLoaded, s.TimeLength
	local last = 0
	for _, d in Data.sounds do
		last = math.max(last, d.start + d.len)
	end
	out.expected = last
end)
out.ok, out.err = ok, if ok then nil else tostring(err)
return HttpService:JSONEncode(out)

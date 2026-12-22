-- Dans le vrai moteur : deux groupes en partie rapide et un groupe en classé entrent dans la file ; les deux
-- groupes rapides partent ensemble, le groupe classé part seul (jamais mélangé). Puis récompenses d'une
-- partie classée : la cote bouge, le rang est rendu.
local SSS = game:GetService("ServerScriptService")
local RS = game:GetService("ReplicatedStorage")
local HttpService = game:GetService("HttpService")
local out = { launched = {} }
local ok, err = pcall(function()
	local Matchmaker = require(SSS:WaitForChild("Server").Lobby.Matchmaker)
	Matchmaker.onLaunch(function(code, id)
		out.launched[code] = id
	end)
	local t0 = os.clock()
	local tag = string.sub(HttpService:GenerateGUID(false), 1, 4)
	local A, B, C = "RA" .. tag, "RB" .. tag, "RC" .. tag
	Matchmaker.start(A, function()
		return 2
	end, "br")
	Matchmaker.start(B, function()
		return 3
	end, "br")
	Matchmaker.start(C, function()
		return 2
	end, "ranked")
	Matchmaker.init()
	while os.clock() - t0 < 50 and not (out.launched[A] and out.launched[B] and out.launched[C]) do
		task.wait(0.5)
	end
	out.seconds = math.floor(os.clock() - t0)
	out.quickTogether = out.launched[A] ~= nil and out.launched[A] == out.launched[B]
	out.rankedAlone = out.launched[C] ~= nil and out.launched[C] ~= out.launched[A]
	-- récompenses classées avec la logique du profil
	local Profile = require(RS.Shared.Logic.Profile)
	local prof = Profile.new(nil, nil)
	local elo0 = prof.p.ranked.elo
	local r = prof:award({ mode = "ranked", ranked = true, teamSize = 1, field = { 1000, 1100, 900 }, place = 1, total = 30, kills = 6, dmg = 900, seconds = 600 })
	out.eloBefore, out.eloAfter = elo0, prof.p.ranked.elo
	out.delta = r.ranked and r.ranked.delta
	out.label = r.ranked and r.ranked.after.label
end)
out.ok, out.err = ok, if ok then nil else tostring(err)
return HttpService:JSONEncode(out)

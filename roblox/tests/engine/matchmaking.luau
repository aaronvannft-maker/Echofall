-- Dans le vrai moteur : deux groupes entrent dans la file (MemoryStore) ; au bout d'environ 20 s le serveur
-- élu forme une seule partie et attribue le même serveur réservé aux deux groupes.
local SSS = game:GetService("ServerScriptService")
local HttpService = game:GetService("HttpService")
local out = { launched = {} }
local ok, err = pcall(function()
	local Matchmaker = require(SSS:WaitForChild("Server").Lobby.Matchmaker)
	Matchmaker.onLaunch(function(code, id)
		out.launched[code] = id
	end)
	local t0 = os.clock()
	out.startA = Matchmaker.start("TESTA", function()
		return 2
	end)
	out.startB = Matchmaker.start("TESTB", function()
		return 3
	end)
	out.sinceA = Matchmaker.since("TESTA") ~= nil
	Matchmaker.init()
	while os.clock() - t0 < 45 and not (out.launched.TESTA and out.launched.TESTB) do
		task.wait(0.5)
	end
	out.seconds = math.floor(os.clock() - t0)
	out.sameServer = out.launched.TESTA ~= nil and out.launched.TESTA == out.launched.TESTB
	out.sinceAfter = Matchmaker.since("TESTA")
end)
out.ok, out.err = ok, if ok then nil else tostring(err)
return HttpService:JSONEncode(out)

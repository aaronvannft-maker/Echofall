-- Test de fumée dans le vrai moteur Roblox (lancé par scripts/engine.mjs) :
-- les modules partagés se chargent (require par chaîne compris) et la logique répond.
local RS = game:GetService("ReplicatedStorage")
local HttpService = game:GetService("HttpService")
local out = {}
local ok, err = pcall(function()
	local Shared = RS:WaitForChild("Shared", 10)
	local Cases = require(Shared.Logic.Cases)
	local Profile = require(Shared.Logic.Profile)
	local Ranked = require(Shared.Logic.Ranked)
	out.version = require(Shared.Data.Config).VERSION
	out.odds = Cases.odds("mixte")
	out.rank = Ranked.rankLabel({ elo = 1350 })
	local P = Profile.new(nil, {})
	out.cases = #P.p.cases
	out.challenges = #P:challenges()
end)
out.ok, out.err = ok, if ok then nil else tostring(err)
print("[smoke]", ok, err)
return HttpService:JSONEncode(out)

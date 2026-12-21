-- Dans le vrai moteur : achats Robux. Chaque produit accorde ce qu'il faut au profil (Éclats, caisse,
-- skin choisi ou de remplacement, passe de combat) ; les produits existent bien côté Roblox avec leurs prix.
local SSS = game:GetService("ServerScriptService")
local RS = game:GetService("ReplicatedStorage")
local HttpService = game:GetService("HttpService")
local MarketplaceService = game:GetService("MarketplaceService")
local out = {}
local ok, err = pcall(function()
	local Profile = require(RS.Shared.Logic.Profile)
	local Products = require(RS.Shared.Data.Products)
	local SkinsData = require(RS.Shared.Data.Skins)
	local Purchases = require(SSS:WaitForChild("Server").Shop.Purchases)
	local prof = Profile.new(nil)
	local c0, n0 = prof:coins(), #prof.p.cases
	out.coins = Purchases.grant(prof, Products.products.coins1400) == "coins" and prof:coins() - c0
	out.case = Purchases.grant(prof, Products.products.caseCouteaux) == "case" and prof.p.cases[#prof.p.cases].kind
	out.cases = #prof.p.cases - n0
	local legend
	for _, s in SkinsData.SKINS do
		if s.shop and s.rar == "legendaire" then
			legend = s
		end
	end
	out.skinChosen = Purchases.grant(prof, Products.products.skinLegend, legend.id) == "skin" and prof:ownsSkin(legend.id)
	out.skinFallback = Purchases.grant(prof, Products.products.skinLegend, legend.id) == "skin" -- déjà possédé : un autre
	out.pass = Purchases.grant(prof, Products.products.pass1) == "pass" and prof.p.bp["1"].paid
	-- les produits existent côté Roblox, aux bons prix
	out.info = {}
	for key, pr in Products.products do
		local ok2, info = pcall(MarketplaceService.GetProductInfoAsync, MarketplaceService, pr.id, Enum.InfoType.Product)
		out.info[key] = if ok2 then info.PriceInRobux == pr.price else tostring(info)
	end
	local ok3, vip = pcall(MarketplaceService.GetProductInfoAsync, MarketplaceService, Products.passes.vip.id, Enum.InfoType.GamePass)
	out.vip = if ok3 then { price = vip.PriceInRobux, sale = vip.IsForSale } else tostring(vip)
end)
out.ok, out.err = ok, if ok then nil else tostring(err)
return HttpService:JSONEncode(out)

--!nonstrict
-- Achats en Robux (MarketplaceService) aux prix validés (Shared/Data/Products, créés par scripts/products.mjs) :
-- packs d'Éclats, caisses, skins en achat direct (le joueur choisit le skin avant de payer), passe de combat,
-- et le Pass VIP (XP et Éclats +25 %). Chaque reçu n'est accordé qu'une fois (liste des reçus dans le profil)
-- et le profil est sauvegardé avant de confirmer l'achat à Roblox.
local MarketplaceService = game:GetService("MarketplaceService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Products = require(ReplicatedStorage.Shared.Data.Products)
local SkinsData = require(ReplicatedStorage.Shared.Data.Skins)
local Cases = require(ReplicatedStorage.Shared.Logic.Cases)
local Remotes = require(script.Parent.Parent.Remotes)
local ProfileService = require(script.Parent.Parent.ProfileService)

local Purchases = {}
local MAX_RECEIPTS = 100
local byId: { [number]: any } = {}
for _, pr in Products.products do
	byId[pr.id] = pr
end
local choice: { [Player]: { [string]: number } } = {} -- skin choisi avant de payer, par rareté

-- skin donné pour un achat direct : celui choisi s'il est valable, sinon le premier skin de boutique
-- de cette rareté que le joueur n'a pas encore
local function skinFor(prof, rar: string, wanted: number?): any?
	local sk = wanted and Cases.skinById(wanted)
	if sk and sk.shop and sk.rar == rar and not prof:ownsSkin(sk.id) then
		return sk
	end
	for _, s in SkinsData.SKINS do
		if s.shop and s.rar == rar and not prof:ownsSkin(s.id) then
			return s
		end
	end
	return nil
end

-- accorde un produit au profil ; rend une courte description de ce qui a été donné
function Purchases.grant(prof, pr, wanted: number?): string
	local p = prof.p
	if pr.coins then
		p.coins += pr.coins
		return "coins"
	elseif pr.case then
		prof:addCases({ { kind = pr.case } })
		return "case"
	elseif pr.skin then
		local sk = skinFor(prof, pr.skin, wanted)
		if sk then
			prof:grant("skin", sk.id)
			p.equip.skin = sk.id
			return "skin"
		end
		p.coins += pr.price * 5 -- tous les skins de cette rareté déjà possédés : remboursé en Éclats
		return "coins"
	elseif pr.pass then
		p.bp = p.bp or {}
		local s = tostring(pr.pass)
		p.bp[s] = p.bp[s] or { xp = 0, got = {} }
		p.bp[s].paid = true
		return "pass"
	end
	return "?"
end

local function processReceipt(r)
	local player = Players:GetPlayerByUserId(r.PlayerId)
	local pr = byId[r.ProductId]
	if not player or not pr then
		return Enum.ProductPurchaseDecision.NotProcessedYet
	end
	local prof = ProfileService.wait(player, 20)
	if not prof or prof.readOnly then
		return Enum.ProductPurchaseDecision.NotProcessedYet
	end
	local receipts = prof.p.receipts
	if not table.find(receipts, r.PurchaseId) then
		Purchases.grant(prof, pr, choice[player] and pr.skin and choice[player][pr.skin])
		table.insert(receipts, r.PurchaseId)
		while #receipts > MAX_RECEIPTS do
			table.remove(receipts, 1)
		end
	end
	if not ProfileService.save(player) then
		return Enum.ProductPurchaseDecision.NotProcessedYet
	end
	ProfileService.push(player)
	return Enum.ProductPurchaseDecision.PurchaseGranted
end

local function checkVip(player: Player, prof)
	local ok, owns = pcall(MarketplaceService.UserOwnsGamePassAsync, MarketplaceService, player.UserId, Products.passes.vip.id)
	if ok and owns and not prof.p.vip then
		prof.p.vip = true
		ProfileService.push(player)
	end
end

function Purchases.init()
	MarketplaceService.ProcessReceipt = processReceipt
	ProfileService.onLoad(checkVip)
	MarketplaceService.PromptGamePassPurchaseFinished:Connect(function(player, passId, bought)
		local prof = ProfileService.get(player)
		if bought and prof and passId == Products.passes.vip.id then
			prof.p.vip = true
			task.spawn(ProfileService.save, player)
			ProfileService.push(player)
		end
	end)
	-- le joueur choisit le skin qu'il va acheter en Robux, puis le client ouvre la fenêtre d'achat
	Remotes.func("Shop").OnServerInvoke = function(player, skinId)
		local sk = Cases.skinById(tonumber(skinId) or -1)
		local pr = nil
		for _, x in Products.products do
			if sk and x.skin == sk.rar then
				pr = x
			end
		end
		if not sk or not sk.shop or not pr then
			return nil
		end
		choice[player] = choice[player] or {}
		choice[player][sk.rar] = sk.id
		return pr.id
	end
	Players.PlayerRemoving:Connect(function(player)
		choice[player] = nil
	end)
end

return Purchases

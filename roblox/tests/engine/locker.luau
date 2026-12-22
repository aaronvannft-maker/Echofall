-- Dans le vrai moteur : casier du salon. Un profil reçoit des caisses et des Éclats, ouvre une caisse
-- (objet tiré + chances), achète un skin d'arme, l'équipe ; les couteaux se construisent en 3D ;
-- les modules d'interface du casier se chargent.
local SSS = game:GetService("ServerScriptService")
local RS = game:GetService("ReplicatedStorage")
local HttpService = game:GetService("HttpService")
local out = {}
local ok, err = pcall(function()
	local Profile = require(RS.Shared.Logic.Profile)
	local Cosmetics = require(RS.Shared.Data.Cosmetics)
	local Knife = require(RS.Shared.Visual.Knife)
	local LockerService = require(SSS:WaitForChild("Server").Lobby.LockerService)
	local prof = Profile.new(nil)
	prof.p.coins = 5000
	prof:addCases({ { kind = "armes" }, { kind = "couteaux" } })
	local ok1, e1, r = LockerService.handle(prof, "open", 1)
	out.open = { ok = ok1, err = e1, kind = r and r.kind, name = r and r.name, cat = r and r.cat, one = r and r.one, left = #prof.p.cases }
	-- skin d'arme achetable
	local ws
	for _, w in Cosmetics.WSKINS do
		if (w.price or 0) > 0 and not prof:ownsWs(w.id) then
			ws = w
			break
		end
	end
	local ok2, e2 = LockerService.handle(prof, "buy", "ws", ws.id)
	out.buy = { ok = ok2, err = e2, owns = prof:ownsWs(ws.id), coins = prof:coins() }
	local ok3 = LockerService.handle(prof, "equip", "ws", ws.id, ws.w)
	out.equip = { ok = ok3, equipped = prof.p.equip.ws[ws.w] == ws.id }
	local ok4, e4 = LockerService.handle(prof, "equip", "skin", 9999)
	out.badSkin = { ok = ok4, err = e4 }
	-- passe de combat : 12 paliers, skin gratuit réclamé ; ligne payante refusée tant qu'elle n'est pas achetée
	local BattlePass = require(RS.Shared.Logic.BattlePass)
	BattlePass.addXp(prof.p, BattlePass.XP_PER_TIER * 12)
	local okC, eC, rC = LockerService.handle(prof, "claim", "f", 12)
	local okP, eP = LockerService.handle(prof, "claim", "p", 1)
	out.pass = { claim = okC, err = eC, skin = rC and rC.skin, owns = prof:ownsSkin(1000), paidRefused = eP, paidOk = okP }
	-- couteaux en 3D
	out.knives = {}
	for _, t in { "pliant", "chasse", "baionnette", "karambit", "papillon", "griffe" } do
		local m = Knife.build({ type = t, f = "phenix" })
		local _, size = m:GetBoundingBox()
		out.knives[t] = { parts = #m:GetChildren(), len = math.floor(size.Magnitude * 100) / 100, handle = m.PrimaryPart ~= nil }
	end
	-- héros habillé (R15) et planeur en 3D
	local HeroLook = require(RS.Shared.Visual.HeroLook)
	local Gear = require(RS.Shared.Visual.Gear)
	local SkinsData = require(RS.Shared.Data.Skins)
	local rig = game:GetService("Players"):CreateHumanoidModelFromDescription(Instance.new("HumanoidDescription"), Enum.HumanoidRigType.R15)
	rig.Parent = workspace
	local shop
	for _, k in SkinsData.SKINS do
		if k.shop then
			shop = k
			break
		end
	end
	HeroLook.apply(rig, shop.id)
	HeroLook.apply(rig, shop.id)
	local outfits = 0
	for _, c in rig:GetChildren() do
		outfits += if c.Name == "HeroOutfit" then 1 else 0
	end
	out.hero = { outfits = outfits, parts = #rig:GetDescendants() }
	rig:Destroy()
	local g = Gear.gliderModel(0, Color3.new(1, 0, 0))
	local _, gs = g:GetBoundingBox()
	out.glider = { parts = #g:GetDescendants(), size = math.floor(gs.Magnitude) }
	-- modules d'interface
	local Client = game:GetService("StarterPlayer").StarterPlayerScripts:FindFirstChild("Client", true)
	out.clientFound = Client ~= nil
	if Client then
		local Lk = Client:FindFirstChild("Locker", true)
		local Catalog = require(Lk.Catalog)
		out.catalog = {
			skins = #Catalog.items(prof, "skin", ""), weapons = #Catalog.weapons(prof), knives = #Catalog.items(prof, "knife", "melee"),
			ws = #Catalog.items(prof, "ws", "aiguille"), gloves = #Catalog.items(prof, "gloves", ""), gliders = #Catalog.items(prof, "glider", ""),
		}
		-- boutique : chaque onglet a des articles, le skin gratuit vient en premier
		local ShopCatalog = require(Lk.ShopCatalog)
		out.shop = {}
		for _, tab in { "skins", "ws", "knives", "cases", "robux" } do
			local items = ShopCatalog.items(prof, tab)
			out.shop[tab] = #items
		end
		local first = ShopCatalog.items(prof, "skins")[1]
		out.shopFirst = first and first.price.kind
		local Reveal = require(Lk.Reveal)
		out.odds = Reveal.oddsText(1 / 2000)
		out.tierUltra = Reveal.tier({ kind = "knife", grade = "ultra" })
	end
end)
out.ok, out.err = ok, if ok then nil else tostring(err)
return HttpService:JSONEncode(out)

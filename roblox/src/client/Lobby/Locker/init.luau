--!nonstrict
-- Casier (client) : le profil du joueur et les actions du casier (équiper, acheter, ouvrir une caisse,
-- passe de combat). Le serveur applique tout (LockerService) et renvoie le profil, que les écrans du menu
-- (Casier, Boutique) redessinent à chaque changement. Ouverture animée des caisses (Reveal) et fenêtre du
-- passe de combat (Pass) dans leur propre ScreenGui.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local MarketplaceService = game:GetService("MarketplaceService")
local Players = game:GetService("Players")
local Lang = require(ReplicatedStorage.Shared.Lang)
local Profile = require(ReplicatedStorage.Shared.Logic.Profile)
local Style = require(script.Parent.Parent.Ui.Style)
local Reveal = require(script.Reveal)
local Pass = require(script.Pass)

local Locker = {}
local changedEv = Instance.new("BindableEvent")
Locker.changed = changedEv.Event -- profil reçu ou modifié (achat, équipement, caisse)
Locker.openPass = function() end
Locker.profile = function(): any
	return nil
end
-- action du casier : rend la réponse du serveur { ok, err?, result? } (nil si l'appel a échoué)
Locker.call = function(_action: string, ...): any?
	return nil
end
-- ouvre la première caisse de ce type ; done une fois l'animation finie
Locker.openCase = function(_kind: string, _done: (() -> ())?) end
-- achat en Robux : { product, pass? } ou { skin } (skin de boutique en achat direct)
Locker.robux = function(_item: any) end

function Locker.init()
	local remotes = ReplicatedStorage:WaitForChild("Remotes")
	local fn = remotes:WaitForChild("Locker") :: RemoteFunction
	local profileEv = remotes:WaitForChild("Profile") :: RemoteEvent
	local gui = Instance.new("ScreenGui")
	gui.Name = "Casier"
	gui.ResetOnSpawn = false
	gui.IgnoreGuiInset = true
	gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
	gui.DisplayOrder = 5
	gui.Parent = Players.LocalPlayer:WaitForChild("PlayerGui")
	Style.autoScale(gui)
	local toasts = Style.toastHost(gui)
	local prof = nil
	local pass = nil

	local function changed()
		changedEv:Fire(prof)
		if pass then
			pass.redraw()
		end
	end

	local function call(action: string, ...): any?
		local ok, resp = pcall(fn.InvokeServer, fn, action, ...)
		if not ok or type(resp) ~= "table" then
			Style.toast(toasts, Lang.t("err_?"), Style.C.danger)
			return nil
		end
		if resp.profile then
			prof = Profile.new(resp.profile.raw, { all = resp.profile.all })
		end
		if not resp.ok and resp.err then
			Style.toast(toasts, resp.err, Style.C.danger)
		end
		changed()
		return resp
	end
	Locker.call = call
	Locker.profile = function()
		return prof
	end
	Locker.openCase = function(kind: string, done: (() -> ())?)
		if not prof then
			return
		end
		for i, c in prof.p.cases do
			if c.kind == kind then
				local resp = call("open", i)
				if resp and resp.ok and resp.result then
					Reveal.play(gui, resp.result, done)
				end
				return
			end
		end
	end

	local shopFn = remotes:WaitForChild("Shop") :: RemoteFunction
	Locker.robux = function(item: any)
		local me = Players.LocalPlayer
		if item.skin then
			-- le serveur retient le skin choisi, puis donne le produit de sa rareté
			local ok, id = pcall(shopFn.InvokeServer, shopFn, item.skin)
			if ok and type(id) == "number" then
				MarketplaceService:PromptProductPurchase(me, id)
			end
		elseif item.pass then
			MarketplaceService:PromptGamePassPurchase(me, item.product)
		else
			MarketplaceService:PromptProductPurchase(me, item.product)
		end
	end

	pass = Pass.new(gui, call, function()
		return prof
	end)
	Locker.openPass = function()
		pass.open()
		call("get")
	end
	-- profil changé par le serveur (achat Robux, VIP)
	profileEv.OnClientEvent:Connect(function(snap)
		prof = Profile.new(snap.raw, { all = snap.all })
		changed()
	end)
	task.spawn(call, "get")
end

return Locker

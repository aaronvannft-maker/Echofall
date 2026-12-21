--!nonstrict
-- Profils des joueurs (XP, Éclats, caisses, objets possédés et équipés, défis, stats), sauvegardés dans
-- un DataStore et partagés entre le salon et les parties. La logique vient du web (Shared/Logic/Profile).
-- Le créateur du jeu a tout débloqué, comme sur le web.
local DataStoreService = game:GetService("DataStoreService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Profile = require(ReplicatedStorage.Shared.Logic.Profile)
local Remotes = require(script.Parent.Remotes)

local ProfileService = {}
local store = DataStoreService:GetDataStore("EchofallProfils")
local profiles: { [Player]: any } = {}
local loaded = Instance.new("BindableEvent")
local changed = Remotes.event("Profile")
local loadHooks: { (Player, any) -> () } = {}

local function key(p: Player): string
	return "u" .. p.UserId
end

local function isCreator(p: Player): boolean
	return game.CreatorType == Enum.CreatorType.User and p.UserId == game.CreatorId
end

function ProfileService.get(p: Player): any?
	return profiles[p]
end

-- attend le profil d'un joueur (chargement en cours)
function ProfileService.wait(p: Player, timeout: number?): any?
	local t0 = os.clock()
	while not profiles[p] and p.Parent and os.clock() - t0 < (timeout or 15) do
		loaded.Event:Wait()
	end
	return profiles[p]
end

local function load(p: Player)
	local raw, ok = nil, false
	for attempt = 1, 4 do
		ok, raw = pcall(store.GetAsync, store, key(p))
		if ok then
			break
		end
		warn("[ECHOFALL] profil illisible (essai " .. attempt .. ") : " .. tostring(raw))
		task.wait(attempt)
	end
	if not p.Parent then
		return
	end
	local prof = Profile.new(if ok then raw else nil, { all = isCreator(p) })
	prof.readOnly = not ok -- en cas d'échec de lecture, on n'écrase pas la sauvegarde
	profiles[p] = prof
	for _, fn in loadHooks do
		task.spawn(fn, p, prof)
	end
	loaded:Fire(p)
end

function ProfileService.save(p: Player): boolean
	local prof = profiles[p]
	if not prof or prof.readOnly then
		return false
	end
	local ok, err = pcall(store.UpdateAsync, store, key(p), function()
		return prof.p
	end)
	if not ok then
		warn("[ECHOFALL] sauvegarde du profil refusée : " .. tostring(err))
	end
	return ok
end

-- envoie le profil à jour au joueur (après un achat, par exemple)
function ProfileService.push(p: Player)
	local snap = ProfileService.snapshot(p)
	if snap then
		changed:FireClient(p, snap)
	end
end

-- appelé à chaque profil chargé (le VIP vérifie son pass, par exemple)
function ProfileService.onLoad(fn: (Player, any) -> ())
	table.insert(loadHooks, fn)
end

-- état envoyé au client (il recalcule niveaux et déblocages avec la même logique partagée)
function ProfileService.snapshot(p: Player): any?
	local prof = profiles[p]
	return if prof then { raw = prof.p, all = prof.all } else nil
end

function ProfileService.init()
	Players.PlayerAdded:Connect(load)
	for _, p in Players:GetPlayers() do
		task.spawn(load, p)
	end
	Players.PlayerRemoving:Connect(function(p)
		ProfileService.save(p)
		profiles[p] = nil
	end)
	task.spawn(function()
		while true do
			task.wait(120)
			for p in profiles do
				task.spawn(ProfileService.save, p)
			end
		end
	end)
	game:BindToClose(function()
		for p in profiles do
			ProfileService.save(p)
		end
	end)
end

return ProfileService

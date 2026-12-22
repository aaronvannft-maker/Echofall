--!nonstrict
-- Casier du salon (serveur) : ouverture de caisses, achats en Éclats, objets équipés.
-- Toutes les règles viennent du web (Shared/Logic/Profile et Cases) ; le client ne fait qu'afficher.
-- Locker:InvokeServer(action, ...) → { ok, err?, result?, profile }
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Cases = require(ReplicatedStorage.Shared.Logic.Cases)
local BattlePass = require(ReplicatedStorage.Shared.Logic.BattlePass)
local Gear = require(ReplicatedStorage.Shared.Data.Gear)
local ProgressData = require(ReplicatedStorage.Shared.Data.ProgressData) :: any
local Remotes = require(script.Parent.Parent.Remotes)
local ProfileService = require(script.Parent.Parent.ProfileService)

local LockerService = {}
local MIN_GAP = 0.25
local last: { [Player]: number } = {}
local rnd = Random.new()

local function find(kind: string, id: number): any?
	if kind == "skin" then
		return Cases.skinById(id)
	elseif kind == "ws" then
		return Cases.wskinById(id)
	elseif kind == "knife" then
		return Cases.knifeById(id)
	end
	return nil
end

local ACTIONS = {}

function ACTIONS.get(_prof)
	return true
end

-- ouvre la caisse n° i : objet tiré, chances « 1 sur X » de sa catégorie et de l'objet précis
function ACTIONS.open(prof, i)
	if type(i) ~= "number" then
		return false, "?"
	end
	local r = prof:openCase(i, function()
		return rnd:NextNumber()
	end, Cases.legend(rnd:NextNumber()))
	if not r then
		return false, "Caisse introuvable."
	end
	local cat, one = Cases.chance(r.caseKind, r)
	r.cat, r.one = cat, one
	r.name = Cases.itemName(r)
	return true, nil, r
end

function ACTIONS.buy(prof, kind, id)
	local o = find(kind, tonumber(id) or -1)
	if not o then
		return false, "Objet introuvable."
	end
	local err = if kind == "skin" then prof:buySkin(o) elseif kind == "ws" then prof:buyWs(o) else prof:buyKnife(o)
	return err == nil, err
end

-- réclame un palier du passe de combat (track "f" gratuit / "p" payant)
function ACTIONS.claim(prof, track, tier)
	if (track ~= "f" and track ~= "p") or type(tier) ~= "number" then
		return false, "?"
	end
	local r, why = BattlePass.claim(prof.p, track, math.floor(tier))
	if not r then
		return false, why
	end
	if r.coins then
		prof.p.coins += r.coins
	elseif r.case then
		prof:addCases({ { kind = r.case } })
	elseif r.skin then
		prof:grant("skin", r.skin)
	end
	return true, nil, r
end

function ACTIONS.equip(prof, kind, id, weapon)
	id = tonumber(id)
	if not id then
		return false, "?"
	end
	if kind == "skin" then
		local o = find("skin", id)
		if id ~= -1 and not (o and (prof:ownsSkin(id) or prof:skinUnlocked(o))) then
			return false, "Skin verrouillé."
		end
		prof.p.equip.skin = id
	elseif kind == "ws" and type(weapon) == "string" then
		prof:equipWs(weapon, id)
	elseif kind == "knife" then
		prof:equipKnife(id)
	elseif kind == "glider" or kind == "gloves" then
		local d = (if kind == "glider" then Gear.GLIDERS else Gear.GLOVES)[id + 1]
		if not d or not prof:gearUnlocked(d) then
			return false, "?"
		end
		prof.p.equip[kind] = id
	else
		return false, "?"
	end
	return true
end

-- titre affiché sous le pseudo (profil du web : « Titre affiché »)
function ACTIONS.title(prof, id)
	for _, t in ProgressData.TITLES do
		if t.id == id then
			if not prof:titleUnlocked(t) then
				return false, "Titre verrouillé."
			end
			prof.p.title = id
			return true
		end
	end
	return false, "?"
end

-- applique une action du casier au profil : rend ok, erreur éventuelle, résultat
function LockerService.handle(prof, action: string, ...): (boolean, string?, any?)
	local handler = ACTIONS[action]
	if not handler then
		return false, "?"
	end
	return handler(prof, ...)
end

-- onSkin : appelé quand un joueur change de héros (pour l'habiller tout de suite) ;
-- onTitle : quand il change de titre affiché (pour le montrer à son groupe)
function LockerService.init(onSkin: ((Player) -> ())?, onTitle: ((Player) -> ())?)
	local fn = Remotes.func("Locker")
	local toast = Remotes.event("Toast")
	fn.OnServerInvoke = function(p: Player, action, ...)
		local now = os.clock()
		if now - (last[p] or 0) < MIN_GAP then
			return { ok = false, err = "Doucement !" }
		end
		last[p] = now
		local prof = ProfileService.wait(p, 10)
		if not prof or type(action) ~= "string" then
			return { ok = false, err = "Profil en cours de chargement…" }
		end
		local ok, err, result = LockerService.handle(prof, action, ...)
		if ok and action ~= "get" then
			task.spawn(ProfileService.save, p)
		end
		local kind = select(1, ...)
		if ok and action == "equip" and (kind == "skin" or kind == "knife") and onSkin then
			task.spawn(onSkin, p)
		end
		if ok and action == "title" and onTitle then
			task.spawn(onTitle, p)
		end
		-- couteau « Légende » : annoncé à tout le salon (la révélation est retardée par la cinématique)
		if ok and action == "open" and result and result.legend then
			local k = Cases.knifeById(result.id)
			local text = string.format("%s — %s (1 / %d)", p.DisplayName, Cases.knifeName(k), k.odds)
			task.delay(12, function()
				toast:FireAllClients("t_legend_drop", text)
			end)
		end
		return { ok = ok, err = err, result = result, profile = ProfileService.snapshot(p) }
	end
end

return LockerService

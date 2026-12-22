--!nonstrict
-- Combattants d'une partie (joueurs et bots) : identité, équipe, inventaire, bouclier, état des armes.
-- Les PV sont ceux du Humanoid ; le personnage porte les attributs lus par les clients :
-- Actor (numéro), Team, Sh / ShMax (bouclier), Name.
-- L'arme en main est un Tool (Cosmetic.tool) : tout le monde la voit, avec sa rareté et son skin.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Inventory = require(ReplicatedStorage.Shared.Logic.Inventory)
local Cosmetic = require(script.Parent.Cosmetic)
local Remotes = require(script.Parent.Parent.Remotes)

export type Actor = {
	id: number,
	name: string,
	team: number,
	bot: boolean,
	player: Player?,
	model: Model?,
	hum: Humanoid?,
	root: BasePart?,
	inv: Inventory.Inv,
	sh: number,
	st: string, -- "alive" | "dead"
	kills: number,
	dmg: number,
	place: number,
	lastAtk: number?,
	lastAtkT: number,
	lastWeapon: string?,
	lastHead: boolean?,
	dying: boolean?,
	drop: string?,
	cos: any?, -- cosmétiques portés (Cosmetic)
	elo: number?, -- cote classée (joueur : son profil ; bot : tirée près des joueurs)
	w: any, -- état des armes (cadence, rechargement, soin, chauffe)
	brain: any?,
}

local Actors = {}
local list: { [number]: Actor } = {}
local byPlayer: { [Player]: Actor } = {}
local nextId = 1
local died: { (Actor) -> () } = {}
local invRemote = Remotes.event("Inv")

function Actors.new(name: string, team: number, bot: boolean, player: Player?): Actor
	local a: Actor = {
		id = nextId,
		name = name,
		team = team,
		bot = bot,
		player = player,
		inv = Inventory.new(),
		sh = 0,
		st = "alive",
		kills = 0,
		dmg = 0,
		place = 0,
		lastAtkT = -99,
		w = { cd = 0, reloadUntil = 0, tok = 0, useUntil = 0, useKey = nil, heat = 0, heatT = 0, budget = 2, budgetT = 0 },
	}
	nextId += 1
	list[a.id] = a
	if player then
		byPlayer[player] = a
	end
	return a
end

function Actors.get(id: number): Actor?
	return list[id]
end

function Actors.ofPlayer(p: Player): Actor?
	return byPlayer[p]
end

function Actors.all(): { [number]: Actor }
	return list
end

function Actors.alive(): { Actor }
	local out = {}
	for _, a in list do
		if a.st == "alive" then
			table.insert(out, a)
		end
	end
	return out
end

-- appelé à chaque mort (le module des dégâts s'y abonne)
function Actors.onDied(fn: (Actor) -> ())
	table.insert(died, fn)
end

-- Mort d'un combattant (une seule fois) : PV à 0 et abonnés prévenus
function Actors.die(a: Actor)
	if a.st == "dead" or a.dying then
		return
	end
	a.dying = true
	if a.hum and a.hum.Health > 0 then
		a.hum.Health = 0
	end
	for _, fn in died do
		task.spawn(fn, a)
	end
end

function Actors.shieldMax(a: Actor): number
	return Inventory.shieldMax(a.inv)
end

function Actors.setShield(a: Actor, sh: number)
	a.sh = math.clamp(sh, 0, Actors.shieldMax(a))
	if a.model then
		a.model:SetAttribute("Sh", a.sh)
		a.model:SetAttribute("ShMax", Actors.shieldMax(a))
	end
end

function Actors.hp(a: Actor): number
	return if a.hum then a.hum.Health else 0
end

-- tête (studs) : origine des tirs
function Actors.head(a: Actor): Vector3?
	local m = a.model
	local h = m and m:FindFirstChild("Head")
	if h and h:IsA("BasePart") then
		return h.Position
	end
	return if a.root then a.root.Position + Vector3.new(0, 1.5, 0) else nil
end

-- Associe le personnage (Model avec Humanoid) au combattant
function Actors.attach(a: Actor, model: Model)
	a.model = model
	a.hum = model:FindFirstChildOfClass("Humanoid")
	a.root = model:FindFirstChild("HumanoidRootPart") :: BasePart?
	model:SetAttribute("Actor", a.id)
	model:SetAttribute("Team", a.team)
	model:SetAttribute("Name", a.name)
	Actors.setShield(a, a.sh)
	if a.hum then
		a.hum.BreakJointsOnDeath = false
		a.hum.Died:Once(function()
			if a.model == model then
				Actors.die(a)
			end
		end)
	end
	Actors.equip(a)
end

-- Met dans la main l'arme active (ou rien pour les poings)
function Actors.equip(a: Actor)
	local m, hum = a.model, a.hum
	if not m or not hum then
		return
	end
	local w = Inventory.weapon(a.inv)
	local cur = m:FindFirstChildOfClass("Tool")
	if cur and w and cur.Name == w.key and cur:GetAttribute("Rar") == w.rar then
		return
	end
	if not cur and w and w.key == "fists" and not (a.cos and a.cos.knife) then
		return -- poings nus : rien à tenir
	end
	hum:UnequipTools()
	for _, t in m:GetChildren() do
		if t:IsA("Tool") then
			t:Destroy()
		end
	end
	if a.player then
		local bp = a.player:FindFirstChildOfClass("Backpack")
		if bp then
			bp:ClearAllChildren()
		end
	end
	if w and hum.Health > 0 then
		local tool = Cosmetic.tool(a.cos, w.key, w.rar)
		if tool then
			tool.Parent = m
			hum:EquipTool(tool)
		end
	end
end

-- Envoie l'inventaire au joueur (affichage) ; à chaque changement côté serveur
function Actors.sync(a: Actor)
	local p = a.player
	if not p or not p.Parent then
		return
	end
	local inv = a.inv
	invRemote:FireClient(p, {
		slots = inv.slots,
		active = inv.active,
		ammo = inv.ammo,
		items = inv.items,
		armor = inv.armor,
		reloadLeft = math.max(0, a.w.reloadUntil - os.clock()),
		useLeft = math.max(0, a.w.useUntil - os.clock()),
		useKey = a.w.useKey,
	})
end

function Actors.forget(p: Player)
	byPlayer[p] = nil
end

Players.PlayerRemoving:Connect(function(p)
	local a = byPlayer[p]
	if a and a.st == "alive" then
		Actors.die(a)
	end
end)

return Actors

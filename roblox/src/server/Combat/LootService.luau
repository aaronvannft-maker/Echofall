--!nonstrict
-- Butin d'une partie, comme le serveur du web (src/server.js : spawnTable, spawnAround, openCrate, « take ») :
-- objets posés sur les emplacements de la carte et autour des coffres, ramassage vérifié (distance, utilité),
-- objets lâchés (mort, échange d'arme, surplus). Chaque objet est un modèle étiqueté « Loot » (attributs Id, K, Key,
-- Rar, N, X/Y/Z) rangé dans le modèle de son secteur : il tombe avec lui. Coffres : étiquette « Crate ».
local CollectionService = game:GetService("CollectionService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Loot = require(ReplicatedStorage.Shared.Logic.Loot)
local Inventory = require(ReplicatedStorage.Shared.Logic.Inventory)
local Scale = require(ReplicatedStorage.Shared.World.Scale)
local LootVisual = require(script.Parent.LootVisual)
local Models = require(script.Parent.Parent.World.Models)

local S = Scale.S
local TAKE_RANGE = 5.5 -- m
local LootService = {}

type Entry = { id: number, item: Loot.Item, x: number, y: number, z: number, hex: number, model: Model }
type CrateEntry = { id: number, c: any, hex: number, model: Model, opened: boolean, relic: boolean }

local ctx = nil -- { world, builder, rnd, loose (dossier des objets hors secteur) }
local loot: { [number]: Entry } = {}
local crates: { [number]: CrateEntry } = {}
local nextId = 1

local function rnd(): number
	return ctx.rnd:NextNumber()
end

-- dossier où ranger un objet du secteur hex (le modèle du secteur s'il tient encore debout)
local function parentFor(hex: number): Instance
	local m = ctx.builder.hexModels[hex]
	if m and m.Parent and not m:GetAttribute("falling") then
		return m
	end
	return ctx.loose
end

function LootService.init(world, builder, seed: number)
	ctx = { world = world, builder = builder, rnd = Random.new(seed) }
	local f = Instance.new("Folder")
	f.Name = "LooseLoot"
	f.Parent = workspace
	ctx.loose = f
end

-- Pose un objet en (x, y, z) mètres ; rend son numéro
function LootService.add(item: Loot.Item, x: number, y: number, z: number): number
	local id = nextId
	nextId += 1
	local h = ctx.world:hexAt(x, z)
	local hex = if h then h.i else -1
	local m = LootVisual.item(item, Vector3.new(x * S, y * S, z * S))
	m:SetAttribute("Id", id)
	m:SetAttribute("K", item.k)
	m:SetAttribute("Key", item.key)
	m:SetAttribute("Rar", item.rar)
	m:SetAttribute("N", item.n)
	m.Parent = parentFor(hex)
	CollectionService:AddTag(m, "Loot")
	loot[id] = { id = id, item = item, x = x, y = y, z = z, hex = hex, model = m }
	return id
end

function LootService.remove(id: number)
	local e = loot[id]
	if e then
		loot[id] = nil
		e.model:Destroy()
	end
end

-- Lots posés autour d'un point (m) : en cercle, posés sur le sol s'il est proche
function LootService.around(items: { Loot.Item }, x: number, y: number, z: number, tight: boolean?)
	local n = #items
	for i, it in items do
		local a = ((i - 1) / math.max(1, n)) * math.pi * 2
		local d = (if n > 1 then 1.0 + ((i - 1) % 3) * 0.5 else 0) * (if tight then 0.55 else 1)
		local px, pz = x + math.cos(a) * d, z + math.sin(a) * d
		local gy = ctx.world:groundAt(px, pz)
		if gy < -1e9 or math.abs(gy - y) > 2.5 then
			gy = y
		end
		LootService.add(it, px, math.max(gy, y - 0.2) + 0.05, pz)
	end
end

-- Remplit la carte : emplacements de butin (85 % dedans, 60 % dehors) et coffres
function LootService.populate(gold: boolean)
	local world = ctx.world
	local q = if gold then 1 else 0
	local n = 0
	for _, s in world.lootSpots do
		if rnd() < (if s.inside then 0.85 else 0.6) then
			local items = Loot.spot(rnd, q)
			for i, it in items do
				local a = (i - 1) * 2.1 + rnd()
				local d = if i > 1 then 0.8 else 0
				LootService.add(it, s.x + math.cos(a) * d, s.y, s.z + math.sin(a) * d)
			end
		end
		n += 1
		if n % 60 == 0 then
			task.wait()
		end
	end
	for _, c in world.crates do
		LootService.addCrate(c, false)
	end
end

-- Coffre (ou reliquaire légendaire) de la carte
function LootService.addCrate(c, relic: boolean): number
	local id = c.id or (#crates + 1000)
	local cf = Models.frame({ x = c.x, y = c.y, z = c.z, n = c.n, ry = c.ry or 0 })
	local m = LootVisual.crate(c, cf, relic)
	m:SetAttribute("Id", id)
	m:SetAttribute("X", c.x * S)
	m:SetAttribute("Y", c.y * S)
	m:SetAttribute("Z", c.z * S)
	m:SetAttribute("Relic", relic)
	local hex = c.hex or -1
	m.Parent = parentFor(hex)
	CollectionService:AddTag(m, "Crate")
	crates[id] = { id = id, c = c, hex = hex, model = m, opened = false, relic = relic }
	return id
end

local function near(actor, x: number, y: number, z: number, r: number): boolean
	local root = actor.root
	if not root then
		return false
	end
	local p = root.Position / S
	return (Vector3.new(x, y, z) - p).Magnitude <= r
end

-- Ramassage demandé par un combattant : rend le résultat de l'inventaire (ou nil si refusé)
function LootService.take(actor, id: number): Inventory.Result?
	local e = loot[id]
	if not e or actor.st ~= "alive" or not near(actor, e.x, e.y, e.z, TAKE_RANGE) then
		return nil
	end
	if not Inventory.canTake(actor.inv, e.item) then
		return nil
	end
	LootService.remove(id)
	local res = Inventory.take(actor.inv, e.item)
	if #res.drops > 0 then
		local p = actor.root.Position / S
		LootService.around(res.drops, p.X, p.Y - 1, p.Z)
	end
	return res
end

local opened = {}

-- abonnés : coffre ouvert par un combattant
function LootService.onOpen(fn: (any) -> ())
	table.insert(opened, fn)
end

-- Ouverture d'un coffre : son contenu se répand autour
function LootService.open(actor, id: number, gold: boolean?): boolean
	local cr = crates[id]
	if not cr or cr.opened or actor.st ~= "alive" then
		return false
	end
	local c = cr.c
	local root = actor.root
	if not root then
		return false
	end
	local p = root.Position / S
	if Vector2.new(c.x - p.X, c.z - p.Z).Magnitude > 4.5 or math.abs(c.y - p.Y) > 5 then
		return false
	end
	cr.opened = true
	cr.model:SetAttribute("Opened", true)
	if cr.relic then
		actor.relics = (actor.relics or 0) + 1
	end
	for _, fn in opened do
		fn(actor)
	end
	local items = Loot.crate(rnd, if cr.relic then 2 else 1, gold)
	LootService.around(items, c.sx or c.x, c.y + 0.1, c.sz or c.z, c.tight ~= nil)
	return true
end

-- Un secteur tombe : son butin et ses coffres disparaissent avec lui
function LootService.dropHex(i: number)
	for id, e in loot do
		if e.hex == i then
			loot[id] = nil
		end
	end
	for id, cr in crates do
		if cr.hex == i then
			crates[id] = nil
		end
	end
end

-- Pour les bots : l'objet ou le coffre le plus intéressant autour de (x, z) en mètres.
-- want(item) note un objet (0 : ignoré) ; un coffre fermé vaut 7 ; la distance fait baisser la note.
function LootService.best(x: number, z: number, radius: number, want: (Loot.Item) -> number): (string?, number?, Vector3?)
	local bestKind, bestId, bestPos, bestScore = nil, nil, nil, 0
	local function consider(kind: string, id: number, px: number, py: number, pz: number, value: number)
		local d = math.sqrt((px - x) ^ 2 + (pz - z) ^ 2)
		if value <= 0 or d > radius then
			return
		end
		local score = value / (1 + d / 12)
		if score > bestScore then
			bestKind, bestId, bestPos, bestScore = kind, id, Vector3.new(px, py, pz), score
		end
	end
	for id, e in loot do
		consider("take", id, e.x, e.y, e.z, want(e.item))
	end
	for id, c in crates do
		if not c.opened then
			consider("open", id, c.c.x, c.c.y, c.c.z, if c.relic then 12 else 7)
		end
	end
	return bestKind, bestId, bestPos
end

function LootService.count(): (number, number)
	local a, b = 0, 0
	for _ in loot do
		a += 1
	end
	for _ in crates do
		b += 1
	end
	return a, b
end

return LootService

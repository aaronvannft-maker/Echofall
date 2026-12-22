--!nonstrict
-- Point d'entrée du combat : relie les demandes des joueurs (canal « Act ») aux règles du serveur.
-- Act:FireServer(action, ...) avec action = fire | reload | switch | take | open | use | cancel | throw | drop
local Actors = require(script.Parent.Actors)
local Weapons = require(script.Parent.Weapons)
local Items = require(script.Parent.Items)
local Explosives = require(script.Parent.Explosives)
local LootService = require(script.Parent.LootService)
local Guns = require(script.Parent.Guns)
local Remotes = require(script.Parent.Parent.Remotes)

local CombatService = {}
local opts = { gold = false }

-- garde-fou : au plus 40 demandes par seconde et par joueur
local budget: { [Player]: { n: number, t: number } } = {}
local function allowed(p: Player): boolean
	local b = budget[p]
	local now = os.clock()
	if not b or now - b.t > 1 then
		budget[p] = { n = 1, t = now }
		return true
	end
	b.n += 1
	return b.n <= 40
end

local handlers = {
	fire = function(a, key, origin, dir, hits, ends)
		if type(key) == "string" and typeof(origin) == "Vector3" and typeof(dir) == "Vector3" and type(hits) == "table" and type(ends) == "table" then
			if not Weapons.fire(a, key, origin, dir, hits, ends) then
				Actors.sync(a) -- refusé : le client se recale
			end
		end
	end,
	reload = function(a)
		Weapons.reload(a)
	end,
	switch = function(a, i)
		if type(i) == "number" and (i == 1 or i == 2 or i == 3) then
			Weapons.switch(a, i)
		end
	end,
	take = function(a, id)
		if type(id) == "number" then
			Items.take(a, id)
		end
	end,
	open = function(a, id)
		if type(id) == "number" then
			Items.open(a, id, opts.gold)
		end
	end,
	use = function(a, key)
		Items.use(a, key)
	end,
	cancel = function(a)
		Items.cancel(a)
	end,
	throw = function(a, key, dir)
		Items.throw(a, key, dir)
	end,
	drop = function(a, kind, arg)
		if type(kind) == "string" then
			Items.drop(a, kind, arg)
		end
	end,
}

-- world : monde généré ; builder : constructeur de la carte ; seed : graine du butin
function CombatService.init(world, builder, seed: number, gold: boolean)
	opts.gold = gold
	Guns.build()
	LootService.init(world, builder, seed)
	Explosives.init(world)
	local act = Remotes.event("Act")
	act.OnServerEvent:Connect(function(p: Player, action, ...)
		if type(action) ~= "string" or not allowed(p) then
			return
		end
		local a = Actors.ofPlayer(p)
		local fn = handlers[action]
		if a and fn and a.st == "alive" then
			fn(a, ...)
		end
	end)
	game:GetService("Players").PlayerRemoving:Connect(function(p)
		budget[p] = nil
	end)
end

return CombatService

--!nonstrict
-- Le monde vu par la physique des véhicules (Gen/vehicles, traduite du web) chez le conducteur :
-- mêmes collisions que le serveur (ColPack), mêmes plans d'eau, secteurs qui tombent selon le calendrier.
-- Seul le sol vient du moteur : ground(x, z) donne la hauteur du terrain en mètres (-math.huge s'il n'y
-- en a pas), par un rayon vers le terrain Roblox chez le joueur.
local VehWorld = {}
VehWorld.__index = VehWorld

local CELL = 8 -- comme la grille du web
local TIDE_GONE = -380

-- cols : collisions (ColPack.unpack) ; hexes : { {i, f} } (MapInfo, f = instant de chute ou -1) ;
-- ponds : plans d'eau du web { kind, x, z, r, y, big, hex } ; ground : (x, z) -> hauteur
function VehWorld.new(cols: { any }, hexes: { any }, ponds: { any }, ground: (number, number) -> number)
	local self = setmetatable({}, VehWorld)
	self.hexes = {}
	for _, h in hexes do
		self.hexes[h.i + 1] = { i = h.i, state = "stable", offsetY = 0, fallAt = if h.f and h.f >= 0 then h.f else math.huge }
	end
	self.ponds = ponds
	self.ground = ground
	self.grid = {}
	self._q = {}
	self._stamp = 0
	self.extra = {} -- collisions ajoutées en cours de partie (constructions du bac à sable), par identifiant
	for _, c in cols do
		self:_each(c, table.insert)
	end
	return self
end

-- applique fn(liste de la case, c) à chaque case de la grille couverte par la collision c
function VehWorld:_each(c, fn)
	local x0, x1, z0, z1
	if c.type == "cyl" then
		x0, x1, z0, z1 = c.x - c.r, c.x + c.r, c.z - c.r, c.z + c.r
	else
		x0, x1, z0, z1 = c.minX, c.maxX, c.minZ, c.maxZ
	end
	for ix = math.floor(x0 / CELL), math.floor(x1 / CELL) do
		for iz = math.floor(z0 / CELL), math.floor(z1 / CELL) do
			local k = (ix + 512) * 1024 + (iz + 512)
			local l = self.grid[k]
			if not l then
				l = {}
				self.grid[k] = l
			end
			fn(l, c)
		end
	end
end

-- ajoute les collisions d'une construction (comme world.addPiece du web)
function VehWorld:add(id: number, cols: { any })
	self:remove(id)
	self.extra[id] = cols
	for _, c in cols do
		self:_each(c, table.insert)
	end
end

function VehWorld:remove(id: number)
	local cols = self.extra[id]
	if not cols then
		return
	end
	self.extra[id] = nil
	for _, c in cols do
		self:_each(c, function(l, col)
			local i = table.find(l, col)
			if i then
				table.remove(l, i)
			end
		end)
	end
end

-- état des secteurs à l'instant t de la partie (même chute que updateHexes du web)
function VehWorld:update(t: number)
	for _, h in self.hexes do
		if t >= h.fallAt then
			local d = t - h.fallAt
			h.offsetY = -0.5 * 7 * d * d - 0.6 * d
			h.state = if h.offsetY < TIDE_GONE then "gone" else "fall"
		else
			h.state = "stable"
			h.offsetY = 0
		end
	end
end

function VehWorld:groundAt(x: number, z: number): number
	return self.ground(x, z)
end

function VehWorld:query(x: number, z: number, rad: number): { any }
	self._stamp += 1
	local st = self._stamp
	local out = self._q
	table.clear(out)
	for ix = math.floor((x - rad) / CELL), math.floor((x + rad) / CELL) do
		for iz = math.floor((z - rad) / CELL), math.floor((z + rad) / CELL) do
			local l = self.grid[(ix + 512) * 1024 + (iz + 512)]
			if not l then
				continue
			end
			for _, c in l do
				if c._s == st then
					continue
				end
				c._s = st
				local h = self.hexes[c.hex + 1]
				if h and h.state == "gone" then
					continue
				end
				table.insert(out, c)
			end
		end
	end
	return out
end

function VehWorld:waterDepth(x: number, z: number, y: number): number
	for _, p in self.ponds do
		if p.kind == 2 or p.kind == 3 then
			continue
		end
		local dx, dz = x - p.x, z - p.z
		if dx * dx + dz * dz > p.r * p.r then
			continue
		end
		local hx = self.hexes[p.hex + 1]
		if hx.state == "gone" then
			return 0
		end
		local wy = p.y + hx.offsetY
		return if y < wy then wy - y else 0
	end
	return 0
end

return VehWorld

--!strict
-- Collisions du monde (boîtes, cylindres, rampes du web) compactées dans un buffer pour les envoyer une
-- fois aux joueurs : la conduite se calcule chez le conducteur, comme sur le web, avec les mêmes règles.
-- Coordonnées en mètres au vingtième (±1638 m), directions de rampe au dix-millième.
local ColPack = {}

local Q = 20
local BOX, CYL, RAMP = 1, 2, 3

local function q(v: number): number
	return math.clamp(math.floor(v * Q + 0.5), -32768, 32767)
end

local function sizeOf(c: any): number
	if c.type == "box" then
		return 2 + 4 + 8
	elseif c.type == "cyl" then
		return 2 + 4 + 6
	elseif c.type == "ramp" then
		return 2 + 4 + 20
	end
	return 0
end

function ColPack.pack(cols: { any }): buffer
	local n, total = 0, 4
	for _, c in cols do
		local s = sizeOf(c)
		if s > 0 then
			n += 1
			total += s
		end
	end
	local b = buffer.create(total)
	buffer.writeu32(b, 0, n)
	local o = 4
	local function i16(v: number)
		buffer.writei16(b, o, q(v))
		o += 2
	end
	for _, c in cols do
		local t = if c.type == "box" then BOX elseif c.type == "cyl" then CYL elseif c.type == "ramp" then RAMP else 0
		if t == 0 then
			continue
		end
		buffer.writeu8(b, o, t)
		buffer.writeu8(b, o + 1, c.hex)
		o += 2
		i16(c.minY)
		i16(c.maxY)
		if t == CYL then
			i16(c.x)
			i16(c.z)
			buffer.writeu16(b, o, math.clamp(math.floor(c.r * 100 + 0.5), 0, 65535))
			o += 2
		else
			i16(c.minX)
			i16(c.maxX)
			i16(c.minZ)
			i16(c.maxZ)
			if t == RAMP then
				i16(c.x)
				i16(c.z)
				buffer.writei16(b, o, math.floor(c.fx * 10000 + 0.5))
				buffer.writei16(b, o + 2, math.floor(c.fz * 10000 + 0.5))
				buffer.writeu16(b, o + 4, math.floor(c.hw * 100 + 0.5))
				buffer.writeu16(b, o + 6, math.floor(c.hl * 100 + 0.5))
				o += 8
			end
		end
	end
	return b
end

function ColPack.unpack(b: buffer): { any }
	local out = {}
	local n = buffer.readu32(b, 0)
	local o = 4
	local function i16(): number
		local v = buffer.readi16(b, o) / Q
		o += 2
		return v
	end
	for _ = 1, n do
		local t = buffer.readu8(b, o)
		local c: any = { hex = buffer.readu8(b, o + 1) }
		o += 2
		c.minY = i16()
		c.maxY = i16()
		if t == CYL then
			c.type = "cyl"
			c.x = i16()
			c.z = i16()
			c.r = buffer.readu16(b, o) / 100
			o += 2
		else
			c.type = if t == RAMP then "ramp" else "box"
			c.minX = i16()
			c.maxX = i16()
			c.minZ = i16()
			c.maxZ = i16()
			if t == RAMP then
				c.x = i16()
				c.z = i16()
				c.fx = buffer.readi16(b, o) / 10000
				c.fz = buffer.readi16(b, o + 2) / 10000
				c.hw = buffer.readu16(b, o + 4) / 100
				c.hl = buffer.readu16(b, o + 6) / 100
				o += 8
			end
		end
		table.insert(out, c)
	end
	return out
end

return ColPack

--!strict
-- Constructions du bac à sable créatif, mêmes règles que le web (src/world.js : PIECES, pieceBox,
-- addPiece ; src/build.js : computePlace, crossed, exportCode, importCode) : murs, plateformes, rampes,
-- tremplins turbo et portes de course, posés sur une grille d'1 m au quart de tour près. Les circuits se
-- partagent par un code « EFC1-… » lisible aussi par le jeu web. Unités : mètres.

export type Piece = { id: number?, k: string, x: number, y: number, z: number, r: number, n: number?, o: number? }
export type Box = { minX: number, maxX: number, minY: number, maxY: number, minZ: number, maxZ: number }
export type Aim = { hx: number, hy: number, hz: number, hit: Piece? }
export type Place = { k: string, x: number, y: number, z: number, r: number, ok: boolean, hit: Piece? }
export type Def = { w: number, h: number, d: number, ico: string }

local Pieces = {}
-- w : largeur, h : hauteur, d : profondeur (avant rotation) ; la rampe monte vers l'avant (-Z local)
Pieces.DEF = {
	wall = { w = 4, h = 3, d = 0.4, ico = "▮" },
	floor = { w = 4, h = 0.3, d = 4, ico = "▬" },
	ramp = { w = 4, h = 3, d = 6, ico = "◢" },
	boost = { w = 3.4, h = 0.1, d = 6.5, ico = "»" },
	gate = { w = 7, h = 4.6, d = 0.6, ico = "⛩" },
} :: { [string]: Def }
Pieces.KEYS = { "wall", "floor", "ramp", "boost", "gate" } -- ordre du web (codes de partage)
Pieces.MAX = 400
Pieces.COLORS = { wall = "#a594ff", floor = "#62d4ff", ramp = "#ffcf3d", boost = "#7ae7ff", gate = "#ff7ae0" }
local QT = math.pi / 2

-- arrondi de JavaScript (Math.round : les moitiés vont vers +∞)
local function jsRound(v: number): number
	return math.floor(v + 0.5)
end

-- demi-largeur et demi-profondeur une fois tournée de r quarts de tour
function Pieces.half(k: string, r: number): (number, number)
	local P = Pieces.DEF[k]
	local odd = r % 2 == 1
	return (if odd then P.d else P.w) / 2, (if odd then P.w else P.d) / 2
end

function Pieces.box(p: Piece): Box
	local hw, hd = Pieces.half(p.k, p.r)
	return { minX = p.x - hw, maxX = p.x + hw, minZ = p.z - hd, maxZ = p.z + hd, minY = p.y, maxY = p.y + Pieces.DEF[p.k].h }
end

-- rotation d'un vecteur (x, z) de q quarts de tour (même sens que le lacet du joueur)
function Pieces.rotQ(x: number, z: number, q: number): (number, number)
	for _ = 1, q % 4 do
		x, z = z, -x
	end
	return x, z
end

-- avant de la pièce (direction de montée de la rampe, sens de passage d'une porte)
function Pieces.forward(r: number): (number, number)
	local yaw = (r % 4) * QT
	return -math.sin(yaw), -math.cos(yaw)
end

-- collisions de la pièce, au format du monde du web (box, ramp, cyl) ; le tremplin n'en a pas
function Pieces.cols(p: Piece, hex: number): { any }
	local P = Pieces.DEF[p.k]
	local b = Pieces.box(p)
	local fx, fz = Pieces.forward(p.r)
	if p.k == "wall" or p.k == "floor" then
		return { { type = "box", minX = b.minX, maxX = b.maxX, minY = b.minY, maxY = b.maxY, minZ = b.minZ, maxZ = b.maxZ, hex = hex } }
	elseif p.k == "ramp" then
		return { { type = "ramp", minX = b.minX, maxX = b.maxX, minY = b.minY, maxY = b.maxY, minZ = b.minZ, maxZ = b.maxZ, x = p.x, z = p.z, fx = fx, fz = fz, hl = P.d / 2, hw = P.w / 2, hex = hex } }
	elseif p.k == "gate" then
		local out = {}
		for _, s in { -1, 1 } do
			local off = s * (P.w / 2 - 0.3)
			table.insert(out, { type = "cyl", x = p.x - fz * off, z = p.z + fx * off, r = 0.35, minY = p.y - 0.5, maxY = p.y + P.h, hex = hex })
		end
		return out
	end
	return {}
end

-- tremplin turbo pour les voitures (même forme que les tremplins de la carte)
function Pieces.pad(p: Piece, hex: number): { x: number, z: number, y: number, ry: number, hex: number }?
	if p.k ~= "boost" then
		return nil
	end
	return { x = p.x, z = p.z, y = p.y, ry = (p.r % 4) * QT, hex = hex }
end

-- Position accrochée à la grille (1 m, quart de tour) pour la pièce k visée en aim :
-- yawQ = lacet du joueur en quarts de tour, rot = rotation choisie (R), groundAt(x, z) = sol (-∞ s'il
-- n'y en a pas), body = pieds du joueur, count = pièces déjà posées.
function Pieces.place(k: string, aim: Aim, yawQ: number, rot: number, groundAt: (number, number) -> number, body: Vector3, count: number): Place
	local P = Pieces.DEF[k]
	local r = (yawQ + rot) % 4
	local x, z = jsRound(aim.hx), jsRound(aim.hz)
	local hw, hd = Pieces.half(k, r)
	local y: number
	if aim.hit then
		local b = Pieces.box(aim.hit)
		y = if aim.hy < b.maxY - 0.25 and k ~= "floor" then b.minY else b.maxY
	else
		local gr = groundAt(aim.hx, aim.hz)
		if aim.hy > gr + 0.4 then
			y = jsRound(aim.hy * 4) / 4
		else
			y = math.huge
			for _, c in { { -hw, -hd }, { hw, -hd }, { -hw, hd }, { hw, hd }, { 0, 0 } } do
				y = math.min(y, groundAt(x + c[1], z + c[2]))
			end
		end
	end
	local inside = body.X > x - hw - 0.3 and body.X < x + hw + 0.3 and body.Z > z - hd - 0.3 and body.Z < z + hd + 0.3 and body.Y < y + P.h and body.Y + 1.8 > y
	local finite = y == y and y > -1e9 and y < 1e9
	local ok = finite and not (inside and (k == "wall" or k == "gate")) and count < Pieces.MAX
	return { k = k, x = x, y = if finite then jsRound(y * 100) / 100 else 0, z = z, r = r, ok = ok, hit = aim.hit }
end

-- la porte p a-t-elle été franchie entre les positions a et b ?
function Pieces.crossed(p: Piece, a: Vector3, b: Vector3): boolean
	local fx, fz = Pieces.forward(p.r)
	local P = Pieces.DEF.gate
	local ua = (a.X - p.x) * fx + (a.Z - p.z) * fz
	local ub = (b.X - p.x) * fx + (b.Z - p.z) * fz
	if (ua > 0) == (ub > 0) then
		return false
	end
	local t = ua / (ua - ub)
	local x, z, y = a.X + (b.X - a.X) * t, a.Z + (b.Z - a.Z) * t, a.Y + (b.Y - a.Y) * t
	local v = (x - p.x) * fz - (z - p.z) * fx
	return math.abs(v) < P.w / 2 - 0.2 and y > p.y - 2 and y < p.y + P.h + 1
end

-- chrono comme le web : « 42,3 » ou « 1:05,8 »
function Pieces.fmtMs(ms: number): string
	local s = ms / 1000
	local m = math.floor(s / 60)
	local head = if m > 0 then string.format("%d:%02d", m, math.floor(s % 60)) else tostring(math.floor(s))
	return head .. "," .. tostring(math.floor(ms % 1000 / 100))
end

-- ---------- codes de partage (8 octets par pièce, gros-boutiste, base64 « url ») ----------
local B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"

local function toBase64(bytes: { number }): string
	local out = {}
	for i = 1, #bytes, 3 do
		local a, b, c = bytes[i], bytes[i + 1], bytes[i + 2]
		local n = a * 65536 + (b or 0) * 256 + (c or 0)
		table.insert(out, string.sub(B64, n // 262144 + 1, n // 262144 + 1))
		table.insert(out, string.sub(B64, n // 4096 % 64 + 1, n // 4096 % 64 + 1))
		if b then
			table.insert(out, string.sub(B64, n // 64 % 64 + 1, n // 64 % 64 + 1))
		end
		if c then
			table.insert(out, string.sub(B64, n % 64 + 1, n % 64 + 1))
		end
	end
	return table.concat(out)
end

local function fromBase64(s: string): { number }?
	local vals = {}
	for i = 1, #s do
		local ch = string.sub(s, i, i)
		if ch == "+" then
			ch = "-"
		elseif ch == "/" then
			ch = "_"
		end
		local v = string.find(B64, ch, 1, true)
		if not v then
			return nil
		end
		table.insert(vals, v - 1)
	end
	local out = {}
	for i = 1, #vals, 4 do
		local a, b, c, d = vals[i], vals[i + 1], vals[i + 2], vals[i + 3]
		if not b then
			break
		end
		local n = a * 262144 + b * 4096 + (c or 0) * 64 + (d or 0)
		table.insert(out, n // 65536)
		if c then
			table.insert(out, n // 256 % 256)
		end
		if d then
			table.insert(out, n % 256)
		end
	end
	return out
end

local function push16(bytes: { number }, v: number)
	v = math.clamp(v, -32768, 65535) % 65536
	table.insert(bytes, v // 256)
	table.insert(bytes, v % 256)
end

local function read16(bytes: { number }, i: number, signed: boolean): number
	local v = bytes[i] * 256 + bytes[i + 1]
	return if signed and v >= 32768 then v - 65536 else v
end

-- sol le plus bas sous l'emprise de la pièce (le code garde la hauteur au-dessus de ce sol)
local function groundUnder(k: string, r: number, x: number, z: number, groundAt: (number, number) -> number): number
	local hw, hd = Pieces.half(k, r)
	local g = math.huge
	for _, c in { { -hw, -hd }, { hw, -hd }, { -hw, hd }, { hw, hd }, { 0, 0 } } do
		g = math.min(g, groundAt(x + c[1], z + c[2]))
	end
	return g
end

-- code des pièces autour de origin (pieds du joueur), orienté par son lacet q (quarts de tour)
function Pieces.encode(list: { Piece }, origin: Vector3, q: number, groundAt: (number, number) -> number): string
	if #list == 0 then
		return ""
	end
	local bytes = {}
	push16(bytes, #list)
	for _, p in list do
		local dx, dz = Pieces.rotQ(p.x - origin.X, p.z - origin.Z, (4 - q) % 4)
		local gr = groundUnder(p.k, p.r, p.x, p.z, groundAt)
		local ki = table.find(Pieces.KEYS, p.k) or 1
		table.insert(bytes, (ki - 1) * 4 + (p.r - q) % 4)
		push16(bytes, jsRound(dx * 2))
		push16(bytes, jsRound(dz * 2))
		push16(bytes, jsRound((p.y - gr) * 4))
		table.insert(bytes, if p.k == "gate" then math.min(255, math.floor(p.n or 0)) else 0)
	end
	return "EFC1-" .. toBase64(bytes)
end

-- pièces d'un code, reposées autour de origin selon le lacet q (au plus 200)
function Pieces.decode(code: string, origin: Vector3, q: number, groundAt: (number, number) -> number): { Piece }
	local body = string.match(code, "EFC1%-([%w_%-]+)")
	local bytes = if body then fromBase64(body) else nil
	if not bytes or #bytes < 2 then
		return {}
	end
	local n = math.min(read16(bytes, 1, false), (#bytes - 2) // 8, 200)
	local out = {}
	for i = 0, n - 1 do
		local o = 3 + i * 8
		local b0 = bytes[o]
		local k = Pieces.KEYS[b0 // 4 + 1]
		if not k then
			continue
		end
		local r = (b0 % 4 + q) % 4
		local dx, dz = Pieces.rotQ(read16(bytes, o + 1, true) / 2, read16(bytes, o + 3, true) / 2, q)
		local x, z = jsRound((origin.X + dx) * 2) / 2, jsRound((origin.Z + dz) * 2) / 2
		local gr = groundUnder(k, r, x, z, groundAt)
		if gr ~= gr or gr < -1e9 or gr > 1e9 then
			continue
		end
		table.insert(out, { k = k, x = x, y = jsRound((gr + read16(bytes, o + 5, true) / 4) * 100) / 100, z = z, r = r, n = bytes[o + 7] })
	end
	return out
end

return Pieces

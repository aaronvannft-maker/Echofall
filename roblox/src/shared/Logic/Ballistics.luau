--!strict
-- Trajectoire des projectiles du web (src/effects.js : proj) : lance-grenades (explose au contact) et grenades
-- (rebondissent, explosent au bout de 2,2 s). Calcul en mètres, pas de 1/30 s ; le serveur fait foi, les clients
-- rejouent la même trajectoire pour l'affichage. cast(origine, déplacement) rend la distance du premier obstacle (ou nil).
export type Vec = { x: number, y: number, z: number }
export type Shot = { kind: string, x: number, y: number, z: number, vx: number, vy: number, vz: number, t: number }
type Cast = (o: Vec, d: Vec) -> number?
type Near = (p: Vec) -> boolean

local Ballistics = {}
Ballistics.DT = 1 / 30

local function fuse(kind: string): number
	return if kind == "orage" then 6 else 2.2
end

function Ballistics.gravity(kind: string): number
	return if kind == "orage" then 6 else 16
end

function Ballistics.new(kind: string, o: Vec, v: Vec): Shot
	return { kind = kind, x = o.x, y = o.y, z = o.z, vx = v.x, vy = v.y, vz = v.z, t = 0 }
end

-- Avance d'un pas. Rend true quand le projectile explose (position finale dans p).
-- ground(x, z) : hauteur du sol, pour le sens du rebond ; near(p) : un adversaire touché de près (lance-grenades)
function Ballistics.step(p: Shot, cast: Cast, ground: (number, number) -> number, near: Near?): boolean
	local dt = Ballistics.DT
	p.t += dt
	p.vy -= Ballistics.gravity(p.kind) * dt
	local dx, dy, dz = p.vx * dt, p.vy * dt, p.vz * dt
	local hitT = cast({ x = p.x, y = p.y, z = p.z }, { x = dx, y = dy, z = dz })
	local hit = false
	if hitT then
		local d = math.sqrt(dx * dx + dy * dy + dz * dz)
		if p.kind == "orage" then
			local k = if d > 0 then hitT / d else 0
			p.x += dx * k
			p.y += dy * k
			p.z += dz * k
			hit = true
		else -- rebond
			p.vx *= -0.35
			p.vz *= -0.35
			p.vy = math.abs(p.vy) * 0.35
			if ground(p.x + dx, p.z + dz) > p.y + dy - 0.2 then
				p.vx *= -1
				p.vz *= -1
			end
		end
	else
		p.x += dx
		p.y += dy
		p.z += dz
	end
	if p.kind == "orage" and near and near({ x = p.x, y = p.y, z = p.z }) then
		hit = true
	end
	return hit or p.t > fuse(p.kind) or p.y < -120
end

return Ballistics

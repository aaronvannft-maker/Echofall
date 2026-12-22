--!strict
-- Émotes du web (src/assets.js, EMOTES) : poses procédurales sur les articulations, en angles du web
-- (le client les convertit pour les articulations R15). Les trois émotes « animation » du web (oui, non,
-- pause) sont refaites en poses : hochement, tête qui dit non, assis.
-- pose(k, t, w) rend { joints = { [nom] = { x, y, z, w } }, lift (m), ry, rz } ; w : poids de mélange.
local Emotes = {}

export type Def = { ico: string, dur: number, loop: boolean? }
export type Pose = { joints: { [string]: { number } }, lift: number, ry: number, rz: number }

Emotes.KEYS = { "wave", "dance", "cheer", "clap", "flex", "yes", "no", "sit" }
Emotes.DEFS = {
	wave = { ico = "👋", dur = 2.6 },
	dance = { ico = "🕺", dur = 5.5 },
	cheer = { ico = "🙌", dur = 3.2 },
	clap = { ico = "👏", dur = 2.8 },
	flex = { ico = "💪", dur = 2.8 },
	yes = { ico = "😄", dur = 1.6 },
	no = { ico = "🙅", dur = 1.6 },
	sit = { ico = "🪑", dur = math.huge, loop = true },
} :: { [string]: Def }
-- ordre de la pose de victoire (comme le web)
Emotes.VICTORY = { "dance", "flex", "cheer", "wave", "clap" }

function Emotes.valid(k: any): boolean
	return type(k) == "string" and Emotes.DEFS[k] ~= nil
end

-- poids de mélange : monte en 0,2 s, redescend sur la fin
function Emotes.weight(k: string, t: number): number
	local d = Emotes.DEFS[k].dur
	return math.clamp(math.min(t * 5, (d - t) * 5), 0, 1)
end

function Emotes.pose(k: string, t: number, w: number): Pose
	local j: { [string]: { number } } = {}
	local lift, ry, rz = 0, 0, 0
	local function L(name: string, ww: number, x: number, y: number, z: number)
		if ww >= 0.01 then
			j[name] = { x, y, z, math.min(1, ww) }
		end
	end
	if k == "wave" then
		L("arm-right", w, 0.1, 0, -2.6 + math.sin(t * 11) * 0.38)
		L("head", w, 0, 0, math.sin(t * 5.5) * 0.12)
	elseif k == "dance" then
		local b = t * 8.5
		L("arm-left", w, -0.3, 0, 1.3 + math.sin(b) * 0.9)
		L("arm-right", w, -0.3, 0, -1.3 + math.sin(b + math.pi) * 0.9)
		L("leg-left", w, math.max(0, math.sin(b)) * 0.6, 0, 0.1)
		L("leg-right", w, math.max(0, -math.sin(b)) * 0.6, 0, -0.1)
		L("head", w, 0, math.sin(b * 0.5) * 0.4, 0)
		lift = math.abs(math.sin(b)) * 0.09 * w
		ry = math.sin(t * 4.2) * 0.45 * w
		rz = math.sin(b) * 0.06 * w
	elseif k == "cheer" then
		local b = t * 7
		L("arm-left", w, 0, 0, 2.75 + math.sin(b) * 0.15)
		L("arm-right", w, 0, 0, -2.75 - math.sin(b) * 0.15)
		L("head", w, -0.35, 0, 0)
		local jj = math.abs(math.sin(b * 0.5))
		lift = jj * 0.35 * w
		L("leg-left", w * jj, 0.5, 0, 0.1)
		L("leg-right", w * jj, 0.5, 0, -0.1)
	elseif k == "clap" then
		local c = math.abs(math.sin(t * 9))
		L("arm-left", w, -1.35, 0, 0.15 + c * 0.45)
		L("arm-right", w, -1.35, 0, -0.15 - c * 0.45)
		L("head", w, 0.15 * math.sin(t * 4.5), 0, 0)
	elseif k == "flex" then
		local kk = 0.5 + 0.5 * math.sin(t * 5)
		L("arm-left", w, -0.9 - kk * 0.4, 0, 1.5)
		L("arm-right", w, -0.9 - kk * 0.4, 0, -1.5)
		L("head", w, -0.2, 0, 0)
		ry = math.sin(t * 2.5) * 0.3 * w
	elseif k == "yes" then
		L("head", w, 0.35 * math.sin(t * 10), 0, 0)
		L("arm-right", w, -0.6, 0, -0.5)
	elseif k == "no" then
		L("head", w, 0, 0.55 * math.sin(t * 11), 0)
		L("arm-left", w, -0.4, 0, 0.35)
		L("arm-right", w, -0.4, 0, -0.35)
	elseif k == "sit" then
		L("leg-left", w, -1.5, 0, 0.12)
		L("leg-right", w, -1.5, 0, -0.12)
		L("arm-left", w, 0.55, 0, 0.25)
		L("arm-right", w, 0.55, 0, -0.25)
		L("head", w, -0.1 + math.sin(t * 0.8) * 0.05, 0, 0)
		lift = -0.62 * w
	end
	return { joints = j, lift = lift, ry = ry, rz = rz }
end

return Emotes

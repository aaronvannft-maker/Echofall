--!nonstrict
-- Constructions du bac à sable chez le joueur, comme le web (src/build.js) : pièces posées par tout le monde
-- (lues dans workspace.Pieces et données aux véhicules), outil de construction (aperçu translucide accroché
-- à la grille, [Tir] poser, [Recharger] tourner, [Viser] supprimer) et course : la première porte est le
-- départ, on passe les autres dans l'ordre puis on revient au départ pour un tour chronométré.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Pieces = require(ReplicatedStorage.Shared.Logic.Pieces)
local Piece = require(ReplicatedStorage.Shared.Visual.Piece)
local Lang = require(ReplicatedStorage.Shared.Lang)
local Controls = require(script.Parent.Controls)
local Vehicles = require(script.Parent.Vehicles)
local Net = require(script.Parent.Net)
local Sfx = require(script.Parent.Parent.Sfx)

local Builder = {}
local S = 3
local ROOT_UP = 1 -- mètres entre les pieds et le centre du HumanoidRootPart
local REACH = 14 -- portée de visée (m) ; 7 m devant soi si rien n'est touché
local QT = math.pi / 2
local player = Players.LocalPlayer
local pieces: { [number]: any } = {}
local tool: string? = nil
local rot = 0
local ghost: Model? = nil
local ghostK: string? = nil
local place = nil
local canBuild: () -> boolean = function()
	return false
end
local hud = { race = function(_) end, hint = function(_) end, toast = function(_, _) end, banner = function(_, _) end }
-- course
local race = nil -- { t0, next, n }
local prev: Vector3? = nil
local best: number? = nil
local last: number? = nil

local terrainOnly = RaycastParams.new()
terrainOnly.FilterType = Enum.RaycastFilterType.Include
terrainOnly.FilterDescendantsInstances = { workspace.Terrain }
terrainOnly.IgnoreWater = true

-- hauteur du terrain (m) sous un point, -math.huge au-dessus du vide
local function ground(x: number, z: number): number
	local r = workspace:Raycast(Vector3.new(x * S, 2400, z * S), Vector3.new(0, -4800, 0), terrainOnly)
	return if r then r.Position.Y / S else -math.huge
end

local function gates(): { any }
	local G = {}
	for _, p in pieces do
		if p.k == "gate" then
			table.insert(G, p)
		end
	end
	table.sort(G, function(a, b)
		return a.n < b.n
	end)
	return G
end

local function feet(): Vector3?
	local root = player.Character and player.Character:FindFirstChild("HumanoidRootPart")
	return if root then root.Position / S - Vector3.new(0, ROOT_UP, 0) else nil
end

-- point visé (mètres) et pièce touchée (pour empiler ou supprimer)
local function aim()
	local cam = workspace.CurrentCamera.CFrame
	local params = RaycastParams.new()
	params.FilterType = Enum.RaycastFilterType.Exclude
	local skip: { Instance } = { workspace.CurrentCamera } -- l'aperçu vit sous la caméra
	if player.Character then
		table.insert(skip, player.Character)
	end
	local cars = workspace:FindFirstChild("Vehicles")
	if cars then
		table.insert(skip, cars)
	end
	params.FilterDescendantsInstances = skip
	params.IgnoreWater = true
	local r = workspace:Raycast(cam.Position, cam.LookVector * REACH * S, params)
	local at = if r then r.Position / S else (cam.Position + cam.LookVector * 7 * S) / S
	local hit, bestD = nil, math.huge
	for _, p in pieces do
		local b, e = Pieces.box(p), 0.35
		if at.X < b.minX - e or at.X > b.maxX + e or at.Z < b.minZ - e or at.Z > b.maxZ + e or at.Y < b.minY - e or at.Y > b.maxY + e then
			continue
		end
		local d = math.sqrt((at.X - p.x) ^ 2 + (at.Z - p.z) ^ 2)
		if d < bestD then
			bestD, hit = d, p
		end
	end
	return { hx = at.X, hy = at.Y, hz = at.Z, hit = hit }
end

-- lacet de la caméra en quarts de tour (0 = vers -Z, comme le web)
local function yawQ(): number
	local look = workspace.CurrentCamera.CFrame.LookVector
	return math.floor(math.atan2(-look.X, -look.Z) / QT + 0.5) % 4
end

function Builder.setTool(k: string?)
	tool = if k and Pieces.DEF[k] then k else nil
	if ghost then
		ghost:Destroy()
		ghost, ghostK = nil, nil
	end
	hud.hint(tool)
end

function Builder.tool(): string?
	return tool
end

function Builder.count(): number
	local n = 0
	for _ in pieces do
		n += 1
	end
	return n
end

-- lacet du joueur en quarts de tour (codes de partage : le circuit suit l'orientation)
Builder.yawQ = yawQ

local function onPieces(changedGate: boolean)
	if changedGate and race then
		race = nil
		hud.toast(Lang.t("race_changed"))
	end
end

local function watch(folder: Instance)
	local function added(m: Instance)
		local p = Piece.read(m)
		if not p then
			return
		end
		pieces[p.id] = p
		p.model = m
		Vehicles.addPiece(p)
		onPieces(false)
	end
	for _, m in folder:GetChildren() do
		added(m)
	end
	folder.ChildAdded:Connect(added)
	folder.ChildRemoved:Connect(function(m)
		local id = m:GetAttribute("Piece")
		local p = id and pieces[id]
		if p then
			pieces[id] = nil
			Vehicles.removePiece(id)
			onPieces(p.k == "gate")
		end
	end)
end

-- creative : outil de construction permis ; can() : à pied, en vie, aux commandes ; ui : affichage
function Builder.init(creative: boolean, can: () -> boolean, ui)
	hud = ui
	canBuild = function()
		return creative and can()
	end
	task.spawn(function()
		watch(workspace:WaitForChild("Pieces"))
	end)
	Controls.on("fire", function(down)
		if not down or not tool or not place or not canBuild() then
			return
		end
		if place.ok then
			Net.event("Build"):FireServer("build", place.k, place.x, place.y, place.z, place.r)
			Sfx.play("pickup")
		else
			Sfx.play("dry")
		end
	end)
	Controls.on("ads", function(down)
		if down and tool and place and place.hit and canBuild() then
			Net.event("Build"):FireServer("unbuild", place.hit.id)
			Sfx.play("ui")
		end
	end)
	Controls.on("reload", function(down)
		if down and tool and canBuild() then
			rot = (rot + 1) % 4
			Sfx.play("ui")
		end
	end)
	-- changer d'arme range l'outil
	for _, action in { "slot1", "slot2", "slot3", "swap" } do
		Controls.on(action, function(down)
			if down and tool then
				Builder.setTool(nil)
			end
		end)
	end
	Net.event("RaceFin").OnClientEvent:Connect(function(d)
		local mineFin = d.id == (player.Character and player.Character:GetAttribute("Actor"))
		local t = Lang.t(if d.rec then "race_rec" else "race_fin", d.name, Pieces.fmtMs(d.ms))
		hud.toast(t, if d.rec then Color3.fromHex("#ffcf3d") else nil)
		best = d.best
		if mineFin and d.rec then
			Sfx.play("win")
		end
	end)
end

-- position du coureur (mètres) : son véhicule s'il conduit, sinon ses pieds
local function racer(): Vector3?
	local v = Vehicles.driving()
	if v then
		return Vector3.new(v.x, v.y, v.z)
	end
	return feet()
end

local function alive(): boolean
	local hum = player.Character and player.Character:FindFirstChildOfClass("Humanoid")
	return hum ~= nil and hum.Health > 0
end

-- rideau lumineux : la porte suivante pulse, le départ brille un peu en attendant
local function curtains(G, now: number)
	for i, p in G do
		local c = p.model and p.model:FindFirstChild("Curtain")
		if c then
			local want = if race then (if i == race.next then 0.6 - 0.2 * math.sin(now * 6.7) else 0.95) elseif i == 1 then 0.82 else 0.95
			c.Transparency = want
		end
	end
end

local function updateRace()
	local now = os.clock()
	local cur = racer()
	local was = prev
	prev = cur
	local G = gates()
	curtains(G, now)
	if not cur or not was or #G == 0 or not alive() or (Vector3.new(cur.X, 0, cur.Z) - Vector3.new(was.X, 0, was.Z)).Magnitude > 15 then
		return
	end
	local n = #G
	if not race then
		if Pieces.crossed(G[1], was, cur) then
			race = { t0 = now, next = if n > 1 then 2 else 1, n = n }
			Sfx.play("boost")
			hud.banner(Lang.t("race_go"), if n > 1 then Lang.t("race_go_n", n - 1) else Lang.t("race_go_1"))
		end
		return
	end
	if now - race.t0 > 600 then
		race = nil
		return
	end
	local nx = G[race.next]
	if nx and Pieces.crossed(nx, was, cur) and (race.next ~= 1 or now - race.t0 > 1.5) then
		if race.next == 1 then -- ligne d'arrivée : le tour suivant repart aussitôt
			local ms = math.floor((now - race.t0) * 1000 + 0.5)
			Net.event("Build"):FireServer("race", ms)
			last = ms
			race = { t0 = now, next = if n > 1 then 2 else 1, n = n }
		else
			hud.toast(Lang.t("race_cp", race.next - 1, n - 1))
			race.next = if race.next + 1 > n then 1 else race.next + 1
			Sfx.play("ui")
		end
	end
end

local function updateGhost()
	if not tool or not canBuild() then
		if ghost then
			ghost.Parent = nil
		end
		place = nil
		return
	end
	local body = feet()
	if not body then
		return
	end
	place = Pieces.place(tool, aim(), yawQ(), rot, ground, body, Builder.count())
	if ghostK ~= tool then
		if ghost then
			ghost:Destroy()
		end
		ghost = Piece.make({ k = tool, x = 0, y = 0, z = 0, r = 0, n = 0 }, true)
		ghostK = tool
	end
	ghost.Parent = workspace.CurrentCamera
	ghost:PivotTo(Piece.cframe({ x = place.x, y = place.y + 0.02, z = place.z, r = place.r }))
	Piece.tint(ghost, place.ok)
end

function Builder.update(blocked: boolean)
	updateRace()
	if blocked then
		if ghost then
			ghost.Parent = nil
		end
		place = nil
	else
		updateGhost()
	end
	hud.race(if race then { t = os.clock() - race.t0, cp = if race.next == 1 then race.n - 1 else race.next - 2, n = race.n - 1, best = best, last = last } else nil)
end

return Builder

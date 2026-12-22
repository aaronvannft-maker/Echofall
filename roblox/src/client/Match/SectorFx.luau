--!nonstrict
-- Événements de secteur chez le joueur, comme updateEvents / onBomb du web : annonce (fil + bandeau quand on
-- est tout près), bombes de lave (cercle d'alerte qui se remplit, roche en arc depuis le cratère, explosion),
-- panache du volcan, panne de courant (le quartier s'assombrit, la carte est brouillée), blizzard et
-- tempête de sable (brouillard de 30 m de la couleur de la tempête, flocons ou sable qui filent).
local HttpService = game:GetService("HttpService")
local Lighting = game:GetService("Lighting")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Debris = game:GetService("Debris")
local Config = require(ReplicatedStorage.Shared.Gen.config) :: any
local Lang = require(ReplicatedStorage.Shared.Lang)
local Net = require(script.Parent.Net)
local Fx = require(script.Parent.Fx)
local Sfx = require(script.Parent.Parent.Sfx)
local Feed = require(script.Parent.Hud.Feed)
local Banner = require(script.Parent.Hud.Banner)
local Map = require(script.Parent.Hud.Map)

local SectorFx = {}
local S = 3
local E = Config.SECTOR_EVENTS
local BOMB = Config.LAVA_BOMB
local HEX_R = Config.HEX_R
local events = {}
local hexes = {} -- i -> { x, z, n }
local seen = {}
local bombs = {}
local plumes = {}
local dark, storm = 0, 0
local stormCol = Color3.new(1, 1, 1)
local base = nil
local active = false
local folder: Folder
local stormPart: Part? = nil
local stormEmit: ParticleEmitter? = nil

local function matchT(): number
	local start = ReplicatedStorage:GetAttribute("MatchStart")
	return if start then workspace:GetServerTimeNow() - start else 0
end

local function loadHexes()
	local raw = ReplicatedStorage:GetAttribute("MapInfo")
	if type(raw) ~= "string" then
		return
	end
	local info = HttpService:JSONDecode(raw)
	for _, h in info.hexes do
		hexes[h.i] = h
	end
end

local function loadEvents()
	local raw = ReplicatedStorage:GetAttribute("Events")
	events = if type(raw) == "string" then HttpService:JSONDecode(raw) else {}
	Map.setEvents(events)
end

-- secteur sous un point (en mètres) : le centre le plus proche à moins d'un rayon
local function hexAt(x: number, z: number)
	local best, bd = nil, HEX_R
	for _, h in hexes do
		local d = math.sqrt((h.x - x) ^ 2 + (h.z - z) ^ 2)
		if d < bd then
			best, bd = h, d
		end
	end
	return best
end

-- intensité d'un événement : monte puis redescend en douceur (eventK du web)
local function eventK(e, t: number, ramp: number): number
	if t <= e.t0 or t >= e.t1 then
		return 0
	end
	local k = math.min(1, (t - e.t0) / ramp, (e.t1 - t) / ramp)
	return k * k * (3 - 2 * k)
end

local function neon(size: Vector3, color: Color3, cf: CFrame, tr: number): Part
	local p = Instance.new("Part")
	p.Anchored = true
	p.CanCollide = false
	p.CanQuery = false
	p.CanTouch = false
	p.CastShadow = false
	p.Material = Enum.Material.Neon
	p.Color = color
	p.Size = size
	p.CFrame = cf
	p.Transparency = tr
	p.Parent = folder
	return p
end

local function onEvent(e)
	local D, h = E[e.k], hexes[e.hex]
	if not D or not h then
		return
	end
	Feed.toast(string.format("%s %s : %s", D.ico, Lang.t("ev_soon", Lang.t("ev_" .. e.k)), h.n or ""), Color3.fromHex("#ff9a4a"))
	Sfx.play("warn")
end

local function onBomb(b)
	local h = hexes[b.hex]
	if not h then
		return
	end
	local ox, oz = h.x, h.z
	local oy = b.y + 2
	local ring = neon(Vector3.new(0.15, BOMB.r * 2 * S, BOMB.r * 2 * S), Color3.fromRGB(255, 64, 26), CFrame.new(Vector3.new(b.x, b.y + 0.25, b.z) * S) * CFrame.Angles(0, 0, math.pi / 2), 0.6)
	ring.Shape = Enum.PartType.Cylinder
	local fill = neon(Vector3.new(0.2, 0.5, 0.5), Color3.fromRGB(255, 190, 50), ring.CFrame, 0.55)
	fill.Shape = Enum.PartType.Cylinder
	local rock = neon(Vector3.new(2.2, 2.2, 2.2) * S, Color3.fromHex("#ffa040"), CFrame.new(Vector3.new(ox, oy, oz) * S), 0)
	rock.Shape = Enum.PartType.Ball
	local fire = Instance.new("Fire")
	fire.Size = 8
	fire.Heat = 6
	fire.Parent = rock
	table.insert(bombs, { b = b, ox = ox, oy = oy, oz = oz, ring = ring, fill = fill, rock = rock, H = 26 + math.sqrt((b.x - ox) ^ 2 + (b.z - oz) ^ 2) * 0.35 })
end

local function updateBombs()
	local now = workspace:GetServerTimeNow()
	local keep = {}
	for _, o in bombs do
		local b = o.b
		local k = math.clamp(1 - (b.at - now) / b.fall, 0, 1)
		if k >= 1 then
			local at = Vector3.new(b.x, b.y + 0.5, b.z) * S
			Fx.boom("lava", at)
			Sfx.play("boom", at)
			local cam = workspace.CurrentCamera.CFrame.Position
			local d = (cam - at).Magnitude / S
			if d < 25 then
				Fx.shake = math.max(Fx.shake, (1 - d / 25) * 0.7)
			end
			o.ring:Destroy()
			o.fill:Destroy()
			o.rock:Destroy()
			continue
		end
		local pulse = 0.6 + 0.4 * math.sin(os.clock() * (8 + k * 14))
		o.ring.Transparency = 1 - (0.35 + 0.65 * k) * pulse * 0.8
		local r = BOMB.r * 2 * S * k
		o.fill.Size = Vector3.new(0.2, math.max(r, 0.5), math.max(r, 0.5))
		local px = o.ox + (b.x - o.ox) * k
		local pz = o.oz + (b.z - o.oz) * k
		local py = o.oy + (b.y - o.oy) * k + 4 * o.H * k * (1 - k)
		o.rock.CFrame = CFrame.new(Vector3.new(px, py, pz) * S) * CFrame.Angles(os.clock() * 6, 0, os.clock() * 4)
		table.insert(keep, o)
	end
	bombs = keep
end

-- panache du volcan pendant la pluie de lave
local function plume(e, on: boolean)
	local p = plumes[e.id]
	if on and not p then
		local h = hexes[e.hex]
		if not h then
			return
		end
		local cam = workspace.CurrentCamera.CFrame.Position / S
		if math.sqrt((h.x - cam.X) ^ 2 + (h.z - cam.Z) ^ 2) > 520 then
			return
		end
		local rp = RaycastParams.new()
		rp.FilterType = Enum.RaycastFilterType.Include
		rp.FilterDescendantsInstances = { workspace.Terrain }
		local hit = workspace:Raycast(Vector3.new(h.x * S, 2400, h.z * S), Vector3.new(0, -4800, 0), rp)
		local y = if hit then hit.Position.Y else 0
		p = neon(Vector3.new(1, 1, 1), Color3.new(0, 0, 0), CFrame.new(h.x * S, y + 12, h.z * S), 1)
		local smoke = Instance.new("ParticleEmitter")
		smoke.Texture = "rbxasset://textures/particles/smoke_main.dds"
		smoke.Color = ColorSequence.new(Color3.fromHex("#3a2a30"))
		smoke.Size = NumberSequence.new({ NumberSequenceKeypoint.new(0, 12), NumberSequenceKeypoint.new(1, 40) })
		smoke.Transparency = NumberSequence.new({ NumberSequenceKeypoint.new(0, 0.3), NumberSequenceKeypoint.new(1, 1) })
		smoke.Lifetime = NumberRange.new(4, 6)
		smoke.Rate = 14
		smoke.Speed = NumberRange.new(12, 20)
		smoke.SpreadAngle = Vector2.new(18, 18)
		smoke.EmissionDirection = Enum.NormalId.Top
		smoke.Parent = p
		local embers = Instance.new("ParticleEmitter")
		embers.Color = ColorSequence.new(Color3.fromHex("#ff7a2a"))
		embers.LightEmission = 1
		embers.Size = NumberSequence.new(1.2)
		embers.Lifetime = NumberRange.new(1, 2)
		embers.Rate = 10
		embers.Speed = NumberRange.new(20, 34)
		embers.SpreadAngle = Vector2.new(30, 30)
		embers.Acceleration = Vector3.new(0, -30, 0)
		embers.EmissionDirection = Enum.NormalId.Top
		embers.Parent = p
		plumes[e.id] = p
	elseif not on and p then
		p:Destroy()
		plumes[e.id] = nil
	end
end

-- lumière : panne (nuit) et tempêtes (brouillard coloré), en partant des réglages de la carte
local function applyLight()
	if not base then
		base = {
			Brightness = Lighting.Brightness,
			OutdoorAmbient = Lighting.OutdoorAmbient,
			Ambient = Lighting.Ambient,
			FogColor = Lighting.FogColor,
			FogEnd = Lighting.FogEnd,
			FogStart = Lighting.FogStart,
			Exposure = Lighting.ExposureCompensation,
		}
	end
	local D, SK = dark, storm
	if D < 0.003 and SK < 0.003 then
		if active then
			active = false
			Lighting.Brightness = base.Brightness
			Lighting.OutdoorAmbient = base.OutdoorAmbient
			Lighting.Ambient = base.Ambient
			Lighting.FogColor = base.FogColor
			Lighting.FogEnd = base.FogEnd
			Lighting.FogStart = base.FogStart
			Lighting.ExposureCompensation = base.Exposure
		end
		return
	end
	active = true
	Lighting.Brightness = base.Brightness * (1 - 0.85 * D) * (1 - 0.4 * SK)
	Lighting.ExposureCompensation = base.Exposure - 1.4 * D
	Lighting.OutdoorAmbient = base.OutdoorAmbient:Lerp(Color3.fromHex("#14102c"), D * 0.85)
	Lighting.Ambient = base.Ambient:Lerp(Color3.fromHex("#0d0a24"), D * 0.7)
	local fog = base.FogColor:Lerp(Color3.fromHex("#0d0a24"), D * 0.85):Lerp(stormCol, SK * 0.9)
	Lighting.FogColor = fog
	local s3 = 1 - (1 - SK) ^ 3
	local far = math.min(base.FogEnd, 2000)
	Lighting.FogEnd = math.min(far + (150 * S - far) * D, far + (34 * S - far) * s3)
	Lighting.FogStart = base.FogStart + (2 * S - base.FogStart) * s3
end

-- flocons ou sable qui filent autour de la caméra
local function stormParticles(k: number)
	if k < 0.02 then
		if stormEmit then
			stormEmit.Rate = 0
		end
		return
	end
	if not stormPart then
		local p = neon(Vector3.new(60, 1, 60), Color3.new(1, 1, 1), CFrame.new(), 1)
		local em = Instance.new("ParticleEmitter")
		em.Size = NumberSequence.new(0.35)
		em.Lifetime = NumberRange.new(1.2, 2)
		em.Speed = NumberRange.new(30, 50)
		em.SpreadAngle = Vector2.new(25, 25)
		em.EmissionDirection = Enum.NormalId.Bottom
		em.Acceleration = Vector3.new(40, -10, 10)
		em.Parent = p
		stormPart, stormEmit = p, em
	end
	stormEmit.Color = ColorSequence.new(stormCol)
	stormEmit.Rate = 400 * k
	stormPart.CFrame = CFrame.new(workspace.CurrentCamera.CFrame.Position + Vector3.new(-20, 30, 0))
end

-- brume (anomalie) : la vue s'arrête à 90 m, en permanence
local function brume()
	if ReplicatedStorage:GetAttribute("Anomaly") ~= "brume" then
		return
	end
	if not base then
		applyLight()
	end
	base.FogEnd = Config.ANOM.fogFar * S
	base.FogStart = 8 * S
	base.FogColor = Color3.fromHex("#d4dceb")
	active = true -- la prochaine image calme remet ces réglages
end

function SectorFx.init()
	brume()
	ReplicatedStorage:GetAttributeChangedSignal("Anomaly"):Connect(brume)
	local f = Instance.new("Folder")
	f.Name = "SectorFx"
	f.Parent = workspace
	folder = f
	loadHexes()
	ReplicatedStorage:GetAttributeChangedSignal("MapInfo"):Connect(loadHexes)
	loadEvents()
	ReplicatedStorage:GetAttributeChangedSignal("Events"):Connect(loadEvents)
	Net.event("Sector").OnClientEvent:Connect(function(kind, d)
		if type(d) ~= "table" then
			return
		end
		if kind == "evt" then
			onEvent(d)
		elseif kind == "bomb" then
			onBomb(d)
		end
	end)
end

function SectorFx.update(dt: number)
	if not folder then
		return
	end
	local t = matchT()
	local cam = workspace.CurrentCamera.CFrame.Position / S
	-- bandeau au début effectif, si on est dedans ou tout près
	for _, e in events do
		if t >= e.t0 and not seen[e.id] then
			seen[e.id] = true
			local h, D = hexes[e.hex], E[e.k]
			if h and D and math.sqrt((h.x - cam.X) ^ 2 + (h.z - cam.Z) ^ 2) < HEX_R * 2.2 then
				Banner.flash(D.ico .. " " .. string.upper(Lang.t("ev_" .. e.k)), Lang.t("ev_" .. e.k .. "_d"), 4)
			end
		end
		if e.k == "lava" then
			plume(e, t >= e.t0 - 3 and t <= e.t1)
		end
	end
	for id, p in plumes do
		local still = false
		for _, e in events do
			if e.id == id then
				still = true
			end
		end
		if not still then
			p:Destroy()
			plumes[id] = nil
		end
	end
	updateBombs()
	-- panne et tempêtes du secteur où l'on est
	local ch = hexAt(cam.X, cam.Z)
	local dk, sk = 0, 0
	if ch then
		for _, e in events do
			if e.hex ~= ch.i then
				continue
			end
			if e.k == "blackout" then
				dk = math.max(dk, eventK(e, t, 3))
			end
			local D = E[e.k]
			if D and D.storm then
				local k = eventK(e, t, 5)
				if k > sk then
					sk = k
					stormCol = Color3.fromHex(D.storm)
				end
			end
		end
	end
	if dk > 0 and math.random() < 0.02 then
		dk *= 0.4 -- les néons grésillent
	end
	dark += (dk - dark) * math.min(1, dt * (if dk > dark then 2.5 else 1.2))
	storm += (sk - storm) * math.min(1, dt * (if sk > storm then 1.6 else 1))
	applyLight()
	stormParticles(storm)
	Map.setDark(dark)
end

return SectorFx

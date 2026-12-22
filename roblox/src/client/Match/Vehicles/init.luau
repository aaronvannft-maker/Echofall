--!nonstrict
-- Véhicules chez le joueur : liste reçue du serveur, copies affichées (Render), positions des véhicules
-- conduits par les autres lissées avec 0,1 s de retard (comme le tampon du web), et conduite du sien (Drive)
-- dans le monde du conducteur (VehWorld : collisions envoyées par le serveur, sol du terrain Roblox).
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Shared = ReplicatedStorage:WaitForChild("Shared")
local V = require(Shared.Gen.vehicles)
local ColPack = require(Shared.Logic.ColPack)
local VehWorld = require(Shared.Logic.VehWorld)
local Net = require(script.Parent.Net)
local Render = require(script.Render)
local Drive = require(script.Drive)

local Vehicles = {}
local S = 3
local DELAY = 0.1
local player = Players.LocalPlayer
local list: { [number]: any } = {}
local folder: Folder? = nil
local vw = nil
local pads = {}
local mine = nil
local Pieces = require(Shared.Logic.Pieces)
local built: { [number]: any } = {} -- constructions du bac à sable (gardées jusqu'à ce que le monde soit prêt)

local params = RaycastParams.new()
params.FilterType = Enum.RaycastFilterType.Include
params.FilterDescendantsInstances = { workspace.Terrain }
params.IgnoreWater = true

-- hauteur du terrain (m) sous un point, -math.huge au-dessus du vide
local function ground(x: number, z: number): number
	local r = workspace:Raycast(Vector3.new(x * S, 2400, z * S), Vector3.new(0, -4800, 0), params)
	return if r then r.Position.Y / S else -math.huge
end

local function myActor(): number?
	return player.Character and player.Character:GetAttribute("Actor")
end

local function add(d)
	local id, k, x, y, z, yaw, driver = d[1], d[2], d[3], d[4], d[5], d[6], d[7]
	if not V.VEH[k] or list[id] then
		return
	end
	local v = V.newVehicle(id, k, x, y, z, yaw)
	v.driver = driver or 0
	v.boost = 0
	v.buf = {}
	list[id] = v
	Render.make(v, folder)
	Render.pose(v, 0, os.clock())
end

local function clear()
	for _, v in list do
		Render.destroy(v)
	end
	table.clear(list)
end

local function onDriver(id: number, driver: number, s)
	local v = list[id]
	if not v then
		return
	end
	local prev = v.driver
	v.driver = driver or 0
	if v.model then
		v.model:SetAttribute("Driver", v.driver)
	end
	Render.collide(v, v.driver == 0)
	if type(s) == "table" and v ~= mine then
		v.x, v.y, v.z, v.yaw = s[1], s[2], s[3], s[4]
		v.pitch, v.roll = 0, 0
		table.clear(v.buf)
	end
	local me = myActor()
	if me and v.driver == me and mine ~= v then
		mine = v
		Drive.begin(v)
	elseif me and prev == me and v.driver ~= me and mine == v then
		mine = nil
		Drive.finish(v, vw, false)
	end
	if v.driver == 0 then
		table.clear(v.buf)
		v.spd = 0
	end
	Render.pose(v, 0, os.clock())
end

local function onSync(b: buffer)
	if typeof(b) ~= "buffer" then
		return
	end
	local now = os.clock()
	for o = 0, buffer.len(b) - 20, 20 do
		local v = list[buffer.readu16(b, o)]
		if not v or v == mine then
			continue
		end
		table.insert(v.buf, {
			t = now,
			x = buffer.readf32(b, o + 2),
			y = buffer.readf32(b, o + 6),
			z = buffer.readf32(b, o + 10),
			yaw = (buffer.readi16(b, o + 14) + 16384) / 5000,
			pitch = buffer.readi16(b, o + 16) / 10000,
			roll = buffer.readi16(b, o + 18) / 10000,
		})
		if #v.buf > 12 then
			table.remove(v.buf, 1)
		end
	end
end

local function angLerp(a: number, b: number, k: number): number
	local d = (b - a) % (2 * math.pi)
	if d > math.pi then
		d -= 2 * math.pi
	end
	return a + d * k
end

-- état affiché d'un véhicule conduit par un autre : entre les deux relevés qui encadrent (maintenant - 0,1 s)
local function interpolate(v)
	local buf = v.buf
	if #buf == 0 then
		return
	end
	local rt = os.clock() - DELAY
	local a, b = buf[1], nil
	for i = 2, #buf do
		if buf[i].t >= rt then
			b = buf[i]
			break
		end
		a = buf[i]
	end
	if not b then
		v.x, v.y, v.z, v.yaw, v.pitch, v.roll = a.x, a.y, a.z, a.yaw, a.pitch, a.roll
		return
	end
	local k = math.clamp((rt - a.t) / math.max(b.t - a.t, 1e-3), 0, 1)
	v.x = a.x + (b.x - a.x) * k
	v.y = a.y + (b.y - a.y) * k
	v.z = a.z + (b.z - a.z) * k
	v.yaw = angLerp(a.yaw, b.yaw, k)
	v.pitch = a.pitch + (b.pitch - a.pitch) * k
	v.roll = a.roll + (b.roll - a.roll) * k
end

function Vehicles.init()
	local f = Instance.new("Folder")
	f.Name = "Vehicles"
	f.Parent = workspace
	folder = f
	Net.event("Veh").OnClientEvent:Connect(function(kind, a, b, c)
		if kind == "all" then
			clear()
			for _, d in a do
				add(d)
			end
		elseif kind == "new" then
			add(a)
		elseif kind == "drv" then
			onDriver(a, b, c)
		elseif kind == "del" then
			local v = list[a]
			if v and v ~= mine then
				Render.destroy(v)
				list[a] = nil
			end
		end
	end)
	Net.event("VehSync").OnClientEvent:Connect(onSync)
	task.spawn(function()
		local raw = ReplicatedStorage:GetAttribute("MapInfo")
		while type(raw) ~= "string" do
			ReplicatedStorage:GetAttributeChangedSignal("MapInfo"):Wait()
			raw = ReplicatedStorage:GetAttribute("MapInfo")
		end
		local info = game:GetService("HttpService"):JSONDecode(raw)
		local fn = ReplicatedStorage:WaitForChild("Remotes"):WaitForChild("VehWorld") :: RemoteFunction
		for _ = 1, 5 do
			local ok, packed, extra, snap = pcall(fn.InvokeServer, fn)
			if ok and typeof(packed) == "buffer" then
				vw = VehWorld.new(ColPack.unpack(packed), info.hexes, extra.ponds, ground)
				pads = extra.pads or {}
				for _, p in built do
					Vehicles.addPiece(p)
				end
				for _, d in snap do
					add(d)
				end
				return
			end
			task.wait(2)
		end
	end)
end

-- construction posée ou retirée (bac à sable créatif) : collisions et tremplins turbo des voitures
function Vehicles.addPiece(p)
	built[p.id] = p
	if not vw then
		return
	end
	vw:add(p.id, Pieces.cols(p, p.hex))
	local pad = Pieces.pad(p, p.hex)
	if pad then
		pad.piece = p.id
		table.insert(pads, pad)
	end
end

function Vehicles.removePiece(id: number)
	built[id] = nil
	if not vw then
		return
	end
	vw:remove(id)
	for i = #pads, 1, -1 do
		if pads[i].piece == id then
			table.remove(pads, i)
		end
	end
end

function Vehicles.driving()
	return mine
end

function Vehicles.near(): { any }
	return list
end

function Vehicles.enter(id: number)
	if not vw or mine then
		return
	end
	Net.event("VehReq"):FireServer("enter", id)
end

function Vehicles.exit()
	local v = mine
	if not v then
		return
	end
	mine = nil
	v.driver = 0
	Render.collide(v, true)
	Drive.finish(v, vw, true)
	Render.pose(v, 0, os.clock())
end

-- chaque image : conduite du sien, lissage des autres, pales et houle
function Vehicles.update(dt: number, block: boolean)
	local now = os.clock()
	if vw then
		local start = ReplicatedStorage:GetAttribute("MatchStart")
		vw:update(if start then workspace:GetServerTimeNow() - start else 0)
	end
	for _, v in list do
		if v == mine then
			Drive.step(v, vw, pads, dt, block)
		elseif v.driver ~= 0 then
			interpolate(v)
		end
		if v.k == "heli" then
			local driven = v.driver ~= 0
			v.rotor = math.clamp((v.rotor or 0) + (if driven then dt / 1.8 else -dt / 3), 0, 1)
		end
		if v.driver ~= 0 or v.k == "boat" or (v.k == "heli" and v.rotor > 0) then
			Render.pose(v, dt, now)
		end
	end
	-- mort ou à terre pendant la conduite : on descend
	if mine then
		local char = player.Character
		local hum = char and char:FindFirstChildOfClass("Humanoid")
		if not hum or hum.Health <= 0 then
			local v = mine
			mine = nil
			Drive.finish(v, vw, false)
		end
	end
end

return Vehicles

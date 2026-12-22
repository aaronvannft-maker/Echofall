--!nonstrict
-- Ramassage et coffres : repère l'objet au sol ou le coffre le plus proche (de préférence celui qu'on
-- regarde), l'annonce à l'écran, et le demande au serveur sur [E], la touche tactile ou X à la manette.
local CollectionService = game:GetService("CollectionService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Scale = require(ReplicatedStorage.Shared.World.Scale)
local Inventory = require(ReplicatedStorage.Shared.Logic.Inventory)
local Rarity = require(ReplicatedStorage.Shared.Logic.Rarity)
local Lang = require(ReplicatedStorage.Shared.Lang)
local Net = require(script.Parent.Net)
local State = require(script.Parent.State)
local Controls = require(script.Parent.Controls)
local Sfx = require(script.Parent.Parent.Sfx)
local Vehicles = require(script.Parent.Vehicles)
local VEH = require(ReplicatedStorage.Shared.Gen.vehicles).VEH

local S = Scale.S
local TAKE_RANGE = 5 * S -- un peu sous la limite du serveur (5,5 m)
local OPEN_RANGE = 4.2 * S
local Interact = {}
Interact.enabled = false

export type Target = { kind: string, id: number, text: string, color: Color3?, at: Vector3 }
local target: Target? = nil
local onChange: ((Target?) -> ())? = nil

function Interact.onChange(fn: (Target?) -> ())
	onChange = fn
end

function Interact.current(): Target?
	return target
end

local function posOf(inst: Instance): Vector3
	local x, y, z = inst:GetAttribute("X"), inst:GetAttribute("Y"), inst:GetAttribute("Z")
	if x and y and z then
		return Vector3.new(x, y, z) -- coffres : position en studs posée par le serveur
	end
	return (inst :: any):GetPivot().Position
end

-- note : préférence à ce qui est dans l'axe du regard, puis au plus proche
local function score(cam: CFrame, root: Vector3, p: Vector3, range: number): number?
	local d = (p - root).Magnitude
	if d > range then
		return nil
	end
	local dir = (p - cam.Position)
	local facing = if dir.Magnitude > 0.1 then cam.LookVector:Dot(dir.Unit) else 1
	return d / range - facing * 0.8
end

local function describe(inst: Instance): string
	local k, key, rar, n = inst:GetAttribute("K"), inst:GetAttribute("Key"), inst:GetAttribute("Rar") or 0, inst:GetAttribute("N") or 1
	local text = Lang.item(k, key, rar, n)
	if k == "w" then
		local inv = State.inv :: any
		if Inventory.fuses(inv, { k = k, key = key, rar = rar, n = n }) then
			return Lang.t("fuse", Lang.rarity(math.min(rar + 1, 3)))
		end
		if inv.slots[1] and inv.slots[2] then
			return text .. " (" .. Lang.t("swap") .. ")"
		end
	end
	return text
end

local function scan()
	local char = Players.LocalPlayer.Character
	local root = char and char:FindFirstChild("HumanoidRootPart")
	local best: Target? = nil
	local driving = Vehicles.driving()
	if driving then
		-- au volant : sortir, avec la vitesse
		local name = Lang.t("veh_" .. driving.k)
		local text = Lang.t("veh_exit", name, math.floor(math.abs(driving.spd or 0) * 3.6 + 0.5))
		if driving.k == "heli" then
			text ..= "  ·  " .. Lang.t("veh_heli_hint")
		end
		best = { kind = "exit", id = driving.id, text = text, at = Vector3.new(driving.x, driving.y, driving.z) * S }
	elseif root and Interact.enabled then
		local cam = workspace.CurrentCamera.CFrame
		local bestScore = math.huge
		for _, inst in CollectionService:GetTagged("Loot") do
			local p = posOf(inst)
			local sc = score(cam, root.Position, p, TAKE_RANGE)
			if sc and sc < bestScore then
				bestScore = sc
				local rar = inst:GetAttribute("Rar") or 0
				best = { kind = "take", id = inst:GetAttribute("Id"), text = describe(inst), at = p, color = if inst:GetAttribute("K") == "w" or inst:GetAttribute("K") == "r" then Rarity.color(rar) else nil }
			end
		end
		for _, inst in CollectionService:GetTagged("Crate") do
			if inst:GetAttribute("Opened") then
				continue
			end
			local p = posOf(inst)
			local sc = score(cam, root.Position, p, OPEN_RANGE)
			if sc and sc - 0.3 < bestScore then
				bestScore = sc - 0.3
				best = { kind = "open", id = inst:GetAttribute("Id"), text = Lang.t("open"), at = p, color = Color3.fromHex("#ffcf3d") }
			end
		end
	end
	if root and Interact.enabled and not driving then
		local cam = workspace.CurrentCamera.CFrame
		local bestScore = if best then -math.huge else math.huge
		for _, m in CollectionService:GetTagged("Vehicle") do
			local k = m:GetAttribute("K")
			if m:GetAttribute("Driver") ~= 0 or not VEH[k] or best then
				continue
			end
			local p = m:GetPivot().Position
			local sc = score(cam, root.Position, p, (VEH[k].r + 3.5) * S)
			if sc and sc < bestScore then
				bestScore = sc
				best = { kind = "veh", id = m:GetAttribute("Id"), text = Lang.t("veh_go_" .. k), at = p, color = Color3.fromHex("#7fd8ff") }
			end
		end
	end
	local changed = (best == nil) ~= (target == nil) or (best and target and (best.id ~= target.id or best.kind ~= target.kind or best.text ~= target.text))
	target = best
	if changed and onChange then
		onChange(best)
	end
end

function Interact.use(): boolean
	local t = target
	if not t or not Interact.enabled then
		return false
	end
	if t.kind == "veh" then
		Vehicles.enter(t.id)
		return true
	elseif t.kind == "exit" then
		Vehicles.exit()
		return true
	end
	Sfx.play(if t.kind == "open" then "crate" else "pickup")
	Net.act(t.kind, t.id)
	return true
end

function Interact.init()
	Controls.on("interact", function(down)
		if down then
			Interact.use()
		end
	end)
	-- manette : X ramasse s'il y a quelque chose, sinon recharge
	Controls.on("padAction", function(down)
		if down and not Interact.use() then
			Controls.press("reload", true)
			Controls.press("reload", false)
		end
	end)
	task.spawn(function()
		while true do
			scan()
			task.wait(0.1)
		end
	end)
end

return Interact

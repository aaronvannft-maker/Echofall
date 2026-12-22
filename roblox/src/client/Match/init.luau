--!nonstrict
-- Partie côté joueur : relie l'interface, la caméra, l'arme en main, le tir, le ramassage et le largage.
-- Les canaux de combat sont créés par le serveur après la construction de la carte : on les attend
-- (attribut MatchStart) avant de brancher le combat, mais l'interface s'affiche tout de suite.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local StarterGui = game:GetService("StarterGui")
local Config = require(ReplicatedStorage.Shared.Data.Config)
local Lang = require(ReplicatedStorage.Shared.Lang)
local Style = require(script.Parent.Ui.Style)
local Net = require(script.Net)
local State = require(script.State)
local Viewmodel = require(script.Viewmodel)
local Fx = require(script.Fx)
local Shooter = require(script.Shooter)
local Interact = require(script.Interact)
local DropClient = require(script.DropClient)
local Camera = require(script.Camera)
local EchoClient = require(script.EchoClient)
local Crosshair = require(script.Hud.Crosshair)
local Vitals = require(script.Hud.Vitals)
local Loadout = require(script.Hud.Loadout)
local Feed = require(script.Hud.Feed)
local Banner = require(script.Hud.Banner)
local Timer = require(script.Hud.Timer)
local Map = require(script.Hud.Map)
local Vehicles = require(script.Vehicles)
local SectorFx = require(script.SectorFx)
local Anomaly = require(script.Hud.Anomaly)
local Round = require(script.Hud.Round)
local Abilities = require(script.Hud.Abilities)
local Movement = require(script.Movement)
local Grapple = require(script.Grapple)
local Resonance = require(script.Resonance)
local Ping = require(script.Ping)
local InventoryScreen = require(script.Hud.Inventory)
local Contract = require(script.Hud.Contract)
local Emotes = require(script.Emotes)
local EmoteWheel = require(script.Hud.EmoteWheel)
local Promotion = require(script.Hud.Promotion)
local Controls = require(script.Controls)
local Touch = require(script.Hud.Touch)
local EndScreen = require(script.Hud.EndScreen)
local Sfx = require(script.Parent.Sfx)
local Sandbox = require(script.Sandbox)
local SettingsScreen = require(script.Parent.Ui.SettingsScreen)

local Match = {}
local player = Players.LocalPlayer
local ready = false
local dead = false
local acting = false -- à pied, en vie, aux commandes (mis à jour à chaque image)

local function alive(): boolean
	local char = player.Character
	local hum = char and char:FindFirstChildOfClass("Humanoid")
	return hum ~= nil and hum.Health > 0 and not char:GetAttribute("Dead")
end

local function buildHud(): ScreenGui
	local gui = Instance.new("ScreenGui")
	gui.Name = "MatchHud"
	gui.ResetOnSpawn = false
	gui.IgnoreGuiInset = true
	gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
	Style.autoScale(gui)
	Crosshair.build(gui)
	Vitals.build(gui)
	Loadout.build(gui)
	Feed.build(gui)
	Banner.build(gui)
	Timer.build(gui)
	Anomaly.build(gui)
	Round.build(gui)
	Abilities.build(gui)
	Promotion.build(gui)
	Contract.build(gui)
	Map.build(gui)
	Touch.build(gui)
	EndScreen.build(gui)
	gui.Parent = player:WaitForChild("PlayerGui")
	return gui
end

local function phaseText(): (string?, string?)
	local phase = ReplicatedStorage:GetAttribute("Phase")
	local mode = DropClient.mode()
	if phase == "building" then
		return Lang.t("building", math.floor((ReplicatedStorage:GetAttribute("BuildProgress") or 0) * 100)), nil
	elseif phase == "countdown" then
		local left = math.ceil((ReplicatedStorage:GetAttribute("MatchStart") or 0) - workspace:GetServerTimeNow())
		return Lang.t("countdown", math.max(left, 0)), nil
	elseif EchoClient.active() then
		local left, got = EchoClient.status()
		return Lang.t("echo_title", math.ceil(left)), Lang.t("echo_shards", got, Config.ECHO.shards)
	elseif mode == "ship" then
		return Lang.t("ship"), Lang.t("jump_hint")
	elseif mode == "fall" then
		return nil, Lang.t("glide_hint")
	elseif mode == "glide" then
		return nil, Lang.t("dive_hint")
	end
	return nil, nil
end

-- changement d'arme en main (ou de rareté après une fusion)
local function onInventory()
	local w = State.weapon()
	Viewmodel.set(State.activeKey(), if w then w.rar else 0)
end

local function wireCombat()
	State.init()
	Fx.init()
	EchoClient.init()
	Shooter.init()
	Interact.init()
	Shooter.onToast(function(key)
		Feed.toast(Lang.t(key), Style.C.danger)
	end)
	Interact.onChange(function(t)
		Banner.prompt(if t then t.text else nil, if t then t.color else nil)
		Touch.showInteract(t ~= nil)
	end)
	State.changed:Connect(onInventory)
	Controls.on("map", function(down)
		if down and not InventoryScreen.isOpen() and not Sandbox.menuOpen() then
			Map.toggle()
		end
	end)
	InventoryScreen.build(player.PlayerGui:WaitForChild("MatchHud") :: ScreenGui, Shooter.use, function(kind, arg)
		Net.act("drop", kind, arg)
	end, function()
		Net.event("Leave"):FireServer()
	end, function()
		SettingsScreen.toggle(true)
	end)
	-- [P] : paramètres (la touche « pause » du web), par-dessus le reste
	Controls.on("settings", function(down)
		if down then
			InventoryScreen.toggle(false)
			SettingsScreen.toggle()
		end
	end)
	Controls.on("inventory", function(down)
		if down and not Map.isOpen() and not EmoteWheel.isOpen() and not Sandbox.menuOpen() and (InventoryScreen.isOpen() or alive()) then
			InventoryScreen.toggle()
		end
	end)
	Controls.on("inspect", function(down)
		if down and acting then
			Viewmodel.inspect()
		end
	end)
	-- émotes : seulement en vie, au sol, hors véhicule et hors Écho (comme le web)
	local function canEmote(): boolean
		local hum = player.Character and player.Character:FindFirstChildOfClass("Humanoid")
		return alive() and DropClient.mode() == nil and not EchoClient.active() and not Vehicles.driving() and hum ~= nil and hum.FloorMaterial ~= Enum.Material.Air and ReplicatedStorage:GetAttribute("Phase") == "playing"
	end
	EmoteWheel.build(player.PlayerGui:WaitForChild("MatchHud") :: ScreenGui, function(k)
		Emotes.play(k, canEmote())
	end)
	Controls.on("emote", function(down)
		if down and not Map.isOpen() and not InventoryScreen.isOpen() and not Sandbox.menuOpen() and (EmoteWheel.isOpen() or canEmote()) then
			EmoteWheel.toggle()
		end
	end)
	Sandbox.init(player.PlayerGui:WaitForChild("MatchHud") :: ScreenGui, function()
		return acting
	end, function()
		return alive() and not Map.isOpen() and not InventoryScreen.isOpen() and not EmoteWheel.isOpen()
	end)
	Net.event("Hit").OnClientEvent:Connect(function(h)
		if type(h) == "table" then
			Crosshair.hit(h.kill == true, h.head == true)
		end
	end)
	Net.event("Hurt").OnClientEvent:Connect(function(h)
		if type(h) == "table" then
			Crosshair.hurt(if typeof(h.from) == "Vector3" then h.from else nil)
			Sfx.play("hurt")
		end
	end)
	Net.event("Got").OnClientEvent:Connect(function(g)
		if type(g) ~= "table" then
			return
		end
		Sfx.play(if g.fused then "fusion" else "pickup")
		if g.fused then
			Feed.toast(Lang.t("fuse", Lang.rarity(tonumber(g.fused) or 0)), Style.C.gold)
		elseif g.armor then
			Feed.toast(Lang.t("got_plate", Lang.rarity(g.armor), State.shieldMax()), Color3.fromHex("#4aa8ff"))
		end
	end)
	Net.event("Feed").OnClientEvent:Connect(function(e)
		if type(e) ~= "table" then
			return
		end
		local me = player.DisplayName
		e.mine = e.k == me and e.v ~= me
		e.me = e.v == me
		Feed.kill(e)
		if e.me and e.echo then
			Feed.toast(Lang.t("echo_start"), Color3.fromHex("#c06cff"))
		elseif e.me and not dead then
			dead = true
			InventoryScreen.toggle(false)
			Sandbox.close()
			if ReplicatedStorage:GetAttribute("Mode") == "sandbox" then
				Feed.toast(Lang.t("sb_dead"), Style.C.danger)
			elseif ReplicatedStorage:GetAttribute("Mode") == "arena" then
				EndScreen.eliminated(nil, nil, Lang.t("ar_back"))
			else
				EndScreen.eliminated((e.left or 0) + 1, ReplicatedStorage:GetAttribute("Total"))
			end
			-- on suit un coéquipier en vie, sinon celui qui nous a éliminé
			task.delay(2.5, function()
				local myTeam = player.Character and player.Character:GetAttribute("Team")
				local pick
				for _, m in workspace:GetChildren() do
					if m:IsA("Model") and m:GetAttribute("Actor") and not m:GetAttribute("Dead") and m ~= player.Character then
						if m:GetAttribute("Team") == myTeam or (not pick and m:GetAttribute("Name") == e.k) then
							pick = m
						end
					end
				end
				Camera.spectate(pick)
			end)
		end
	end)
	-- arène : à la manche suivante, nouveau corps, on reprend la main
	player.CharacterAdded:Connect(function()
		if dead then
			dead = false
			Camera.spectate(nil)
			EndScreen.hide()
		end
	end)
	Net.event("Result").OnClientEvent:Connect(function(r)
		if type(r) == "table" then
			EndScreen.result(r)
			if r.win then
				Emotes.victory()
			end
			local rk = type(r.reward) == "table" and r.reward.ranked
			if type(rk) == "table" and rk.promoted and (tonumber(rk.tier) or 0) > 0 then
				task.delay(0.7, Promotion.show, tonumber(rk.tier))
			end
		end
	end)
	ready = true
end

function Match.init()
	pcall(function()
		StarterGui:SetCoreGuiEnabled(Enum.CoreGuiType.Backpack, false)
		StarterGui:SetCoreGuiEnabled(Enum.CoreGuiType.Health, false)
		StarterGui:SetCoreGuiEnabled(Enum.CoreGuiType.PlayerList, false) -- [TAB] ouvre l'inventaire
	end)
	buildHud()
	task.spawn(function()
		while ReplicatedStorage:GetAttribute("MatchStart") == nil do
			ReplicatedStorage:GetAttributeChangedSignal("MatchStart"):Wait()
		end
		DropClient.init(player.PlayerGui:WaitForChild("MatchHud"))
		Vehicles.init()
		SectorFx.init()
		Emotes.init()
		local function canAct(): boolean
			return acting
		end
		Grapple.init(canAct, function(t)
			Feed.toast(t)
		end)
		Resonance.init(canAct, Feed.toast)
		Ping.init(function()
			return acting or Vehicles.driving() ~= nil
		end, Feed.toast)
		wireCombat()
	end)
	local view = ""
	RunService:BindToRenderStep("EchofallMatch", Enum.RenderPriority.Camera.Value + 1, function(dt)
		local mode = DropClient.mode()
		local echo = EchoClient.active()
		local driving = Vehicles.driving()
		local emoting = Emotes.active()
		local fighting = ready and alive() and mode == nil and not echo and not driving and not emoting and ReplicatedStorage:GetAttribute("Phase") ~= "ending"
		acting = fighting
		Shooter.enabled = fighting and not Sandbox.building()
		Interact.enabled = fighting or driving ~= nil
		if not fighting then
			Shooter.ads = false
		end
		-- mode de caméra
		local want = if dead then "spectate" elseif emoting then "emote" elseif driving then "drive" elseif mode == "fall" or mode == "glide" or echo then "third" elseif mode == "ship" then "ship" else "first"
		if want ~= view then
			view = want
			if want ~= "ship" and want ~= "spectate" then
				Camera.set(want)
			end
		end
		if ready then
			DropClient.update()
			Vehicles.update(dt, Map.isOpen())
			SectorFx.update(dt)
		end
		local W = Config.WEAPONS[State.activeKey()]
		local zoom = if Shooter.ads and W then W.zoom or 1.3 else 1
		Fx.shake *= math.exp(-dt * 6)
		Camera.update(dt, zoom, Shooter.recoil, Fx.shake, view == "first")
		Emotes.update()
		local hum = player.Character and player.Character:FindFirstChildOfClass("Humanoid")
		local moving = hum ~= nil and hum.MoveDirection.Magnitude > 0.1
		Viewmodel.hide(not fighting or Sandbox.building())
		Sandbox.update(not fighting)
		local reload = 0
		local left = (State.inv.reloadEnd or 0) - os.clock()
		if left > 0 and W then
			reload = 1 - left / W.reload
		end
		Viewmodel.update(dt, Shooter.ads, moving, reload)
		local spread = if not W or W.melee then 0 elseif Shooter.ads then W.ads else W.hip * (if moving then 1.3 else 1)
		Crosshair.update(spread, fighting)
		Vitals.update()
		Timer.update()
		Round.update()
		Movement.update(dt, { on = fighting and not Grapple.active(), ads = Shooter.ads, using = State.inv.useEnd > os.clock(), move = if W then W.move else 1 })
		Grapple.update(dt)
		Resonance.update()
		Ping.update()
		local charges, rech, unlimited = Grapple.status()
		Abilities.update(fighting, charges, rech, unlimited, Resonance.level())
		Anomaly.update()
		Contract.update()
		Map.update()
		Loadout.update()
		Banner.set(phaseText())
		Touch.setVisible(fighting)
		Touch.vehicle(if driving then driving.k else nil)
		if Interact.current() then
			Touch.showInteract(fighting or driving ~= nil)
		end
	end)
end

return Match

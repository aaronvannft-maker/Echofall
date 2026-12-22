-- Dans le vrai moteur : événements de secteur d'une vraie carte (archipel : lave, panne, marée) pendant
-- 4 minutes simulées — annonces, bombes de lave lancées puis explosées, liste publiée aux joueurs, marée
-- (eau ajoutée puis retirée sans erreur) ; puis la carte des joueurs affiche les événements et le brouillage.
local RS = game:GetService("ReplicatedStorage")
local SSS = game:GetService("ServerScriptService")
local HttpService = game:GetService("HttpService")
local out = {}
local ok, err = pcall(function()
	local lualib = require(RS.Shared.Gen.lualib_bundle)
	local W = require(RS.Shared.Gen.world)
	local SectorEvents = require(SSS.Server.SectorEvents)
	local MapInfo = require(SSS.Server.World.MapInfo)
	local world = lualib.__TS__New(W.World, 9001, { map = "archipel" })
	local sc = W.makeSchedule(world, 9001, 1)
	world:applySchedule(sc)
	SectorEvents.start(world, 9001, "archipel", { start = workspace:GetServerTimeNow() })
	local st = SectorEvents.state()
	out.kinds = st.kinds
	local started, bombs, maxBombs, published = {}, 0, 0, 0
	local conn = RS:GetAttributeChangedSignal("Events"):Connect(function()
		published += 1
	end)
	local lastId = st.id
	for step = 0, 2400 do
		local t = step * 0.1
		world:updateHexes(t)
		SectorEvents.tick(t)
		for _, e in st.events do
			started[e.id] = e.k
		end
		maxBombs = math.max(maxBombs, #st.bombs)
	end
	conn:Disconnect()
	local list = {}
	for id, k in started do
		table.insert(list, k)
	end
	out.events = list
	out.idsUsed = st.id - lastId
	out.maxBombsInFlight = maxBombs
	out.published = published
	out.leftActive = #st.events
	-- pluie de lave forcée : bombes lancées puis explosées
	local w2 = lualib.__TS__New(W.World, 9001, { map = "archipel" })
	w2:applySchedule(sc)
	SectorEvents.start(w2, 9002, "archipel", { start = workspace:GetServerTimeNow() })
	local s2 = SectorEvents.state()
	s2.kinds = { "lava" }
	s2.next = 0
	local launched, exploded, prev = 0, 0, 0
	for step = 0, 400 do
		local t = step * 0.1
		w2:updateHexes(t)
		local before = #s2.bombs
		local idBefore = s2.id
		SectorEvents.tick(t)
		launched += math.max(0, s2.id - idBefore - (if step == 0 then 1 else 0))
		if #s2.bombs < before + math.max(0, s2.id - idBefore) then
			exploded += 1
		end
	end
	out.lavaBombsLaunched = launched
	out.lavaExplosionTicks = exploded
	-- carte des joueurs avec des événements et la panne
	RS:SetAttribute("MapInfo", HttpService:JSONEncode(MapInfo.of(world, sc)))
	RS:SetAttribute("MatchStart", workspace:GetServerTimeNow() - 120)
	local Map = require(game:GetService("StarterPlayer").StarterPlayerScripts.Client.Match.Hud.Map)
	local gui = Instance.new("ScreenGui")
	Map.build(gui)
	task.wait(0.2)
	Map.setEvents({ { id = 1, k = "lava", hex = 3, t0 = 100, t1 = 160 }, { id = 2, k = "blackout", hex = 5, t0 = 130, t1 = 175 } })
	Map.setDark(0.8)
	Map.toggle(true)
	Map.update()
	local icons, lost = 0, 0
	for _, d in gui:GetDescendants() do
		if d:IsA("TextLabel") and d.Visible and (d.Text == "🌋" or d.Text == "🌑") then
			icons += 1
		end
		if d:IsA("TextLabel") and d.Visible and d.Text:find("SIGNAL") then
			lost += 1
		end
	end
	out.mapIcons = icons -- 2 événements × (mini + grande carte)
	out.mapLost = lost
end)
out.ok, out.err = ok, if ok then nil else tostring(err)
return HttpService:JSONEncode(out)

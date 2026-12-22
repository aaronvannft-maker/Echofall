--!strict
-- Réglages du salon (#lobby-cfg du web) : mode de jeu, carte, anomalie, puis les réglages du mode choisi
-- (battle royale, classé, arène, bac à sable). Seul l'hôte les change ; pour les autres et pendant une
-- recherche, tout est grisé. Chaque choix part au serveur (action « cfg »), qui renvoie l'état du salon.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Lang = require(ReplicatedStorage.Shared.Lang)
local Config = require(ReplicatedStorage.Shared.Data.Config) :: any
local Blocky = require(script.Parent.Parent.Parent.Ui.Blocky)
local Form = require(script.Parent.Parent.Parent.Ui.BlockyForm)
local RankCard = require(script.Parent.Parent.Parent.Ui.RankCard)
local Locker = require(script.Parent.Parent.Locker) :: any

type Ctx = any
local C = Blocky.C
local SalonCfg = {}

export type Panel = { holder: Frame, refresh: (any, boolean) -> () }

function SalonCfg.build(ctx: Ctx, parent: Instance, pos: UDim2, size: UDim2): Panel
	local compact = ctx.compact
	local pad = if compact then { 10, 12 } else { 20, 20 }
	local body, holder = Blocky.panel(parent, { size = size, pos = pos, anchor = Vector2.new(1, 0), pad = { 0, 0, 0, 0 }, name = "Reglages" })
	holder.Visible = false
	holder.ZIndex = 5
	-- contenu défilant (overflow-y: auto du web)
	local scroll = Instance.new("ScrollingFrame")
	scroll.Name = "Defilement"
	scroll.BackgroundTransparency = 1
	scroll.BorderSizePixel = 0
	scroll.Size = UDim2.fromScale(1, 1)
	scroll.CanvasSize = UDim2.new()
	scroll.AutomaticCanvasSize = Enum.AutomaticSize.Y
	scroll.ScrollBarThickness = 6
	scroll.ScrollBarImageColor3 = Color3.new(1, 1, 1)
	scroll.ScrollBarImageTransparency = 0.6
	scroll.ScrollingDirection = Enum.ScrollingDirection.Y
	scroll.Parent = body
	local inner = Instance.new("UIPadding")
	inner.PaddingTop, inner.PaddingBottom = UDim.new(0, pad[1]), UDim.new(0, pad[1])
	inner.PaddingLeft, inner.PaddingRight = UDim.new(0, pad[2]), UDim.new(0, pad[2] + 4)
	inner.Parent = scroll
	Blocky.list(scroll, 6)

	-- une seule liste : chaque élément appartient à une section (carte, anomalie, réglages d'un mode) et
	-- n'est visible que si sa section l'est (la liste resserre les éléments masqués)
	local order = 0
	local sec: string? = nil
	local tagged: { { inst: GuiObject, sec: string } } = {}
	local function add<T>(inst: T): T
		order += 1
		local g = inst :: any
		g.LayoutOrder = order
		if sec then
			table.insert(tagged, { inst = g, sec = sec :: string })
		end
		return inst
	end
	local function space(h: number)
		add(Blocky.box(scroll, UDim2.new(1, 0, 0, h), 0, "Espace"))
	end
	local function label(text: string, rich: boolean?): TextLabel
		return add(Blocky.text(scroll, { text = text, px = 13, color = C.muted, xa = Enum.TextXAlignment.Left, rich = rich, size = UDim2.new(1, 0, 0, 16) }))
	end
	local function note(text: string)
		local t = add(Blocky.text(scroll, { text = text, px = 12, color = C.muted, xa = Enum.TextXAlignment.Left, wrap = true, size = UDim2.new(1, 0, 0, 0), auto = Enum.AutomaticSize.Y }))
		t.LineHeight = 1.1
	end

	local segs: { [string]: { any } } = {} -- clé du réglage → contrôles (plusieurs sections partagent botLevel, mode)
	local function send(key: string)
		return function(v: any)
			local ok, err = ctx.call("cfg", key, v)
			if not ok then
				ctx.toast(Lang.t(err or "err_?"), true)
			end
		end
	end
	local function seg(key: string, items: { { any } }, px: number, padY: number, cols: number?, bh: number?)
		local s = Form.seg(scroll, { items = items, value = nil, px = px, padY = padY, cols = cols, bh = bh, onChange = send(key) })
		add(s.frame)
		segs[key] = segs[key] or {}
		table.insert(segs[key], s)
		return s
	end
	local function range(key: string, lo: number, hi: number, v: number)
		local r = Form.range(scroll, lo, hi, 1, v, send(key))
		add(r.frame)
		return r
	end
	local LEVELS = { { 0, Lang.t("cfg_b0") }, { 1, Lang.t("cfg_b1") }, { 2, Lang.t("cfg_b2") } }
	local TEAMS = { { 1, Lang.t("cfg_solo") }, { 2, Lang.t("cfg_duo") }, { 3, Lang.t("cfg_trio") } }

	-- mode de jeu
	local h4 = add(Blocky.text(scroll, { text = Blocky.upper(Lang.t("cfg_game")), px = 12, color = C.gold, xa = Enum.TextXAlignment.Left, rich = true, size = UDim2.new(1, 0, 0, 15) }))
	seg("game", { { "br", Lang.t("cfg_br") }, { "ranked", Lang.t("cfg_ranked") }, { "arena", Lang.t("cfg_arena") }, { "sandbox", Lang.t("cfg_sandbox") } }, 12, 8, 2)

	-- carte
	sec = "map"
	space(0)
	label(Lang.t("cfg_map"))
	local maps = { { "random", Lang.t("cfg_random") } }
	for _, k in Config.MAP_KEYS do
		table.insert(maps, { k, Config.MAPS[k].ico .. " " .. Lang.t("map_" .. k) })
	end
	seg("map", maps, 12, 7, 2)

	-- anomalie
	sec = "anom"
	space(0)
	label(Lang.t("cfg_anom") .. ' <font size="' .. Blocky.ts(10.8) .. '">' .. Lang.t("cfg_anom_sub") .. "</font>", true)
	local anoms = { { "random", Lang.t("cfg_random") }, { "none", Lang.t("cfg_none") } }
	for _, k in Config.ANOMALY_KEYS do
		local a = Config.ANOMALIES[k]
		table.insert(anoms, { k, a.ico .. " " .. (if Lang.has("an_" .. k) then Lang.t("an_" .. k) else a.name) })
	end
	seg("anom", anoms, 12, 7, 3, 44)

	-- battle royale
	sec = "br"
	space(0)
	label(Lang.t("cfg_teams"))
	seg("mode", TEAMS, 13, 8)
	space(0)
	local fillLabel = label("")
	local fill = range("fill", 1, 32, 30)
	space(2)
	label(Lang.t("cfg_botlevel"))
	seg("botLevel", LEVELS, 13, 8)
	space(0)
	label(Lang.t("cfg_speed"))
	seg("speed", { { 0.7, Lang.t("cfg_fast") }, { 1, Lang.t("cfg_normal") }, { 1.3, Lang.t("cfg_long") } }, 13, 8)

	-- classé
	sec = "ranked"
	space(0)
	local card = RankCard.new(scroll, false)
	add(card.frame)
	space(0)
	label(Lang.t("cfg_rk_size"))
	seg("mode", TEAMS, 13, 8)
	note(Lang.t("cfg_rk_help"))

	-- arène
	sec = "arena"
	space(0)
	label(Lang.t("cfg_format"))
	seg("aSize", { { 1, "1v1" }, { 2, "2v2" }, { 3, "3v3" }, { 4, "4v4" } }, 13, 8)
	space(0)
	label(Lang.t("cfg_rounds"))
	seg("rounds", { { 1, "1" }, { 3, "3" }, { 5, "5" }, { 7, "7" }, { 9, "9" } }, 13, 8)
	space(0)
	label(Lang.t("cfg_ar_bots"))
	seg("botLevel", LEVELS, 13, 8)
	note(Lang.t("cfg_ar_help"))

	-- bac à sable (le nombre et le niveau des bots seulement avec bots)
	sec = "sandbox"
	space(0)
	label(Lang.t("cfg_sb_bots"))
	seg("sbBots", { { 0, Lang.t("cfg_sb_without") }, { 1, Lang.t("cfg_sb_with") } }, 13, 8)
	sec = "sbBots"
	space(0)
	local countLabel = label("")
	local count = range("sbCount", 1, 24, 12)
	space(2)
	label(Lang.t("cfg_botlevel"))
	seg("botLevel", LEVELS, 13, 8)
	sec = "sandbox"
	space(0)
	label(Lang.t("cfg_names"))
	seg("names", { { 0, Lang.t("cfg_hidden") }, { 1, Lang.t("cfg_shown") } }, 13, 8)
	space(0)
	label(Lang.t("cfg_creative"))
	seg("creative", { { 0, Lang.t("cfg_no") }, { 1, Lang.t("cfg_yes") } }, 13, 8)
	note(Lang.t("cfg_sb_help"))
	sec = nil

	local function refresh(state: any, isHost: boolean)
		if not state or not state.cfg then
			return
		end
		local s = state.cfg
		local G = s.game or "br"
		local editable = isHost and not state.search
		h4.Text = Blocky.upper(Lang.t("cfg_game")) .. (if isHost then "" else ' <font size="' .. Blocky.ts(10) .. '" color="#cfc2f2">' .. Lang.t("cfg_ro") .. "</font>")
		for key, list in segs do
			for _, sg in list do
				sg.set((s :: any)[key])
				sg.setEnabled(editable)
			end
		end
		local shown = {
			map = G ~= "ranked",
			anom = G ~= "ranked" and G ~= "arena",
			br = G == "br",
			ranked = G == "ranked",
			arena = G == "arena",
			sandbox = G == "sandbox",
			sbBots = G == "sandbox" and s.sbBots == 1,
		}
		for _, t in tagged do
			t.inst.Visible = shown[t.sec] == true
		end
		fillLabel.Text = Lang.t("cfg_fill", math.max(s.fill, if state.members then #state.members else 1))
		fill.set(s.fill)
		countLabel.Text = Lang.t("cfg_sb_count", s.sbCount)
		count.set(s.sbCount)
		fill.frame.Active = editable
		count.frame.Active = editable
		if G == "ranked" then
			local p = Locker.profile()
			card.set(p and p.p.ranked)
		end
	end

	return { holder = holder, refresh = refresh }
end

return SalonCfg

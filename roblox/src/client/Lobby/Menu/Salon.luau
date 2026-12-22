--!strict
-- Écran du salon (#scr-lobby du web) : code du salon et invitation en haut à gauche, nombre de joueurs au
-- centre, réglages en haut à droite ; Quitter, Casier, Boutique et Défis en bas à gauche ; compte à
-- rebours, « Lancer sans attendre » et le gros bouton PRÊT en bas à droite. Mesures du web.
local GuiService = game:GetService("GuiService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local SocialService = game:GetService("SocialService")
local TweenService = game:GetService("TweenService")
local Lang = require(ReplicatedStorage.Shared.Lang)
local Config = require(ReplicatedStorage.Shared.Data.Config) :: any
local Blocky = require(script.Parent.Parent.Parent.Ui.Blocky)
local Button = require(script.Parent.Parent.Parent.Ui.BlockyButton)
local SalonCfg = require(script.Parent.SalonCfg)

type Ctx = any
local C = Blocky.C
local Salon = {}
local me = Players.LocalPlayer

local METRICS = {
	compact = {
		padY = 8, padX = 20, codeW = 202, codeH = 78, codePx = 20, codeLabel = false, netPx = 11,
		countPx = 19, countStroke = 3, subPx = 11, infoW = 340, cfgTop = 56, cfgGap = 64,
		btn = Button.M.compact, readyW = 150, ready = { px = 22, padX = 18, padY = 10, radius = 20, border = 0, slab = 7, kind = "display", shadow = 3, stroke = 3 },
		footPx = 12,
	},
	normal = {
		padY = 20, padX = 20, codeW = 300, codeH = 98, codePx = 30, codeLabel = true, netPx = 11.5,
		countPx = 28, countStroke = 4, subPx = 13, infoW = 420, cfgTop = 72, cfgGap = 98,
		btn = Button.M.normal, readyW = 210, ready = { px = 30, padX = 30, padY = 16, radius = 20, border = 0, slab = 7, kind = "display", shadow = 3, stroke = 3 },
		footPx = 12,
	},
}

local function invite(ctx: Ctx)
	local okCan, can = pcall(function()
		return SocialService:CanSendGameInviteAsync(me)
	end)
	if not (okCan and can) then
		ctx.toast(Lang.t("invite_off"), true)
		return
	end
	local s = ctx.state()
	local opts = Instance.new("ExperienceInviteOptions")
	opts.PromptMessage = Lang.t("invite_prompt")
	opts.LaunchData = if s then s.code else ""
	pcall(SocialService.PromptGameInvite, SocialService, me, opts)
end

-- carte du code (.lb-code) : code en or, Inviter, état de la connexion. Elle passe sous les boutons
-- de Roblox (menu, discussion) en haut à gauche.
local function codeCard(ctx: Ctx, parent: Instance, M: any): TextLabel
	local inset = GuiService:GetGuiInset()
	local top = math.max(M.padY, inset.Y)
	local card = Instance.new("Frame")
	card.Name = "Code"
	card.BackgroundColor3 = Color3.new(1, 1, 1)
	card.BorderSizePixel = 0
	card.Position = UDim2.fromOffset(M.padX, top)
	card.Size = UDim2.fromOffset(M.codeW, M.codeH)
	Blocky.corner(card, 18)
	Blocky.vgrad(card, { { 0, C.p1, 0.95 }, { 1, C.p3, 0.93 } })
	Blocky.border(card, 3, Color3.new(1, 1, 1), 0.34)
	Blocky.inset(card, 3, 18)
	local slab = Instance.new("Frame")
	slab.Name = "Tranche"
	slab.BorderSizePixel = 0
	slab.BackgroundColor3 = C.slab
	slab.BackgroundTransparency = 0.45
	slab.Position = UDim2.fromOffset(M.padX, top + 5)
	slab.Size = card.Size
	Blocky.corner(slab, 18)
	slab.Parent = parent
	card.Parent = parent
	local x = 15
	if M.codeLabel then
		local lbl = Blocky.text(card, { text = Lang.t("lb_code"), px = 10, wrap = true, xa = Enum.TextXAlignment.Left, pos = UDim2.fromOffset(x, 16), size = UDim2.fromOffset(60, 27), z = 2 })
		lbl.LineHeight = 1.1
		x += 70
	end
	local codeH = math.ceil(M.codePx * 1.17)
	local code = Blocky.text(card, {
		text = "—",
		px = M.codePx,
		kind = "display",
		color = C.gold,
		stroke = 3,
		shadow = 3,
		xa = Enum.TextXAlignment.Left,
		pos = UDim2.fromOffset(x, if M.codeLabel then 13 else 13),
		size = UDim2.fromOffset(M.codePx * 3.6, codeH),
		z = 2,
	})
	Button.new(card, {
		text = Lang.t("lb_invite"),
		m = Button.M.small,
		pos = UDim2.fromOffset(x + math.floor(M.codePx * 3.5) + 10, if M.codeLabel then 13 else 11),
		name = "Inviter",
		onClick = function()
			invite(ctx)
		end,
	})
	-- point vert et « En ligne » (les serveurs Roblox sont toujours en ligne)
	local net = Blocky.box(card, UDim2.new(1, -30, 0, 15), 0, "Reseau")
	net.Position = UDim2.fromOffset(15, M.codeH - 26)
	net.ZIndex = 2
	local dot = Instance.new("Frame")
	dot.Name = "Point"
	dot.BorderSizePixel = 0
	dot.BackgroundColor3 = Color3.fromHex("#46d160")
	dot.AnchorPoint = Vector2.new(0, 0.5)
	dot.Position = UDim2.new(0, 2, 0.5, 0)
	dot.Size = UDim2.fromOffset(10, 10)
	dot.ZIndex = 2
	Blocky.corner(dot, 5)
	Blocky.border(dot, 2, C.ink, 1)
	dot.Parent = net
	Blocky.text(net, { text = Lang.t("lb_online"), px = M.netPx, xa = Enum.TextXAlignment.Left, pos = UDim2.fromOffset(18, 0), size = UDim2.new(1, -18, 1, 0), z = 2 })
	return code
end

function Salon.build(ctx: Ctx, root: Frame): any
	local M = if ctx.compact then METRICS.compact else METRICS.normal
	local frame = Instance.new("Frame")
	frame.Name = "Salon"
	frame.BackgroundTransparency = 1
	frame.Size = UDim2.fromScale(1, 1)
	frame.Visible = false
	frame.Parent = root

	-- voile : encre en haut et en bas, le décor reste visible au milieu
	local veil = Instance.new("Frame")
	veil.Name = "Voile"
	veil.BorderSizePixel = 0
	veil.BackgroundColor3 = C.ink
	veil.Size = UDim2.fromScale(1, 1)
	local vg = Instance.new("UIGradient")
	vg.Rotation = 90
	vg.Transparency = NumberSequence.new({
		NumberSequenceKeypoint.new(0, 0.5),
		NumberSequenceKeypoint.new(0.2, 1),
		NumberSequenceKeypoint.new(0.72, 1),
		NumberSequenceKeypoint.new(1, 0.45),
	})
	vg.Parent = veil
	veil.Parent = frame

	-- ---------- haut ----------
	local code = codeCard(ctx, frame, M)
	local info = Blocky.box(frame, UDim2.fromOffset(M.infoW, 0), 0, "Infos")
	info.AutomaticSize = Enum.AutomaticSize.Y
	info.AnchorPoint = Vector2.new(0.5, 0)
	-- centré entre la carte du code et le bouton des réglages (≈ 138 px), comme le flex du web
	info.Position = UDim2.new(0.5, (M.codeW - 138) / 2, 0, M.padY + 4)
	Blocky.list(info, 3, false, Enum.HorizontalAlignment.Center)
	local count = Blocky.text(info, { text = "", px = M.countPx, kind = "display", stroke = M.countStroke, shadow = 4, size = UDim2.new(1, 0, 0, math.ceil(M.countPx * 1.15)), order = 1 })
	local sub = Blocky.text(info, { text = "", px = M.subPx, shadow = 2, wrap = true, size = UDim2.new(1, 0, 0, 0), auto = Enum.AutomaticSize.Y, order = 2 })

	local cfgPanel = SalonCfg.build(ctx, frame, UDim2.new(1, -M.padX, 0, M.cfgTop), UDim2.new(0, 380, 1, -(M.cfgTop + M.cfgGap)))
	local cfgBtn = Button.new(frame, {
		text = "⚙",
		m = Button.M.small,
		anchor = Vector2.new(1, 0),
		pos = UDim2.new(1, -M.padX, 0, M.padY - 4),
		name = "Reglages",
		onClick = function()
			cfgPanel.holder.Visible = not cfgPanel.holder.Visible
		end,
	})

	-- ---------- bas à gauche ----------
	local left = Blocky.box(frame, UDim2.fromOffset(0, 0), 0, "Gauche")
	left.AutomaticSize = Enum.AutomaticSize.XY
	left.AnchorPoint = Vector2.new(0, 1)
	left.Position = UDim2.new(0, M.padX, 1, -M.padY - 5)
	Blocky.list(left, 8, true)
	local leftItems = {
		{ "lb_quit", "danger", "quit" },
		{ "lb_locker", "hl", "locker" },
		{ "lb_shop_ico", "gold", "shop" },
		{ "lb_challenges", "blue", "profile" },
	}
	for i, it in leftItems do
		Button.new(left, {
			text = Lang.t(it[1]),
			variant = it[2],
			m = M.btn,
			order = i,
			name = it[3],
			onClick = function()
				if it[3] == "quit" then
					ctx.call("leave")
					ctx.go("main")
				else
					ctx.open(it[3])
				end
			end,
		})
	end

	-- ---------- bas à droite ----------
	local right = Blocky.box(frame, UDim2.fromOffset(0, 0), 0, "Droite")
	right.AutomaticSize = Enum.AutomaticSize.XY
	right.AnchorPoint = Vector2.new(1, 1)
	right.Position = UDim2.new(1, -M.padX, 1, -M.padY - 7)
	local rl = Blocky.list(right, 6, false, Enum.HorizontalAlignment.Right)
	rl.VerticalAlignment = Enum.VerticalAlignment.Bottom
	local cd = Blocky.text(right, { text = "", px = 34, kind = "display", color = C.gold, stroke = 4, shadow = 4, xa = Enum.TextXAlignment.Right, size = UDim2.fromOffset(0, 40), auto = Enum.AutomaticSize.X, order = 1 })
	cd.Visible = false
	local cdScale = Instance.new("UIScale")
	cdScale.Parent = cd
	local err = Blocky.text(right, { text = "", px = 14, color = C.err, shadow = 1, xa = Enum.TextXAlignment.Right, size = UDim2.fromOffset(0, 17), auto = Enum.AutomaticSize.X, order = 2 })
	local row = Blocky.box(right, UDim2.fromOffset(0, 0), 3, "Boutons")
	row.AutomaticSize = Enum.AutomaticSize.XY
	local hl = Blocky.list(row, 8, true, Enum.HorizontalAlignment.Right)
	hl.VerticalAlignment = Enum.VerticalAlignment.Center
	local function report(ok: boolean, key: string?)
		err.Text = if ok then "" else Lang.t(key or "err_?")
	end
	local startBtn = Button.new(row, {
		text = Lang.t("lb_start"),
		m = Button.M.small,
		order = 1,
		name = "Lancer",
		onClick = function()
			report(ctx.call("start"))
		end,
	})
	local readyAct = "ready"
	local readyBtn = Button.new(row, {
		text = Lang.t("lb_ready"),
		variant = "ready",
		m = M.ready :: any,
		minW = M.readyW,
		order = 2,
		name = "Pret",
		onClick = function()
			local s = ctx.state()
			if readyAct == "ready" then
				local mine = false
				if s then
					for _, m in s.members do
						if m.id == me.UserId then
							mine = m.ready
						end
					end
				end
				report(ctx.call("ready", not mine))
			elseif readyAct == "search" then
				report(ctx.call("search"))
			elseif readyAct == "cancel" then
				report(ctx.call("cancel"))
			end
		end,
	})
	-- pulsation du bouton PRÊT (readyPulse du web : 1 → 1,045 en 1,6 s)
	local pulse = Instance.new("UIScale")
	pulse.Parent = readyBtn.holder
	TweenService:Create(pulse, TweenInfo.new(0.8, Enum.EasingStyle.Sine, Enum.EasingDirection.InOut, -1, true), { Scale = 1.045 }):Play()

	-- pied de page : version
	Blocky.text(frame, {
		text = "v" .. Config.VERSION,
		px = M.footPx,
		shadow = 2,
		anchor = Vector2.new(0.5, 1),
		pos = UDim2.new(0.5, 0, 1, -8),
		size = UDim2.fromOffset(300, 15),
	})

	-- ---------- compte à rebours ----------
	local cdEnd: number? = nil
	local lastShown: number? = nil
	task.spawn(function()
		while frame.Parent do
			local e = cdEnd
			if e then
				local r = math.ceil(e - workspace:GetServerTimeNow())
				if r ~= lastShown then
					lastShown = r
					cd.Text = if r > 0 then Lang.t("lb_cd", r) else Lang.t("lb_go")
					cdScale.Scale = 1.4
					TweenService:Create(cdScale, TweenInfo.new(0.5, Enum.EasingStyle.Back, Enum.EasingDirection.Out), { Scale = 1 }):Play()
				end
			end
			task.wait(0.1)
		end
	end)

	local function refresh(s: any)
		if not s or not s.cfg then
			return
		end
		local st = s.cfg
		local G = st.game or "br"
		local isHost = s.leader == me.UserId
		local n = #s.members
		local nr = 0
		local mine = false
		for _, m in s.members do
			if m.ready then
				nr += 1
			end
			if m.id == me.UserId then
				mine = m.ready == true
			end
		end
		code.Text = s.code or "—"
		count.Text = Lang.t(if n > 1 then "lb_players_n" else "lb_players", n)
		local searching = s.search ~= nil
		cdEnd = s.cd
		cd.Visible = s.cd ~= nil
		if not s.cd then
			lastShown = nil
		end
		if searching then
			local secs = math.max(0, math.floor(DateTime.now().UnixTimestampMillis / 1000 - s.search))
			sub.Text = Lang.t("lb_mm_sub", secs)
			readyAct = if isHost then "cancel" else "none"
			readyBtn.setText(Lang.t(if isHost then "lb_cancel" else "lb_searching"))
			readyBtn.setVariant("isready")
		elseif G == "ranked" then
			sub.Text = Lang.t("lb_rk_sub", Lang.t(({ "lb_solo", "lb_duo", "lb_trio" })[st.mode] or "lb_solo"), Lang.t(if isHost then "lb_rk_host" else "lb_rk_wait"))
			readyAct = if isHost then "search" else "none"
			readyBtn.setText(Lang.t(if isHost then "lb_search" else "lb_host_launches"))
			readyBtn.setVariant("ready")
		else
			sub.Text = if s.cd then Lang.t("lb_all_ready") else Lang.t(if nr > 1 then "lb_ready_sub_n" else "lb_ready_sub", nr, n)
			readyAct = "ready"
			readyBtn.setText(Lang.t(if mine then "lb_cancel" else "lb_ready"))
			readyBtn.setVariant(if mine then "isready" else "ready")
		end
		startBtn.holder.Visible = isHost and not s.cd and not searching and G ~= "ranked"
		-- bouton des réglages : mode, carte, anomalie
		local label = "⚙ " .. (if G == "arena" then Lang.t("lb_g_arena", st.aSize, st.aSize) else Lang.t("lb_g_" .. G))
		if G ~= "ranked" and Config.MAPS[st.map] then
			label ..= " · " .. Lang.t("map_" .. st.map)
		end
		if G ~= "ranked" and G ~= "arena" and Config.ANOMALIES[st.anom] then
			label ..= " · " .. Config.ANOMALIES[st.anom].ico
		end
		cfgBtn.setText(label)
		cfgPanel.refresh(s, isHost)
	end

	-- le temps de recherche avance chaque seconde
	task.spawn(function()
		while frame.Parent do
			task.wait(1)
			local s = ctx.state()
			if frame.Visible and s and s.search then
				refresh(s)
			end
		end
	end)

	return {
		frame = frame,
		refresh = refresh,
		shown = function()
			err.Text = ""
		end,
	}
end

return Salon

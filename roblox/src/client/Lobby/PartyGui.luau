--!strict
-- Panneau « Ton groupe » du salon : code à partager, inviter des amis (fenêtre d'invitation Roblox),
-- rejoindre un groupe par code, liste des membres (le chef peut expulser), quitter, et JOUER pour le chef.
-- L'état vient du serveur (PartyState) ; chaque bouton envoie une action (Party) et affiche l'erreur éventuelle.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local SocialService = game:GetService("SocialService")
local Lang = require(ReplicatedStorage.Shared.Lang)
local Style = require(script.Parent.Parent.Ui.Style)

type Member = { id: number, name: string }
type State = { code: string, leader: number, members: { Member }, max: number, search: number?, mode: string?, aSize: number?, rounds: number?, sbCount: number?, creative: boolean? }

local WIDTH = 340
local me = Players.LocalPlayer

local PartyGui = {}

function PartyGui.init()
	local remotes = ReplicatedStorage:WaitForChild("Remotes")
	local actionFn = remotes:WaitForChild("Party") :: RemoteFunction
	local stateEv = remotes:WaitForChild("PartyState") :: RemoteEvent
	local toastEv = remotes:WaitForChild("Toast") :: RemoteEvent

	local gui = Instance.new("ScreenGui")
	gui.Name = "Groupe"
	gui.ResetOnSpawn = false
	gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
	Style.autoScale(gui)
	local toasts = Style.toastHost(gui)
	local function toast(key: string, arg: string?)
		local isErr = string.sub(key, 1, 4) == "err_" or key == "invite_off" or key == "t_kicked"
		Style.toast(toasts, if arg then Lang.t(key, arg) else Lang.t(key), if isErr then Style.C.danger else nil)
	end

	-- ---------- panneau ----------
	local panel = Style.panel(gui, WIDTH)
	panel.AnchorPoint = Vector2.new(1, 0.5)
	panel.Position = UDim2.new(1, -20, 0.5, 0)

	local head = Instance.new("Frame")
	head.BackgroundTransparency = 1
	head.Size = UDim2.new(1, 0, 0, 34)
	head.LayoutOrder = 1
	head.Parent = panel
	local title = Style.text(head, Lang.t("party_title"), 28, Style.C.gold)
	title.TextXAlignment = Enum.TextXAlignment.Left
	local count = Style.text(head, "", 20, Style.C.muted)
	count.TextXAlignment = Enum.TextXAlignment.Right

	local codeLabel = Style.text(panel, Lang.t("code_label"), 14, Style.C.muted)
	codeLabel.LayoutOrder = 2
	-- le code s'affiche dans un champ en lecture seule : on peut le sélectionner et le copier
	local codeBox = Style.field(panel, UDim2.new(1, 0, 0, 56), 40)
	codeBox.LayoutOrder = 3
	codeBox.TextEditable = false
	codeBox.TextColor3 = Style.C.gold

	local row = Instance.new("Frame")
	row.BackgroundTransparency = 1
	row.Size = UDim2.new(1, 0, 0, 50)
	row.LayoutOrder = 4
	row.Parent = panel
	local inviteBtn, inviteHold = Style.button(row, Lang.t("invite"), "green", UDim2.new(0.6, -5, 1, 0), 17)
	inviteHold.Position = UDim2.fromScale(0, 0)
	local joinBtn, joinHold = Style.button(row, Lang.t("join"), "blue", UDim2.new(0.4, -5, 1, 0), 17)
	joinHold.Position = UDim2.new(0.6, 5, 0, 0)

	local joinRow = Instance.new("Frame")
	joinRow.BackgroundTransparency = 1
	joinRow.Size = UDim2.new(1, 0, 0, 48)
	joinRow.LayoutOrder = 5
	joinRow.Visible = false
	joinRow.Parent = panel
	local joinBox = Style.field(joinRow, UDim2.new(1, -86, 1, -4), 24)
	joinBox.PlaceholderText = Lang.t("join_ph")
	local okBtn, okHold = Style.button(joinRow, Lang.t("ok"), "primary", UDim2.new(0, 76, 1, 0), 20)
	okHold.Position = UDim2.new(1, -76, 0, 0)

	local list = Instance.new("Frame")
	list.BackgroundTransparency = 1
	list.Size = UDim2.new(1, 0, 0, 0)
	list.AutomaticSize = Enum.AutomaticSize.Y
	list.LayoutOrder = 6
	list.Parent = panel
	local listLayout = Instance.new("UIListLayout")
	listLayout.Padding = UDim.new(0, 6)
	listLayout.SortOrder = Enum.SortOrder.LayoutOrder
	listLayout.Parent = list

	local leaveBtn, leaveHold = Style.button(panel, Lang.t("leave"), "danger", UDim2.new(1, 0, 0, 40), 15)
	leaveHold.LayoutOrder = 7
	-- mode de jeu : Partie rapide, Classé ou Arène (choisi par le chef, vu par tout le groupe)
	local modeRow = Instance.new("Frame")
	modeRow.BackgroundTransparency = 1
	modeRow.Size = UDim2.new(1, 0, 0, 44)
	modeRow.LayoutOrder = 8
	modeRow.Parent = panel
	local modeBtns = {}
	for i, md in { "br", "ranked", "arena", "sandbox" } do
		local b, hold = Style.button(modeRow, Lang.t("mode_" .. md), "base", UDim2.new(1 / 4, -6, 1, 0), 12)
		hold.Position = UDim2.new((i - 1) / 4, (i - 1) * 2, 0, 0)
		b.TextWrapped = true
		modeBtns[md] = { b = b, hold = hold }
	end
	-- arène : taille des équipes et nombre de manches (rangées visibles seulement en arène)
	local function optionRow(order: number, values: { number }, text: (number) -> string)
		local row = Instance.new("Frame")
		row.BackgroundTransparency = 1
		row.Size = UDim2.new(1, 0, 0, 36)
		row.LayoutOrder = order
		row.Visible = false
		row.Parent = panel
		local btns = {}
		for i, v in values do
			local b, hold = Style.button(row, text(v), "base", UDim2.new(1 / #values, -4, 1, 0), 14)
			hold.Position = UDim2.new((i - 1) / #values, 2, 0, 0)
			btns[v] = b
		end
		return row, btns
	end
	local sizeRow, sizeBtns = optionRow(9, { 1, 2, 3, 4 }, function(n)
		return Lang.t("ar_size", n, n)
	end)
	local roundRow, roundBtns = optionRow(11, { 1, 3, 5, 7, 9 }, function(n)
		return tostring(n)
	end)
	local roundsLabel = Style.text(panel, "", 14, Style.C.muted)
	roundsLabel.Size = UDim2.new(1, 0, 0, 16)
	roundsLabel.LayoutOrder = 10
	roundsLabel.Visible = false
	-- bac à sable : nombre de bots, mode créatif (rangées visibles seulement en bac à sable)
	local function label(order: number, text: string): TextLabel
		local l = Style.text(panel, text, 14, Style.C.muted)
		l.Size = UDim2.new(1, 0, 0, 16)
		l.TextWrapped = true
		l.LayoutOrder = order
		l.Visible = false
		return l
	end
	local botsLabel = label(12, Lang.t("sb_bots"))
	local botsRow, botsBtns = optionRow(13, { 0, 4, 8, 12, 24 }, function(n)
		return if n == 0 then Lang.t("sb_nobots") else tostring(n)
	end)
	local creativeLabel = label(14, Lang.t("sb_creative"))
	local creativeRow, creativeBtns = optionRow(15, { 0, 1 }, function(n)
		return Lang.t(if n == 1 then "sb_yes" else "sb_no")
	end)
	local sbHint = label(16, Lang.t("sb_hint"))
	sbHint.Size = UDim2.new(1, 0, 0, 32)
	local playBtn, playHold = Style.button(panel, Lang.t("play"), "primary", UDim2.new(1, 0, 0, 64), 34)
	playHold.LayoutOrder = 17
	local waitLabel = Style.text(panel, Lang.t("wait_leader"), 18, Style.C.muted)
	waitLabel.LayoutOrder = 18

	-- ---------- actions ----------
	local state: State? = nil
	local function call(action: string, arg: any?): boolean
		local okCall, ok, err = pcall(actionFn.InvokeServer, actionFn, action, arg)
		if not okCall then
			toast("err_?")
			return false
		end
		if not ok and type(err) == "string" then
			toast(if Lang.has("err_" .. err) then "err_" .. err else "err_?")
		end
		return ok == true
	end

	local function memberRow(m: Member, i: number, s: State)
		local r = Instance.new("Frame")
		r.BackgroundColor3 = Style.C.ink
		r.BackgroundTransparency = 0.45
		r.Size = UDim2.new(1, 0, 0, 52)
		r.LayoutOrder = i
		Style.corner(r, 12)
		local face = Instance.new("ImageLabel")
		face.BackgroundColor3 = Style.C.p1
		face.Size = UDim2.fromOffset(40, 40)
		face.Position = UDim2.fromOffset(6, 6)
		face.Image = string.format("rbxthumb://type=AvatarHeadShot&id=%d&w=150&h=150", m.id)
		Style.corner(face, 20)
		Style.stroke(face, if m.id == s.leader then Style.C.gold else Color3.new(1, 1, 1), 2, 0.2)
		face.Parent = r
		local name = Style.text(r, m.name .. (if m.id == me.UserId then "  (" .. Lang.t("you") .. ")" else ""), 18)
		name.TextXAlignment = Enum.TextXAlignment.Left
		name.TextTruncate = Enum.TextTruncate.AtEnd
		name.Position = UDim2.fromOffset(56, if m.id == s.leader then 4 else 12)
		name.Size = UDim2.new(1, -110, 0, 24)
		if m.id == s.leader then
			local badge = Style.text(r, "👑 " .. Lang.t("leader"), 13, Style.C.gold)
			badge.TextXAlignment = Enum.TextXAlignment.Left
			badge.Position = UDim2.fromOffset(56, 28)
			badge.Size = UDim2.new(1, -110, 0, 18)
		end
		if s.leader == me.UserId and m.id ~= me.UserId then
			local kick, hold = Style.button(r, "✕", "danger", UDim2.fromOffset(40, 40), 20)
			hold.Position = UDim2.new(1, -46, 0, 4)
			kick.MouseButton1Click:Connect(function()
				call("kick", m.id)
			end)
		end
		r.Parent = list
	end

	local function render(s: State)
		state = s
		local leader = s.leader == me.UserId
		count.Text = Lang.t("party_count", #s.members, s.max)
		codeBox.Text = s.code
		for _, c in list:GetChildren() do
			if c:IsA("Frame") then
				c:Destroy()
			end
		end
		for i, m in s.members do
			memberRow(m, i, s)
		end
		leaveHold.Visible = #s.members > 1
		playHold.Visible = leader
		-- mode choisi : en clair et doré ; l'autre estompé
		for md, mb in modeBtns do
			local on = (s.mode or "br") == md
			mb.b.TextColor3 = if on then Style.C.gold else Style.C.muted
			mb.hold.BackgroundTransparency = 1
			mb.b.BackgroundTransparency = if on then 0 else 0.5
			mb.b.Active = leader
		end
		-- arène : rangées de taille et de manches, choix en doré
		local arena = s.mode == "arena"
		sizeRow.Visible, roundRow.Visible, roundsLabel.Visible = arena, arena, arena
		roundsLabel.Text = Lang.t("ar_rounds", s.rounds or 3)
		for v, b in sizeBtns do
			local on = (s.aSize or 1) == v
			b.TextColor3 = if on then Style.C.gold else Style.C.muted
			b.BackgroundTransparency = if on then 0 else 0.5
			b.Active = leader
		end
		for v, b in roundBtns do
			local on = (s.rounds or 3) == v
			b.TextColor3 = if on then Style.C.gold else Style.C.muted
			b.BackgroundTransparency = if on then 0 else 0.5
			b.Active = leader
		end
		local sandbox = s.mode == "sandbox"
		for _, o in { botsLabel, botsRow, creativeLabel, creativeRow, sbHint } do
			o.Visible = sandbox
		end
		for v, b in botsBtns do
			local on = (s.sbCount or 12) == v
			b.TextColor3 = if on then Style.C.gold else Style.C.muted
			b.BackgroundTransparency = if on then 0 else 0.5
			b.Active = leader
		end
		for v, b in creativeBtns do
			local on = (if s.creative then 1 else 0) == v
			b.TextColor3 = if on then Style.C.gold else Style.C.muted
			b.BackgroundTransparency = if on then 0 else 0.5
			b.Active = leader
		end
		waitLabel.Visible = not leader
	end

	-- recherche en cours : le bouton affiche le temps d'attente (appuyer à nouveau annule)
	task.spawn(function()
		while true do
			local s = state
			local search = s and s.search
			if search then
				local secs = math.max(0, math.floor(DateTime.now().UnixTimestampMillis / 1000 - search))
				playBtn.Text = Lang.t("searching", secs)
				waitLabel.Text = Lang.t("searching", secs)
			else
				playBtn.Text = Lang.t("play")
				waitLabel.Text = Lang.t("wait_leader")
			end
			task.wait(0.5)
		end
	end)

	inviteBtn.MouseButton1Click:Connect(function()
		local okCan, can = pcall(function()
			return SocialService:CanSendGameInviteAsync(me)
		end)
		if not (okCan and can) then
			toast("invite_off")
			return
		end
		local opts = Instance.new("ExperienceInviteOptions")
		opts.PromptMessage = Lang.t("invite_prompt")
		opts.LaunchData = if state then state.code else ""
		SocialService:PromptGameInvite(me, opts)
	end)
	joinBtn.MouseButton1Click:Connect(function()
		joinRow.Visible = not joinRow.Visible
		if joinRow.Visible then
			joinBox:CaptureFocus()
		end
	end)
	local function submit()
		if call("join", joinBox.Text) then
			joinBox.Text = ""
			joinRow.Visible = false
		end
	end
	okBtn.MouseButton1Click:Connect(submit)
	joinBox.FocusLost:Connect(function(enter: boolean)
		if enter then
			submit()
		end
	end)
	leaveBtn.MouseButton1Click:Connect(function()
		call("leave")
	end)
	playBtn.MouseButton1Click:Connect(function()
		call("play")
	end)
	for md, mb in modeBtns do
		mb.b.MouseButton1Click:Connect(function()
			if state and state.leader == me.UserId and (state.mode or "br") ~= md then
				call("mode", md)
			end
		end)
	end

	for v, b in sizeBtns do
		b.MouseButton1Click:Connect(function()
			if state and state.leader == me.UserId and (state.aSize or 1) ~= v then
				call("asize", v)
			end
		end)
	end
	for v, b in roundBtns do
		b.MouseButton1Click:Connect(function()
			if state and state.leader == me.UserId and (state.rounds or 3) ~= v then
				call("rounds", v)
			end
		end)
	end
	for v, b in botsBtns do
		b.MouseButton1Click:Connect(function()
			if state and state.leader == me.UserId and (state.sbCount or 12) ~= v then
				call("sbcount", v)
			end
		end)
	end
	for v, b in creativeBtns do
		b.MouseButton1Click:Connect(function()
			if state and state.leader == me.UserId then
				call("creative", v == 1)
			end
		end)
	end
	stateEv.OnClientEvent:Connect(render)
	toastEv.OnClientEvent:Connect(toast)
	gui.Parent = me:WaitForChild("PlayerGui")
	-- état initial (au cas où le premier envoi du serveur est arrivé avant ce script)
	local okCall, ok, s = pcall(actionFn.InvokeServer, actionFn, "state")
	if okCall and ok and type(s) == "table" then
		render(s :: any)
	end
end

return PartyGui

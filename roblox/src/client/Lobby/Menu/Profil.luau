--!nonstrict
-- Écran Profil (#scr-profile du web, renderProfile de src/ui.js) : niveau et XP, défis du jour et de la
-- semaine, classé (rang, courbe, barème ELO), carrière, maîtrise des armes, titre affiché. En plus
-- du web : un bouton vers le passe de combat (Roblox). Cadre commun : Sheet ; pièces : ProfilParts.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Data.Config) :: any
local ProgressData = require(ReplicatedStorage.Shared.Data.ProgressData) :: any
local SkinsData = require(ReplicatedStorage.Shared.Data.Skins) :: any
local Profile = require(ReplicatedStorage.Shared.Logic.Profile) :: any
local Lang = require(ReplicatedStorage.Shared.Lang)
local Blocky = require(script.Parent.Parent.Parent.Ui.Blocky)
local Button = require(script.Parent.Parent.Parent.Ui.BlockyButton)
local RankCard = require(script.Parent.Parent.Parent.Ui.RankCard)
local Locker = require(script.Parent.Parent.Locker)
local Sheet = require(script.Parent.Sheet)
local Parts = require(script.Parent.ProfilParts)
local EloChart = require(script.Parent.EloChart)

local C = Blocky.C
local Profil = {}

-- temps avant les nouveaux défis du jour (minuit UTC, comme les clés de jour)
local function resetIn(): string
	local left = 86400 - os.time() % 86400
	return string.format("%d h %d min", left // 3600, (left % 3600) // 60)
end

-- haut du profil (.pf-top) : badge de niveau, titre, barre d'XP, prochain skin
local function top(S: any, prof: any, compact: boolean)
	local i, nx = prof:info(), prof:nextUnlock()
	local f = Instance.new("Frame")
	f.Name = "Haut"
	f.BackgroundTransparency = 1
	f.Size = UDim2.new(1, 0, 0, 0)
	f.AutomaticSize = Enum.AutomaticSize.Y
	local l = Blocky.list(f, 16, true)
	l.VerticalAlignment = Enum.VerticalAlignment.Center
	local bw = if compact then 64 else 92
	Parts.lvBadge(f, bw, if compact then 56 else 80, if compact then 26 else 40).Text = tostring(i.level)
	local col = Blocky.box(f, UDim2.new(1, -bw - 16, 0, 0), 2, "Xp")
	col.AutomaticSize = Enum.AutomaticSize.Y
	Blocky.list(col, 6)
	Blocky.text(col, { text = Parts.tr("ttl_" .. tostring(prof.p.title), prof:titleName()), px = 24, kind = "display", shadow = 2, xa = Enum.TextXAlignment.Left, size = UDim2.new(1, 0, 0, 28), order = 1 })
	Parts.xpbar(col, 12, 2)(i.into / i.need)
	local small = Lang.t("pf_xp", i.into, i.need, i.level + 1)
	if nx then
		local R = SkinsData.RARITIES[nx.rar]
		small ..= Lang.t("pf_next", string.format('<font family="rbxassetid://113086061264643" weight="heavy" size="%d" color="%s">%s</font>', Blocky.ts(20, "display"), if R then R.color else "#ffffff", nx.name), nx.lvl)
	end
	Blocky.text(col, { text = small, rich = true, px = 13, color = C.muted, wrap = true, xa = Enum.TextXAlignment.Left, size = UDim2.new(1, 0, 0, 0), auto = Enum.AutomaticSize.Y, order = 3 })
	S.add(f, 0, 0)
end

local function challenges(S: any, list: { any }, weekly: boolean)
	for _, c in list do
		if c.weekly == weekly then
			local holder = Instance.new("Frame")
			holder.Name = "Ligne"
			holder.BackgroundTransparency = 1
			holder.Size = UDim2.new(1, 0, 0, 0)
			holder.AutomaticSize = Enum.AutomaticSize.Y
			Parts.challenge(holder, c, 1)
			S.add(holder, 0, 6)
		end
	end
end

local function ranked(S: any, r: any)
	local note = Lang.t("pf_elo_note", r.peak or r.elo, r.wins or 0, if (r.wins or 0) > 1 then "s" else "")
	S.h4(Lang.t("pf_ranked"), note)
	local holder = Instance.new("Frame")
	holder.Name = "Rang"
	holder.BackgroundTransparency = 1
	holder.Size = UDim2.new(1, 0, 0, 0)
	holder.AutomaticSize = Enum.AutomaticSize.Y
	Blocky.list(holder, 0)
	RankCard.new(holder, false, 1).set(r)
	S.add(holder, 0, 0)
	local hist = {}
	for _, h in r.history or {} do
		if h.elo ~= nil then
			table.insert(hist, h)
		end
	end
	if #hist >= 2 then
		S.add(EloChart.chart(hist, S.W), 8, 4)
	else
		S.p(Lang.t("pf_elo_empty"), true)
	end
	if #hist > 0 then
		S.add(EloChart.rows(hist), 6, 6)
	end
	S.add(Parts.eloRules(nil :: any, 0), 8, 8)
end

local function career(S: any, prof: any, compact: boolean)
	local st = prof.p.stats
	local h, mn = st.seconds // 3600, (st.seconds % 3600) // 60
	local list = {
		{ st.matches, "st_matches" },
		{ st.wins, "st_wins" },
		{ st.top3, "st_top3" },
		{ st.kills, "st_kills" },
		{ st.deaths or 0, "st_deaths" },
		{ string.format("%.2f", prof:kd()), "st_kd" },
		{ st.bestKills, "st_best" },
		{ st.head, "st_head" },
		{ st.relics, "st_relics" },
		{ st.echo, "st_echo" },
		{ Lang.t("st_time_v", h, mn), "st_time" },
	}
	S.h4(Lang.t("pf_career"))
	-- .pf-stats : toujours cinq colonnes
	local min = math.floor((S.W - 40) / 5)
	S.add(S.grid(min, 10, #list, function(parent, cw, i)
		return Parts.stat(parent, tostring(list[i][1]), Lang.t(list[i][2]), cw, i, if compact then 20 else 32)
	end), 10, 10)
end

local function mastery(S: any, prof: any)
	local keys = {}
	for _, k in Config.WEAPON_KEYS do
		if k ~= "fists" then
			table.insert(keys, k)
		end
	end
	S.h4(Lang.t("pf_mastery"))
	S.grid(150, 8, #keys, function(parent, cw, i)
		local k = keys[i]
		local n = (prof.p.wk or {})[k] or 0
		local nextT
		for _, m in ProgressData.MASTERY do
			if n < m[1] then
				nextT = m
				break
			end
		end
		return Parts.mastery(parent, Lang.weapon(k), n, Profile.masteryOf(n), nextT, cw, i)
	end)
end

local function titles(S: any, prof: any, onPick: (string) -> ())
	S.h4(Lang.t("pf_titles"))
	local f = Instance.new("Frame")
	f.Name = "Titres"
	f.BackgroundTransparency = 1
	f.Size = UDim2.new(1, 0, 0, 0)
	f.AutomaticSize = Enum.AutomaticSize.Y
	Blocky.list(f, 6, true).Wraps = true
	for i, t in ProgressData.TITLES do
		local ok = prof:titleUnlocked(t)
		local name = Parts.tr("ttl_" .. t.id, t.name)
		local text = Blocky.upper(name)
		if not ok then
			local why = if t.ach then Parts.tr("ach_" .. t.ach, SkinsData.ACH[t.ach] or "") else Lang.t("pf_lvl", t.lvl or 1)
			text = "🔒 " .. text .. " (" .. Blocky.upper(why) .. ")"
		end
		local b = Button.new(f, { text = text, variant = if prof.p.title == t.id then "primary" else "base", m = Button.M.small, order = i, fade = { alpha = 0.5, over = C.p2 }, onClick = function()
			onPick(t.id)
		end })
		b.setEnabled(ok)
	end
	S.add(f, 0, 0)
end

function Profil.build(ctx: any, root: Frame): any
	local S
	S = Sheet.build(ctx, root, {
		name = "Profil",
		title = Lang.t("pf_title", Players.LocalPlayer.DisplayName),
		buttons = {
			{ text = Lang.t("pf_pass"), variant = "blue", onClick = function()
				Locker.openPass()
			end },
			{ text = Lang.t("lb_back"), onClick = function()
				ctx.back()
			end },
		},
	})
	local busy = false

	local function render()
		local prof = Locker.profile()
		S.clear()
		if not prof then
			S.p(Lang.t("pf_loading"), true)
			return
		end
		top(S, prof, ctx.compact)
		S.h4(Lang.t("pf_daily"), Lang.t("pf_reset", resetIn()))
		local list = prof:challenges()
		challenges(S, list, false)
		S.h4(Lang.t("pf_weekly"))
		challenges(S, list, true)
		ranked(S, prof.p.ranked)
		career(S, prof, ctx.compact)
		mastery(S, prof)
		titles(S, prof, function(id: string)
			if busy then
				return
			end
			busy = true
			task.spawn(function()
				Locker.call("title", id)
				busy = false
			end)
		end)
	end

	Locker.changed:Connect(function()
		if S.frame.Visible then
			local pos = S.scroll.CanvasPosition
			render()
			S.scroll.CanvasPosition = pos
		end
	end)

	return {
		frame = S.frame,
		refresh = function() end,
		shown = function()
			render()
			S.scroll.CanvasPosition = Vector2.zero
		end,
	}
end

return Profil

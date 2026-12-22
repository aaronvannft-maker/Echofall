--!nonstrict
-- Écran Casier (#scr-locker du web, src/ui.js renderLocker) : à gauche le panneau « Casier » (compteur
-- d'objets débloqués, onglets Skins / Armes / Gants / Planeurs, choix de l'arme, grille de cartes) ; en
-- bas à droite l'objet choisi (rareté, nom, état, étiquettes, couleur du joueur, Retour / Équiper). Le
-- héros (ou l'objet) est présenté en 3D dans la vitrine, à droite. Cadre commun : LockerLayout.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Lang = require(ReplicatedStorage.Shared.Lang)
local Cases = require(ReplicatedStorage.Shared.Logic.Cases) :: any
local SettingsLogic = require(ReplicatedStorage.Shared.Logic.Settings) :: any
local Settings = require(script.Parent.Parent.Parent.Settings) :: any
local Locker = require(script.Parent.Parent.Locker) :: any
local Catalog = require(script.Parent.Parent.Locker.Catalog) :: any
local Blocky = require(script.Parent.Parent.Parent.Ui.Blocky)
local Form = require(script.Parent.Parent.Parent.Ui.BlockyForm)
local Showcase = require(script.Parent.Parent.Parent.Ui.Showcase) :: any
local LockerLayout = require(script.Parent.LockerLayout)
local Vitrine = require(script.Parent.Vitrine)
local Camera = require(script.Parent.Camera)

local C = Blocky.C
local Casier = {}

-- mesures propres au casier (le reste : LockerLayout.METRICS)
local METRICS = {
	compact = { wsel = { px = 10, padX = 8, padY = 3, gap = 6 }, swSize = 22, swGap = 3, big = 90 },
	normal = { wsel = { px = 12, padX = 11, padY = 5, gap = 6 }, swSize = 43, swGap = 7, big = 150 },
}

-- bouton de choix de l'arme (.lk-wsel button) : bleu une fois choisi, doré pour la mêlée
local function weaponPill(parent: Instance, w: any, M: any, order: number, onClick: () -> ()): (boolean) -> ()
	local K = M.wsel
	local f = Instance.new("TextButton")
	f.Name = w.key
	f.Text = ""
	f.AutoButtonColor = false
	f.BorderSizePixel = 0
	f.BackgroundColor3 = C.deep
	f.AutomaticSize = Enum.AutomaticSize.X
	f.Size = UDim2.fromOffset(0, Blocky.ts(K.px) + K.padY * 2 + 4)
	f.LayoutOrder = order
	Blocky.corner(f, 11)
	local grad = Blocky.vgrad(f, { { 0, Color3.fromHex("#6fdcff"), 1 }, { 1, Color3.fromHex("#1d84ee"), 1 } })
	local edge = Blocky.border(f, 2, Color3.new(1, 1, 1), 0.22)
	local pad = Instance.new("UIPadding")
	pad.PaddingLeft, pad.PaddingRight = UDim.new(0, K.padX + 2), UDim.new(0, K.padX + 2)
	pad.Parent = f
	Blocky.list(f, 5, true)
	local label = Blocky.text(f, { text = w.label, px = K.px, upper = true, color = C.muted, size = UDim2.new(0, 0, 1, 0), auto = Enum.AutomaticSize.X, order = 1 })
	if w.count > 0 then
		local b = Instance.new("Frame")
		b.Name = "Nombre"
		b.BorderSizePixel = 0
		b.BackgroundColor3 = Color3.new(1, 1, 1)
		b.BackgroundTransparency = 0.75
		b.AutomaticSize = Enum.AutomaticSize.X
		b.Size = UDim2.fromOffset(0, Blocky.ts(10) + 1)
		b.LayoutOrder = 2
		Blocky.corner(b, 6)
		local bp = Instance.new("UIPadding")
		bp.PaddingLeft, bp.PaddingRight = UDim.new(0, 5), UDim.new(0, 5)
		bp.Parent = b
		Blocky.text(b, { text = tostring(w.count), px = 10, size = UDim2.new(0, 0, 1, 0), auto = Enum.AutomaticSize.X })
		b.Parent = f
	end
	f.Activated:Connect(onClick)
	f.Parent = parent
	return function(on: boolean)
		grad.Enabled = on
		if w.melee then
			grad.Color = ColorSequence.new(Color3.fromHex("#ffe56b"), Color3.fromHex("#ffad14"))
		end
		f.BackgroundColor3 = if on then Color3.new(1, 1, 1) else C.deep
		f.BackgroundTransparency = if on then 0 else 0.5
		edge.Color = if on then Color3.new(1, 1, 1) elseif w.melee then C.gold else Color3.new(1, 1, 1)
		edge.Transparency = if on then 0 elseif w.melee then 0.4 else 0.78
		Blocky.setColor(label, if on and w.melee then Color3.fromHex("#3b1c00") elseif on then Color3.new(1, 1, 1) elseif w.melee then Color3.fromHex("#ffe9a8") else C.muted)
	end
end

function Casier.build(ctx: any, root: Frame): any
	local K = if ctx.compact then METRICS.compact else METRICS.normal
	local tab = "skin"
	local weapon = "aiguille"
	local sel: number? = nil
	local current: any = nil
	local render: () -> () = function() end

	local L = LockerLayout.build(ctx, root, {
		name = "Casier",
		title = Lang.t("lk_title"),
		tabs = { { "skin", Lang.t("lk_tab_skin") }, { "ws", Lang.t("lk_tab_ws") }, { "gloves", Lang.t("lk_tab_gloves") }, { "glider", Lang.t("lk_tab_glider") } },
		onTab = function(v)
			tab = v
			sel = nil
			render()
		end,
		action = function()
			local prof = Locker.profile()
			if not prof or not current or not current.ok then
				return
			end
			local kind = Catalog.kind(tab, weapon)
			if current.id == Catalog.equipped(prof, kind, weapon) then
				return
			end
			ctx.click()
			Locker.call("equip", kind, current.id, if kind == "ws" then weapon else nil)
		end,
	})
	local frame = L.frame
	-- compteur sur la ligne du titre, un peu sous son centre
	local count = Blocky.text(L.head, { text = "", px = 16, color = C.muted, size = UDim2.new(0, 0, 0, L.h2H + 10), auto = Enum.AutomaticSize.X, order = 2 })

	-- choix de l'arme (onglet Armes) : bande qui défile de côté
	local wselH = Blocky.ts(K.wsel.px) + K.wsel.padY * 2 + 4 + 10
	local wsel = Instance.new("ScrollingFrame")
	wsel.Name = "Armes"
	wsel.BackgroundTransparency = 1
	wsel.BorderSizePixel = 0
	wsel.Position = UDim2.fromOffset(0, L.tabsBottom)
	wsel.Size = UDim2.new(1, 0, 0, wselH)
	wsel.ScrollingDirection = Enum.ScrollingDirection.X
	wsel.AutomaticCanvasSize = Enum.AutomaticSize.X
	wsel.CanvasSize = UDim2.new()
	wsel.ScrollBarThickness = 3
	wsel.ElasticBehavior = Enum.ElasticBehavior.Never
	wsel.Visible = false
	local wl = Blocky.list(wsel, K.wsel.gap, true)
	wl.VerticalAlignment = Enum.VerticalAlignment.Top
	local wp = Instance.new("UIPadding")
	wp.PaddingLeft, wp.PaddingTop, wp.PaddingRight = UDim.new(0, 2), UDim.new(0, 2), UDim.new(0, 2)
	wp.Parent = wsel
	wsel.Parent = L.body
	local pills: { [string]: (boolean) -> () } = {}

	-- panneau de droite : grands gants (onglet Gants) et couleur du joueur
	local big = Blocky.box(L.side, UDim2.new(1, 0, 0, K.big + 4), 3, "Gants")
	local bigFace = Instance.new("Frame")
	bigFace.Name = "Apercu"
	bigFace.AnchorPoint = Vector2.new(0.5, 0)
	bigFace.Position = UDim2.fromScale(0.5, 0)
	bigFace.Size = UDim2.fromOffset(K.big, K.big)
	bigFace.BackgroundColor3 = C.deep
	bigFace.BackgroundTransparency = 0.5
	Blocky.corner(bigFace, 18)
	Blocky.border(bigFace, 3, Color3.new(1, 1, 1), 0.25)
	bigFace.Parent = big
	local bigView: Instance? = nil

	local colors: { Color3 } = {}
	for _, hx in SettingsLogic.CHOICE.pcolor do
		table.insert(colors, Color3.fromHex(hx))
	end
	local function colorIndex(): number
		return table.find(SettingsLogic.CHOICE.pcolor, Settings.get("pcolor")) or 1
	end
	local swatches = Form.swatches(L.side, colors, colorIndex(), K.swSize, K.swGap, function(i: number)
		Settings.set("pcolor", SettingsLogic.CHOICE.pcolor[i])
		render()
	end, 4)
	L.height(swatches.frame, function()
		local per = math.max(1, math.floor((L.sideW + K.swGap) / (K.swSize + K.swGap)))
		local rows = math.ceil(#colors / per)
		return rows * K.swSize + (rows - 1) * K.swGap
	end)

	local function vitrine(prof: any, kind: string)
		local color = Color3.fromHex(Settings.get("pcolor") or SettingsLogic.CHOICE.pcolor[1])
		local spec: any = { color = color, skin = prof.p.equip.skin }
		if kind == "skin" then
			spec.skin = sel
		elseif kind == "glider" then
			spec.glider = sel
		elseif kind == "ws" then
			local ws = if sel and sel ~= 0 then Cases.wskinById(sel) else nil
			spec.prop = { kind = "ws", w = weapon, f = if ws and ws.w == weapon then ws.f else nil }
		elseif kind == "knife" and sel and sel ~= 0 then
			spec.prop = { kind = "knife", id = sel }
		end
		Camera.glider(kind == "glider")
		Vitrine.set(spec)
	end

	local cards: { [number]: any } = {}
	render = function()
		local prof = Locker.profile()
		if not prof or not frame.Visible then
			return
		end
		local kind = Catalog.kind(tab, weapon)
		L.tabs.set(tab)
		local items = Catalog.items(prof, kind, weapon)
		local eqId = Catalog.equipped(prof, kind, weapon)
		local found, unlocked = false, 0
		for _, it in items do
			found = found or it.id == sel
			unlocked += if it.ok then 1 else 0
		end
		if not found then
			sel = eqId
		end
		count.Text = Lang.t("lk_count", unlocked, #items)

		-- choix de l'arme
		wsel.Visible = tab == "ws"
		L.setGridTop(L.tabsBottom + (if tab == "ws" then wselH else 0))
		if tab == "ws" then
			if next(pills) == nil then
				for i, w in Catalog.weapons(prof) do
					pills[w.key] = weaponPill(wsel, w, K, i, function()
						weapon = w.key
						sel = nil
						ctx.click()
						render()
					end)
				end
			end
			for key, paint in pills do
				paint(key == weapon)
			end
		end

		-- grille : reconstruite quand la liste ou ce qui est débloqué change
		local sig = kind .. ":" .. weapon
		local entries = {}
		for _, it in items do
			sig ..= if it.ok then "1" else "0"
			table.insert(entries, {
				color = it.rar.color, name = it.name, lock = if it.ok then nil else it.lock, thumb = it.thumb,
				onClick = function()
					sel = it.id
					ctx.click()
					render()
				end,
			})
		end
		local handles = L.cards(sig, entries, if kind == "ws" or kind == "knife" then "wide" else nil)
		table.clear(cards)
		current = nil
		for i, it in items do
			cards[it.id] = handles[i]
			if it.id == sel then
				current = it
			end
			handles[i].set(it.id == sel, it.id == eqId)
		end
		if not current then
			return
		end

		-- objet choisi
		local isEq = current.id == eqId
		local desc = current.desc or ""
		if kind == "ws" and not current.base then
			desc = Lang.t("lk_ws_desc", Settings.get("binds") and Settings.get("binds").inspect or "Y")
		end
		L.show({
			rar = Catalog.kindPrefix(kind) .. current.rar.label,
			rarColor = current.rar.color,
			name = current.name,
			text = if current.ok then (if isEq then Lang.t("lk_eq") else desc) else "🔒 " .. (current.lock or ""),
			tags = current.tags,
		})
		big.Visible = kind == "gloves"
		if kind == "gloves" then
			if bigView then
				bigView:Destroy()
			end
			bigView = Showcase.view(bigFace, { kind = "gloves", id = current.id }, 0.15)
		end
		swatches.frame.Visible = kind ~= "ws" and kind ~= "knife"
		swatches.set(colorIndex())
		L.setAction(if isEq then Lang.t("lk_equipped") else Lang.t("lk_equip"), current.ok and not isEq)
		L.fit()
		vitrine(prof, kind)
	end

	local conn = Locker.changed:Connect(function()
		render()
	end)
	frame.Destroying:Connect(function()
		conn:Disconnect()
	end)

	return {
		frame = frame,
		refresh = function()
			render()
		end,
		-- arg : onglet à ouvrir ("skin", "ws", "gloves", "glider", "knife")
		shown = function(arg: string?)
			if arg == "knife" then
				tab, weapon = "ws", "melee"
			elseif arg then
				tab = arg
			end
			sel = nil
			L.resetCards()
			render()
		end,
		hidden = function()
			local prof = Locker.profile()
			Camera.glider(false)
			Vitrine.leave(if prof then prof.p.equip.skin else -1)
		end,
	}
end

return Casier

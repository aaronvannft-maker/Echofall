--!strict
-- Contrôles de formulaire du thème Blocky (blocky.css) : segments (.seg), onglets (.tabs), interrupteur
-- (.toggle), curseur (input range), champ de saisie, pastilles de couleur (.swatches).
-- Mesures en px CSS du web ; chaque contrôle renvoie de quoi lire et changer sa valeur.
local UserInputService = game:GetService("UserInputService")
local Blocky = require(script.Parent.Blocky)

local Form = {}
local C = Blocky.C
local BLUE_T, BLUE_B, BLUE_D = Color3.fromHex("#6fdcff"), Color3.fromHex("#1d84ee"), Color3.fromHex("#0b3d86")
local GOLD_T, GOLD_B, GOLD_D = Color3.fromHex("#ffe56b"), Color3.fromHex("#ffad14"), Color3.fromHex("#9a4f00")
local GREEN_T, GREEN_B = Color3.fromHex("#84ff94"), Color3.fromHex("#1fbe55")

-- creux sombre (fond des segments, champs, rails) : fond deep translucide et ombre intérieure en haut
local function well(o: GuiObject, alpha: number, r: number, shade: number?)
	o.BackgroundColor3 = C.deep
	o.BackgroundTransparency = 1 - alpha
	o.BorderSizePixel = 0
	Blocky.corner(o, r)
	local sh = Instance.new("Frame")
	sh.Name = "Creux"
	sh.BorderSizePixel = 0
	sh.BackgroundColor3 = Color3.new(0, 0, 0)
	sh.BackgroundTransparency = 1 - (shade or 0.3)
	sh.Position = UDim2.fromOffset(r * 0.6, 0)
	sh.Size = UDim2.new(1, -r * 1.2, 0, 3)
	sh.ZIndex = 0
	sh.Parent = o
end
Form.well = well

-- ---------- segments ----------
export type SegOpts = {
	items: { { any } }, -- { valeur, libellé }
	value: any,
	px: number?, -- taille du texte
	padY: number?, -- marge verticale des boutons
	cols: number?, -- boutons par ligne (sinon tous sur une ligne)
	bh: number?, -- hauteur imposée des boutons (texte sur deux lignes)
	gap: number?,
	order: number?,
	onChange: ((any) -> ())?,
}
export type Seg = { frame: Frame, set: (any) -> (), get: () -> any, setEnabled: (boolean) -> () }
function Form.seg(parent: Instance, o: SegOpts): Seg
	local px, padY = o.px or 13, o.padY or 8
	local n = #o.items
	local cols = o.cols or n
	local rows = math.ceil(n / cols)
	local bh = o.bh or (Blocky.ts(px) + padY * 2)
	local gap = o.gap or 4
	local f = Instance.new("Frame")
	f.Name = "Segments"
	f.Size = UDim2.new(1, 0, 0, rows * bh + (rows - 1) * gap + 8)
	f.LayoutOrder = o.order or 0
	well(f, 0.5, 14)
	local pad = Instance.new("UIPadding")
	for _, k in { "PaddingTop", "PaddingBottom", "PaddingLeft", "PaddingRight" } do
		(pad :: any)[k] = UDim.new(0, 4)
	end
	pad.Parent = f
	local value = o.value
	local enabled = true
	local cells: { { v: any, face: TextButton, label: TextLabel, slab: Frame, grad: UIGradient, inset: { Frame } } } = {}
	local function paint()
		for _, c in cells do
			local on = c.v == value
			c.face.BackgroundTransparency = if on then 0 else 1
			c.grad.Enabled = on
			c.slab.Visible = on
			for _, l in c.inset do
				l.Visible = on
			end
			Blocky.setColor(c.label, if on then C.white else C.muted)
			c.label.TextTransparency = if on then 0.7 else 1
		end
	end
	for i, it in o.items do
		local row, col = (i - 1) // cols, (i - 1) % cols
		-- la dernière ligne incomplète s'étire sur toute la largeur (flex: 1 1 x% du web)
		local inRow = if row == rows - 1 then n - row * cols else cols
		local w = 1 / inRow
		local cell = Instance.new("Frame")
		cell.Name = tostring(it[1])
		cell.BackgroundTransparency = 1
		cell.Position = UDim2.new(col * w, if col > 0 then gap / 2 else 0, 0, row * (bh + gap))
		cell.Size = UDim2.new(w, -(if col > 0 then gap / 2 else 0) - (if col < inRow - 1 then gap / 2 else 0), 0, bh)
		cell.Parent = f
		local slab = Instance.new("Frame")
		slab.Name = "Tranche"
		slab.BorderSizePixel = 0
		slab.BackgroundColor3 = BLUE_D
		slab.Size = UDim2.fromScale(1, 1)
		slab.Position = UDim2.fromOffset(0, 3)
		Blocky.corner(slab, 10)
		slab.Parent = cell
		local face = Instance.new("TextButton")
		face.Name = "Face"
		face.Text = ""
		face.AutoButtonColor = false
		face.BorderSizePixel = 0
		face.BackgroundColor3 = Color3.new(1, 1, 1)
		face.Size = UDim2.fromScale(1, 1)
		Blocky.corner(face, 10)
		local grad = Blocky.vgrad(face, { { 0, BLUE_T, 1 }, { 1, BLUE_B, 1 } })
		Blocky.inset(face, 0, 10)
		local insets = {}
		for _, ch in face:GetChildren() do
			if ch.Name == "Liseré" then
				table.insert(insets, ch :: Frame)
			end
		end
		face.Parent = cell
		local label = Blocky.text(face, {
			text = tostring(it[2]),
			px = px,
			upper = true,
			color = C.muted,
			shadow = 1,
			shadowColor = Color3.new(0, 0, 0),
			shadowAlpha = 0.3,
			size = UDim2.new(1, -8, 1, 0),
			pos = UDim2.fromOffset(4, 0),
			wrap = true,
			z = 2,
		})
		table.insert(cells, { v = it[1], face = face, label = label, slab = slab, grad = grad, inset = insets })
		face.Activated:Connect(function()
			if not enabled or value == it[1] then
				return
			end
			value = it[1]
			paint()
			if o.onChange then
				o.onChange(value)
			end
		end)
	end
	paint()
	f.Parent = parent
	return {
		frame = f,
		set = function(v: any)
			value = v
			paint()
		end,
		get = function()
			return value
		end,
		setEnabled = function(on: boolean)
			enabled = on
			f.BackgroundTransparency = if on then 0.5 else 0.62
		end,
	}
end

-- ---------- onglets ----------
export type TabsOpts = { items: { { any } }, value: any, px: number?, padX: number?, padY: number?, gap: number?, border: number?, radius: number?, order: number?, onChange: ((any) -> ())? }
export type Tabs = { frame: Frame, set: (any) -> (), get: () -> any, badge: (any, number) -> () }
function Form.tabs(parent: Instance, o: TabsOpts): Tabs
	local px = o.px or 13
	local padX, padY = o.padX or 14, o.padY or 8
	local bw, r = o.border or 3, o.radius or 14
	local h = Blocky.ts(px) + padY * 2 + bw * 2
	local f = Instance.new("Frame")
	f.Name = "Onglets"
	f.BackgroundTransparency = 1
	f.Size = UDim2.new(1, 0, 0, h + 4)
	f.LayoutOrder = o.order or 0
	Blocky.list(f, o.gap or 8, true)
	local value = o.value
	local cells: { { v: any, face: TextButton, label: TextLabel, slab: Frame, grad: UIGradient, edge: UIStroke } } = {}
	local function paint()
		for _, c in cells do
			local on = c.v == value
			c.grad.Enabled = on
			c.face.BackgroundColor3 = if on then Color3.new(1, 1, 1) else C.deep
			c.face.BackgroundTransparency = if on then 0 else 0.55
			c.slab.BackgroundColor3 = if on then GOLD_D else C.slab
			c.slab.BackgroundTransparency = if on then 0 else 0.4
			c.slab.Position = UDim2.fromOffset(0, if on then 4 else 3)
			c.edge.Transparency = if on then 0.3 else 0.78
			Blocky.setColor(c.label, if on then Color3.fromHex("#3b1c00") else C.muted)
		end
	end
	for i, it in o.items do
		local holder = Instance.new("Frame")
		holder.Name = tostring(it[1])
		holder.BackgroundTransparency = 1
		holder.AutomaticSize = Enum.AutomaticSize.X
		holder.Size = UDim2.fromOffset(0, h)
		holder.LayoutOrder = i
		local slab = Instance.new("Frame")
		slab.Name = "Tranche"
		slab.BorderSizePixel = 0
		slab.Size = UDim2.fromScale(1, 1)
		Blocky.corner(slab, r)
		slab.Parent = holder
		local face = Instance.new("TextButton")
		face.Name = "Face"
		face.Text = ""
		face.AutoButtonColor = false
		face.BorderSizePixel = 0
		face.Size = UDim2.fromScale(0, 1)
		face.AutomaticSize = Enum.AutomaticSize.X
		Blocky.corner(face, r)
		local grad = Blocky.vgrad(face, { { 0, GOLD_T, 1 }, { 1, GOLD_B, 1 } })
		local edge = Blocky.border(face, bw, Color3.new(1, 1, 1), 0.22)
		local pad = Instance.new("UIPadding")
		pad.PaddingLeft = UDim.new(0, padX + bw)
		pad.PaddingRight = UDim.new(0, padX + bw)
		pad.Parent = face
		face.Parent = holder
		-- libellé puis pastille éventuelle (.badge), côte à côte
		local fl = Blocky.list(face, 5, true)
		fl.VerticalAlignment = Enum.VerticalAlignment.Center
		local label = Blocky.text(face, { text = tostring(it[2]), px = px, upper = true, color = C.muted, size = UDim2.new(0, 0, 1, 0), auto = Enum.AutomaticSize.X, z = 2, order = 1 })
		table.insert(cells, { v = it[1], face = face, label = label, slab = slab, grad = grad, edge = edge })
		face.Activated:Connect(function()
			if value == it[1] then
				return
			end
			value = it[1]
			paint()
			if o.onChange then
				o.onChange(value)
			end
		end)
		holder.Parent = f
	end
	paint()
	f.Parent = parent
	local badges: { [any]: Frame } = {}
	return {
		frame = f,
		set = function(v: any)
			value = v
			paint()
		end,
		get = function()
			return value
		end,
		-- pastille rouge après le libellé de l'onglet v (.badge) ; 0 la cache
		badge = function(v: any, n: number)
			local b = badges[v]
			if not b then
				local cell
				for _, c in cells do
					if c.v == v then
						cell = c
					end
				end
				if not cell then
					return
				end
				local bh = if px <= 10 then 16 else 20
				local nb = Instance.new("Frame")
				nb.Name = "Pastille"
				nb.BorderSizePixel = 0
				nb.BackgroundColor3 = Color3.new(1, 1, 1)
				nb.Size = UDim2.fromOffset(bh, bh)
				nb.AutomaticSize = Enum.AutomaticSize.X
				nb.LayoutOrder = 2
				nb.ZIndex = 3
				Blocky.corner(nb, bh / 2)
				Blocky.vgrad(nb, { { 0, Color3.fromHex("#ff8094"), 1 }, { 1, Color3.fromHex("#e5304b"), 1 } })
				Blocky.border(nb, if px <= 10 then 1.5 else 2, Color3.new(1, 1, 1), 1)
				local pp = Instance.new("UIPadding")
				pp.PaddingLeft, pp.PaddingRight = UDim.new(0, 4), UDim.new(0, 4)
				pp.Parent = nb
				Blocky.text(nb, { text = "", px = if px <= 10 then 9 else 11, size = UDim2.new(0, bh - 8, 1, 0), auto = Enum.AutomaticSize.X, name = "N", z = 4 })
				nb.Parent = cell.face
				badges[v] = nb
				b = nb
			end
			local fb = b :: Frame
			fb.Visible = n > 0
			(fb:FindFirstChild("N") :: TextLabel).Text = tostring(n)
		end,
	}
end

-- ---------- interrupteur (58 × 32) ----------
export type Toggle = { frame: TextButton, set: (boolean) -> (), get: () -> boolean }
function Form.toggle(parent: Instance, on: boolean, onChange: ((boolean) -> ())?, order: number?): Toggle
	local b = Instance.new("TextButton")
	b.Name = "Interrupteur"
	b.Text = ""
	b.AutoButtonColor = false
	b.Size = UDim2.fromOffset(58, 32)
	b.LayoutOrder = order or 0
	well(b, 0.6, 16, 0.35)
	local grad = Blocky.vgrad(b, { { 0, GREEN_T, 1 }, { 1, GREEN_B, 1 } })
	local edge = Blocky.border(b, 3, Color3.new(1, 1, 1), 0.25)
	local knob = Instance.new("Frame")
	knob.Name = "Bouton"
	knob.BorderSizePixel = 0
	knob.BackgroundColor3 = Color3.new(1, 1, 1)
	knob.Size = UDim2.fromOffset(22, 22)
	knob.ZIndex = 2
	Blocky.corner(knob, 11)
	knob.Parent = b
	local state = on
	local function paint()
		grad.Enabled = state
		b.BackgroundColor3 = if state then Color3.new(1, 1, 1) else C.deep
		b.BackgroundTransparency = if state then 0 else 0.4
		edge.Transparency = if state then 0.4 else 0.75
		knob.Position = UDim2.fromOffset(if state then 31 else 6, 5)
	end
	paint()
	b.Activated:Connect(function()
		state = not state
		paint()
		if onChange then
			onChange(state)
		end
	end)
	b.Parent = parent
	return {
		frame = b,
		set = function(v: boolean)
			state = v
			paint()
		end,
		get = function()
			return state
		end,
	}
end

-- ---------- curseur (rail 14 px, poignée dorée 26 px) ----------
export type Range = { frame: Frame, set: (number) -> (), get: () -> number }
function Form.range(parent: Instance, min: number, max: number, step: number, value: number, onChange: ((number) -> ())?, order: number?): Range
	local f = Instance.new("Frame")
	f.Name = "Curseur"
	f.BackgroundTransparency = 1
	f.Size = UDim2.new(1, 0, 0, 26)
	f.LayoutOrder = order or 0
	local rail = Instance.new("TextButton")
	rail.Name = "Rail"
	rail.Text = ""
	rail.AutoButtonColor = false
	rail.AnchorPoint = Vector2.new(0, 0.5)
	rail.Position = UDim2.fromScale(0, 0.5)
	rail.Size = UDim2.new(1, 0, 0, 14)
	well(rail, 0.6, 10, 0.35)
	Blocky.border(rail, 2, Color3.new(1, 1, 1), 0.2)
	rail.Parent = f
	local knob = Instance.new("Frame")
	knob.Name = "Poignée"
	knob.AnchorPoint = Vector2.new(0.5, 0.5)
	knob.Size = UDim2.fromOffset(26, 26)
	knob.BackgroundColor3 = Color3.new(1, 1, 1)
	knob.BorderSizePixel = 0
	knob.ZIndex = 3
	Blocky.corner(knob, 13)
	Blocky.vgrad(knob, { { 0, GOLD_T, 1 }, { 1, GOLD_B, 1 } })
	Blocky.border(knob, 3, Color3.new(1, 1, 1), 1)
	local kslab = Instance.new("Frame")
	kslab.Name = "Tranche"
	kslab.BorderSizePixel = 0
	kslab.BackgroundColor3 = GOLD_D
	kslab.AnchorPoint = Vector2.new(0.5, 0.5)
	kslab.Size = UDim2.fromOffset(26, 26)
	kslab.ZIndex = 2
	Blocky.corner(kslab, 13)
	kslab.Parent = f
	knob.Parent = f
	local v = value
	local function paint()
		local k = (v - min) / math.max(max - min, 1e-9)
		-- la poignée reste dans le rail (comme le pouce d'un input range)
		local pos = UDim2.new(k, 13 - 26 * k, 0.5, 0)
		knob.Position = pos
		kslab.Position = pos + UDim2.fromOffset(0, 3)
	end
	paint()
	local dragging = false
	local function setFromX(x: number)
		local a, w = rail.AbsolutePosition.X + 13, math.max(rail.AbsoluteSize.X - 26, 1)
		local k = math.clamp((x - a) / w, 0, 1)
		local nv = math.clamp(min + math.floor((k * (max - min)) / step + 0.5) * step, min, max)
		if nv ~= v then
			v = nv
			paint()
			if onChange then
				onChange(v)
			end
		end
	end
	rail.InputBegan:Connect(function(input: InputObject)
		local t = input.UserInputType
		if t == Enum.UserInputType.MouseButton1 or t == Enum.UserInputType.Touch then
			dragging = true
			setFromX(input.Position.X)
		end
	end)
	UserInputService.InputChanged:Connect(function(input: InputObject)
		local t = input.UserInputType
		if dragging and (t == Enum.UserInputType.MouseMovement or t == Enum.UserInputType.Touch) then
			setFromX(input.Position.X)
		end
	end)
	UserInputService.InputEnded:Connect(function(input: InputObject)
		local t = input.UserInputType
		if t == Enum.UserInputType.MouseButton1 or t == Enum.UserInputType.Touch then
			dragging = false
		end
	end)
	f.Parent = parent
	return {
		frame = f,
		set = function(nv: number)
			v = nv
			paint()
		end,
		get = function()
			return v
		end,
	}
end

-- ---------- champ de saisie ----------
export type InputOpts = { text: string?, placeholder: string?, px: number?, padX: number?, padY: number?, kind: string?, color: Color3?, center: boolean?, maxLen: number?, upper: boolean?, order: number?, onChange: ((string) -> ())?, onEnter: ((string) -> ())? }
function Form.input(parent: Instance, o: InputOpts): (TextBox, Frame)
	local px = o.px or 18
	local padX, padY = o.padX or 14, o.padY or 12
	local ts = Blocky.ts(px, o.kind)
	local f = Instance.new("Frame")
	f.Name = "Champ"
	f.Size = UDim2.new(1, 0, 0, ts + padY * 2 + 6)
	f.LayoutOrder = o.order or 0
	well(f, 0.55, 14)
	local edge = Blocky.border(f, 3, Color3.new(1, 1, 1), 0.25)
	local box = Instance.new("TextBox")
	box.Name = "Saisie"
	box.BackgroundTransparency = 1
	box.ClearTextOnFocus = false
	box.FontFace = Blocky.F[o.kind or "body"]
	box.TextSize = ts
	box.TextColor3 = o.color or C.white
	box.PlaceholderText = o.placeholder or ""
	box.PlaceholderColor3 = Color3.fromRGB(150, 135, 200)
	box.Text = o.text or ""
	box.TextXAlignment = if o.center then Enum.TextXAlignment.Center else Enum.TextXAlignment.Left
	box.Position = UDim2.fromOffset(padX + 3, 0)
	box.Size = UDim2.new(1, -2 * (padX + 3), 1, 0)
	box.ZIndex = 2
	local lim = Instance.new("UITextSizeConstraint")
	lim.MaxTextSize = ts
	lim.Parent = box
	box.Parent = f
	box.Focused:Connect(function()
		edge.Color = C.gold
		edge.Transparency = 0
	end)
	box.FocusLost:Connect(function(enter: boolean)
		edge.Color = Color3.new(1, 1, 1)
		edge.Transparency = 0.75
		if enter and o.onEnter then
			o.onEnter(box.Text)
		end
	end)
	box:GetPropertyChangedSignal("Text"):Connect(function()
		local t = box.Text
		if o.upper then
			t = string.upper(t)
		end
		if o.maxLen and utf8.len(t) and (utf8.len(t) :: number) > o.maxLen then
			t = string.sub(t, 1, (utf8.offset(t, o.maxLen + 1) :: number) - 1)
		end
		if t ~= box.Text then
			box.Text = t
			return
		end
		if o.onChange then
			o.onChange(t)
		end
	end)
	f.Parent = parent
	return box, f
end

-- ---------- pastilles de couleur ----------
export type Swatches = { frame: Frame, set: (number) -> () }
function Form.swatches(parent: Instance, colors: { Color3 }, value: number, size: number, gap: number, onChange: ((number) -> ())?, order: number?): Swatches
	local f = Instance.new("Frame")
	f.Name = "Couleurs"
	f.BackgroundTransparency = 1
	f.Size = UDim2.new(1, 0, 0, size)
	f.AutomaticSize = Enum.AutomaticSize.Y
	f.LayoutOrder = order or 0
	local l = Blocky.list(f, gap, true)
	l.Wraps = true
	local cur = value
	local dots: { { frame: TextButton, edge: UIStroke, ring: UIStroke, scale: UIScale } } = {}
	local function paint()
		for i, d in dots do
			local on = i == cur
			d.edge.Transparency = if on then 0 else 0.65
			d.ring.Enabled = on
			d.scale.Scale = if on then 1.12 else 1
		end
	end
	for i, col in colors do
		local holder = Instance.new("Frame")
		holder.Name = "C" .. i
		holder.BackgroundTransparency = 1
		holder.Size = UDim2.fromOffset(size, size)
		holder.LayoutOrder = i
		-- l'agrandissement de la pastille choisie ne doit pas compter dans la mise en page (transform du web)
		local body = Instance.new("Frame")
		body.Name = "Corps"
		body.BackgroundTransparency = 1
		body.Size = UDim2.fromScale(1, 1)
		body.Parent = holder
		local slab = Instance.new("Frame")
		slab.Name = "Ombre"
		slab.BorderSizePixel = 0
		slab.BackgroundColor3 = C.slab
		slab.BackgroundTransparency = 0.4
		slab.Size = UDim2.fromScale(1, 1)
		slab.Position = UDim2.fromOffset(0, 3)
		Blocky.corner(slab, size)
		slab.Parent = body
		local b = Instance.new("TextButton")
		b.Name = "Pastille"
		b.Text = ""
		b.AutoButtonColor = false
		b.BorderSizePixel = 0
		b.BackgroundColor3 = col
		b.Size = UDim2.fromScale(1, 1)
		Blocky.corner(b, size)
		local edge = Blocky.border(b, 3, Color3.new(1, 1, 1), 0.35)
		-- anneau doré autour de la pastille choisie (box-shadow 0 0 0 3px)
		local ring = Instance.new("UIStroke")
		ring.Thickness = 3
		ring.Color = C.gold
		ring.ApplyStrokeMode = Enum.ApplyStrokeMode.Border
		ring.Parent = slab
		local sc = Instance.new("UIScale")
		sc.Parent = body
		b.Parent = body
		Blocky.inset(b, 3, size)
		table.insert(dots, { frame = b, edge = edge, ring = ring, scale = sc })
		b.Activated:Connect(function()
			cur = i
			paint()
			if onChange then
				onChange(i)
			end
		end)
		holder.Parent = f
	end
	paint()
	f.Parent = parent
	return {
		frame = f,
		set = function(i: number)
			cur = i
			paint()
		end,
	}
end

return Form

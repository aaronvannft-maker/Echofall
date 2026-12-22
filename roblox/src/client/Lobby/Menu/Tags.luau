--!strict
-- Étiquettes au-dessus des joueurs du salon (.sc-tag du web) : nom (couronne pour le chef), niveau et
-- titre en or, « … » ou « ✓ PRÊT ». Bord doré pour soi, fond vert une fois prêt. Le chef a en plus un
-- petit bouton pour expulser un membre (demandé pour Roblox).
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Lang = require(ReplicatedStorage.Shared.Lang)
local Blocky = require(script.Parent.Parent.Parent.Ui.Blocky)
local Button = require(script.Parent.Parent.Parent.Ui.BlockyButton)

local Tags = {}
local C = Blocky.C
local me = Players.LocalPlayer

type Tag = { gui: BillboardGui, grad: UIGradient, edge: UIStroke, name: TextLabel, sub: TextLabel, rdy: TextLabel, kick: any, scale: UIScale }
local tags: { [number]: Tag } = {}
local folder: Folder? = nil
local shown = false
local kickFn: ((number) -> ())? = nil
local last: any = nil

local function make(uid: number): Tag
	local gui = Instance.new("BillboardGui")
	gui.Name = "Etiquette" .. uid
	gui.AlwaysOnTop = true
	gui.LightInfluence = 0
	gui.Size = UDim2.fromOffset(220, 110)
	gui.SizeOffset = Vector2.new(0, 0.5) -- le bas de l'étiquette au-dessus de la tête (translate(-50%, -100%))
	gui.StudsOffsetWorldSpace = Vector3.new(0, 3.4, 0)
	gui.MaxDistance = 1e4
	gui.ResetOnSpawn = false
	gui.Active = true
	local col = Instance.new("Frame")
	col.Name = "Pile"
	col.BackgroundTransparency = 1
	col.Size = UDim2.fromScale(1, 1)
	col.Parent = gui
	local l = Blocky.list(col, 4, false, Enum.HorizontalAlignment.Center)
	l.VerticalAlignment = Enum.VerticalAlignment.Bottom
	local scale = Instance.new("UIScale")
	scale.Parent = col

	local panel = Instance.new("Frame")
	panel.Name = "Panneau"
	panel.BackgroundColor3 = Color3.new(1, 1, 1)
	panel.BorderSizePixel = 0
	panel.AutomaticSize = Enum.AutomaticSize.XY
	panel.Size = UDim2.new()
	panel.LayoutOrder = 2
	Blocky.corner(panel, 14)
	local grad = Instance.new("UIGradient")
	grad.Rotation = 90
	grad.Parent = panel
	local edge = Blocky.border(panel, 3, Color3.new(1, 1, 1), 0.34)
	local pad = Instance.new("UIPadding")
	pad.PaddingTop, pad.PaddingBottom = UDim.new(0, 5 + 3), UDim.new(0, 6 + 3)
	pad.PaddingLeft, pad.PaddingRight = UDim.new(0, 14 + 3), UDim.new(0, 14 + 3)
	pad.Parent = panel
	Blocky.list(panel, 1, false, Enum.HorizontalAlignment.Center)
	local name = Blocky.text(panel, { text = "", px = 17, kind = "display", stroke = 3, shadow = 2, size = UDim2.fromOffset(0, 20), auto = Enum.AutomaticSize.X, order = 1 })
	local sub = Blocky.text(panel, { text = "", px = 11, color = C.gold, shadow = 1, size = UDim2.fromOffset(0, 14), auto = Enum.AutomaticSize.X, order = 2 })
	local rdy = Blocky.text(panel, { text = "", px = 12, color = C.muted, size = UDim2.fromOffset(0, 15), auto = Enum.AutomaticSize.X, order = 3 })
	panel.Parent = col

	local kick = Button.new(col, {
		text = "✕ " .. Lang.t("lb_kick"),
		variant = "danger",
		m = Button.M.small,
		order = 1,
		name = "Expulser",
		onClick = function()
			if kickFn then
				kickFn(uid)
			end
		end,
	})
	gui.Parent = folder
	return { gui = gui, grad = grad, edge = edge, name = name, sub = sub, rdy = rdy, kick = kick, scale = scale }
end

function Tags.init(kick: (number) -> ())
	kickFn = kick
	local f = Instance.new("Folder")
	f.Name = "EtiquettesSalon"
	f.Parent = me:WaitForChild("PlayerGui")
	folder = f
	-- les personnages arrivent après l'état du groupe : on rattache les étiquettes à leur tête
	task.spawn(function()
		while true do
			task.wait(1)
			if shown and last then
				Tags.update(last)
			end
		end
	end)
end

function Tags.visible(on: boolean)
	shown = on
	for _, t in tags do
		t.gui.Enabled = on
	end
end

function Tags.update(state: any)
	last = state
	local keep: { [number]: boolean } = {}
	if state and state.members then
		local isHost = state.leader == me.UserId
		for i, m in state.members do
			keep[m.id] = true
			local t = tags[m.id] or make(m.id)
			tags[m.id] = t
			local p = Players:GetPlayerByUserId(m.id)
			local char = p and p.Character
			local head = if char then char:FindFirstChild("Head") else nil;
			(t.gui :: any).Adornee = head
			t.gui.Enabled = shown and t.gui.Adornee ~= nil
			t.name.Text = (if m.id == state.leader then "👑 " else "") .. m.name
			t.sub.Text = Lang.t("lb_level", m.level or 1, m.title or "")
			t.rdy.Text = Lang.t(if m.ready then "lb_tag_ready" else "lb_tag_wait")
			Blocky.setColor(t.rdy, if m.ready then Color3.new(1, 1, 1) else C.muted)
			if m.ready then
				t.grad.Color = ColorSequence.new(Color3.fromHex("#2fd36a"), Color3.fromHex("#118a3c"))
				t.grad.Transparency = NumberSequence.new(0)
			else
				t.grad.Color = ColorSequence.new(C.p1, C.p3)
				t.grad.Transparency = NumberSequence.new(0.05, 0.07)
			end
			t.edge.Color = if m.ready then Color3.fromHex("#b4ffc6") elseif m.id == me.UserId then C.gold else Color3.new(1, 1, 1)
			t.edge.Transparency = if m.ready or m.id == me.UserId then 0 else 0.66
			t.kick.holder.Visible = isHost and m.id ~= me.UserId
			t.scale.Scale = if i > 5 then 0.8 else 1
		end
	end
	for uid, t in tags do
		if not keep[uid] then
			t.gui:Destroy()
			tags[uid] = nil
		end
	end
end

return Tags

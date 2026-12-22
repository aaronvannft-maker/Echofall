--!strict
-- « Rejoindre un salon » (écran « join » du web) : panneau étroit centré, code à 5 caractères en grand,
-- erreur éventuelle, Retour et Rejoindre. Mesures du web, téléphone couché (compact) et ordinateur.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local UserInputService = game:GetService("UserInputService")
local Lang = require(ReplicatedStorage.Shared.Lang)
local Blocky = require(script.Parent.Parent.Parent.Ui.Blocky)
local Button = require(script.Parent.Parent.Parent.Ui.BlockyButton)
local Form = require(script.Parent.Parent.Parent.Ui.BlockyForm)

type Ctx = any
local C = Blocky.C
local Join = {}

local METRICS = {
	compact = { h = 298, pad = { 12, 16 }, h2 = 22, h2Stroke = 2, h2Shadow = 3, h2H = 34, ys = { p = 57, input = 104, err = 192, row = 230 }, btn = Button.M.compact },
	normal = { h = 363, pad = { 20, 20 }, h2 = 32, h2Stroke = 3, h2Shadow = 4, h2H = 50, ys = { p = 88, input = 138, err = 229, row = 269 }, btn = Button.M.normal },
}

function Join.build(ctx: Ctx, root: Frame): any
	local M = if ctx.compact then METRICS.compact else METRICS.normal
	local frame = Instance.new("Frame")
	frame.Name = "Rejoindre"
	frame.BackgroundTransparency = 1
	frame.Size = UDim2.fromScale(1, 1)
	frame.Visible = false
	frame.Parent = root

	local veil = Instance.new("Frame")
	veil.BorderSizePixel = 0
	veil.BackgroundColor3 = C.ink
	veil.Size = UDim2.fromScale(1, 1)
	local vg = Instance.new("UIGradient")
	vg.Transparency = NumberSequence.new({ NumberSequenceKeypoint.new(0, 0.95), NumberSequenceKeypoint.new(1, 0.45) })
	pcall(function()
		(vg :: any).Type = Enum.GradientType.Elliptical
	end)
	vg.Parent = veil
	veil.Parent = frame

	local body = Blocky.panel(frame, { size = UDim2.fromOffset(420, M.h), pos = UDim2.fromScale(0.5, 0.5), anchor = Vector2.new(0.5, 0.5), pad = { M.pad[1], M.pad[2], M.pad[1], M.pad[2] }, name = "Panneau" })
	-- titre et filet (.panel h2)
	Blocky.text(body, { text = Lang.t("lb_join_title"), px = M.h2, kind = "display", upper = true, stroke = M.h2Stroke, shadow = M.h2Shadow, xa = Enum.TextXAlignment.Left, size = UDim2.new(1, 0, 0, M.h2H - 8) })
	local rule = Instance.new("Frame")
	rule.BorderSizePixel = 0
	rule.BackgroundColor3 = Color3.new(1, 1, 1)
	rule.BackgroundTransparency = 0.86
	rule.Position = UDim2.fromOffset(0, M.h2H - 3)
	rule.Size = UDim2.new(1, 0, 0, 3)
	rule.Parent = body
	Blocky.text(body, { text = Lang.t("lb_join_help"), px = 16, color = C.muted, xa = Enum.TextXAlignment.Left, pos = UDim2.fromOffset(0, M.ys.p), size = UDim2.new(1, 0, 0, 24) })

	local box, field = Form.input(body, { px = 44, kind = "display", color = C.gold, center = true, upper = true, maxLen = 5, padY = 12, placeholder = "ABCDE" })
	field.Position = UDim2.fromOffset(0, M.ys.input)
	field.Size = UDim2.new(1, 0, 0, 81)
	local err = Blocky.text(body, { text = "", px = 14, color = C.err, shadow = 1, xa = Enum.TextXAlignment.Left, pos = UDim2.fromOffset(0, M.ys.err), size = UDim2.new(1, 0, 0, 17) })

	local row = Blocky.box(body, UDim2.new(1, 0, 0, 47), 0, "Boutons")
	row.Position = UDim2.fromOffset(0, M.ys.row)
	local l = Blocky.list(row, 10, true, Enum.HorizontalAlignment.Right)
	l.VerticalAlignment = Enum.VerticalAlignment.Top
	local busy = false
	local function submit()
		if busy then
			return
		end
		local code = string.upper(box.Text)
		if not string.match(code, "^[%w][%w][%w][%w][%w]$") then
			err.Text = Lang.t("err_code")
			return
		end
		busy = true
		err.Text = ""
		local ok, key = ctx.call("join", code)
		busy = false
		if ok then
			box.Text = ""
			ctx.go("salon")
		else
			err.Text = Lang.t(key or "err_?")
		end
	end
	Button.new(row, {
		text = Lang.t("lb_back"),
		m = M.btn,
		order = 1,
		onClick = function()
			err.Text = ""
			ctx.go("main")
		end,
	})
	Button.new(row, { text = Lang.t("lb_dojoin"), variant = "primary", m = M.btn, order = 2, onClick = submit })
	box.FocusLost:Connect(function(enter: boolean)
		if enter then
			submit()
		end
	end)

	return {
		frame = frame,
		refresh = function(_s: any) end,
		shown = function()
			err.Text = ""
			if not UserInputService.TouchEnabled then
				box:CaptureFocus()
			end
		end,
	}
end

return Join

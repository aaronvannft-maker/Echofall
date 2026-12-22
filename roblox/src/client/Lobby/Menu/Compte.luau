--!nonstrict
-- Écran Compte (« ☁ Compte » du menu du web). Sur le web, un pseudo et un mot de passe sauvegardent
-- la progression ; sur Roblox, elle est liée au compte Roblox et sauvegardée toute seule : l'écran le
-- dit et montre le compte connecté avec un résumé de la progression. Cadre commun : Sheet.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Lang = require(ReplicatedStorage.Shared.Lang)
local Blocky = require(script.Parent.Parent.Parent.Ui.Blocky)
local Locker = require(script.Parent.Parent.Locker)
local Sheet = require(script.Parent.Sheet)

local C = Blocky.C
local Compte = {}

-- carte du compte : avatar Roblox, nom, état de la sauvegarde, niveau et Éclats
local function accountCard(S: any)
	local me = Players.LocalPlayer
	local f = Sheet.box(0, 0, 12, 14)
	f.Size = UDim2.new(1, 0, 0, 0)
	local l = Blocky.list(f, 14, true)
	l.VerticalAlignment = Enum.VerticalAlignment.Center
	local pic = Instance.new("ImageLabel")
	pic.Name = "Avatar"
	pic.BackgroundColor3 = C.deep
	pic.BackgroundTransparency = 0.3
	pic.Size = UDim2.fromOffset(64, 64)
	pic.LayoutOrder = 1
	Blocky.corner(pic, 14)
	Blocky.border(pic, 3, Color3.new(1, 1, 1), 0.35)
	pcall(function()
		pic.Image = Players:GetUserThumbnailAsync(me.UserId, Enum.ThumbnailType.HeadShot, Enum.ThumbnailSize.Size150x150)
	end)
	pic.Parent = f
	local col = Blocky.box(f, UDim2.new(1, -78, 0, 0), 2, "Texte")
	col.AutomaticSize = Enum.AutomaticSize.Y
	Blocky.list(col, 4)
	Blocky.text(col, { text = Sheet.rich(Lang.t("acc_name", me.DisplayName, me.Name), 18), rich = true, px = 16, xa = Enum.TextXAlignment.Left, size = UDim2.new(1, 0, 0, 22), order = 1 })
	Blocky.text(col, { text = Lang.t("acc_saved"), px = 14, color = Color3.fromHex("#7dffb0"), xa = Enum.TextXAlignment.Left, size = UDim2.new(1, 0, 0, 18), order = 2 })
	local prof = Locker.profile()
	if prof then
		local i = prof:info()
		local sum = Lang.t("lb_level", i.level, prof:titleName()) .. string.format(' · <font color="#7ff6ff">◆</font> %d', prof:coins())
		Blocky.text(col, { text = sum, rich = true, px = 14, color = C.muted, xa = Enum.TextXAlignment.Left, size = UDim2.new(1, 0, 0, 18), order = 3 })
	end
	S.add(f, 0, 0)
end

function Compte.build(ctx: any, root: Frame): any
	local S = Sheet.build(ctx, root, {
		name = "Compte",
		title = Lang.t("acc_title"),
		buttons = { { text = Lang.t("lb_back"), onClick = function()
			ctx.back()
		end } },
	})
	return {
		frame = S.frame,
		refresh = function() end,
		shown = function()
			S.clear()
			S.p(Lang.t("acc_p"))
			accountCard(S)
		end,
	}
end

return Compte

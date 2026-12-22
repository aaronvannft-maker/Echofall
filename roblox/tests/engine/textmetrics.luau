-- Largeur et hauteur de quelques textes selon le moteur (TextService), pour caler l'outil de rendu.
local TextService = game:GetService("TextService")
local out = {}
local fonts = {
	fredoka = Font.fromEnum(Enum.Font.FredokaOne),
	londrina = Font.new("rbxassetid://113086061264643", Enum.FontWeight.Heavy),
	londrina4 = Font.new("rbxassetid://113086061264643", Enum.FontWeight.Regular),
}
local texts = { "TON GROUPE", "INVITER DES AMIS", "PKFWC", "Battle royale, classé, arène", "CRÉER UN SALON", "PRÊT", "Hxg" }
for key, f in fonts do
	out[key] = {}
	for _, t in texts do
		local p = Instance.new("GetTextBoundsParams")
		p.Text = t
		p.Font = f
		p.Size = 100
		p.Width = 100000
		local ok, v = pcall(function()
			return TextService:GetTextBoundsAsync(p)
		end)
		out[key][t] = if ok then { math.floor(v.X * 10) / 10, math.floor(v.Y * 10) / 10 } else tostring(v)
	end
end
return game:GetService("HttpService"):JSONEncode(out)

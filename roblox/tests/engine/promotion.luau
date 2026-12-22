-- Dans le vrai moteur : cérémonie de promotion en Argent — six éclats soudés autour du symbole,
-- « PROMOTION », nom du rang, skin exclusif nommé, boutons Équiper et Continuer ; Continuer ferme tout.
local SSS = game:GetService("ServerScriptService")
local HttpService = game:GetService("HttpService")
local out = {}
local ok, err = pcall(function()
	require(SSS.Server.Remotes).event("PromoEquip")
	local Promotion = require(game:GetService("StarterPlayer").StarterPlayerScripts.Client.Match.Hud.Promotion)
	local gui = Instance.new("ScreenGui")
	gui.Parent = game:GetService("StarterGui")
	Promotion.build(gui)
	Promotion.show(2)
	task.wait(2.6)
	local root = gui:FindFirstChild("Promotion")
	out.shown = root ~= nil
	local texts, buttons, shards = {}, {}, 0
	for _, d in root:GetDescendants() do
		if d:IsA("TextButton") and d.Visible then
			table.insert(buttons, d.Text)
		elseif d:IsA("TextLabel") and d.Text ~= "" then
			table.insert(texts, d.Text)
		elseif d:IsA("Frame") and d.Size == UDim2.fromOffset(74, 74) and d.BackgroundTransparency < 0.05 then
			shards += 1
			local p = d.Position
			out.shardOffset = math.floor(math.sqrt(p.X.Offset ^ 2 + p.Y.Offset ^ 2))
		end
	end
	out.texts = texts
	out.buttons = buttons
	out.shards = shards
	for _, d in root:GetDescendants() do
		if d:IsA("TextButton") and d.Text == "Continuer" then
			for _, c in getconnections and getconnections(d.Activated) or {} do
				c:Fire()
			end
		end
	end
	gui:Destroy()
end)
out.ok, out.err = ok, if ok then nil else tostring(err)
return HttpService:JSONEncode(out)

--!strict
-- Grille de cartes du casier et de la boutique (grid-template-columns: repeat(auto-fill, minmax(min, 1fr))) :
-- autant de colonnes que la largeur en tient, chaque rangée aussi haute que sa carte la plus haute (un nom
-- long passe sur deux lignes, comme sur le web). Les vignettes 3D se créent au fil du défilement.
local TextService = game:GetService("TextService")
local Blocky = require(script.Parent.Parent.Parent.Ui.Blocky)
local Card = require(script.Parent.Card)

local CardGrid = {}

export type Metrics = {
	width: number, -- largeur utile de la grille
	min: number, -- largeur minimale d'une carte
	gap: number,
	namePx: number,
	lockPx: number,
	stripH: number, -- bande du nom sur une ligne
	wide: boolean, -- vignettes d'armes (5/3)
	cases: boolean?, -- caisses : icône dessinée et nombre sous le nom
	priceH: number?, -- bande de prix (boutique)
	pricePx: number?,
}

local PAD = 6 -- marge autour des cartes (place pour l'anneau doré de la carte choisie)
local BW = 3 -- bordure d'une carte
-- la police des titres (Londrina Solid) est plus étroite que Fredoka One, mesurée par TextService
local DISPLAY_RATIO = 0.78

local function lines(name: string, px: number, room: number): number
	local w = TextService:GetTextSize(name, Blocky.ts(px), Enum.Font.FredokaOne, Vector2.new(1e4, 1e4)).X * DISPLAY_RATIO
	return if w > room then 2 else 1
end

-- remplit scroll avec une carte par entrée (options de Card.new sans la géométrie) ; rend les poignées
function CardGrid.fill(scroll: ScrollingFrame, entries: { any }, g: Metrics): { Card.Handle }
	local cols = math.max(1, math.floor((g.width + g.gap) / (g.min + g.gap)))
	local cw = math.floor((g.width - (cols - 1) * g.gap) / cols)
	local imgW = cw - 14
	local imgH = if g.wide then math.floor(imgW * 3 / 5) elseif g.cases then math.floor(imgW * 0.74 / 1.45) + 16 else imgW
	local lineH = g.namePx + 2
	local subH = if g.cases then 14 else 0
	local base = imgH + g.stripH + 16 + (g.priceH or 0) + subH
	-- hauteur de chaque rangée
	local rowH: { number } = {}
	local nLines: { number } = {}
	for i, e in entries do
		local n = lines(e.name, g.namePx, cw - 2 * BW - 8)
		nLines[i] = n
		local r = (i - 1) // cols + 1
		rowH[r] = math.max(rowH[r] or 0, base + (n - 1) * lineH)
	end
	local handles: { Card.Handle } = {}
	local y = PAD
	for i, e in entries do
		local r = (i - 1) // cols + 1
		local c = (i - 1) % cols
		if c == 0 and r > 1 then
			y += rowH[r - 1] + g.gap
		end
		local opts = table.clone(e)
		opts.w, opts.h, opts.imgH = cw, rowH[r], imgH
		opts.stripH = g.stripH + (nLines[i] - 1) * lineH
		opts.wrap = nLines[i] > 1
		opts.namePx, opts.lockPx, opts.wide, opts.order = g.namePx, g.lockPx, g.wide, i
		opts.priceH, opts.pricePx, opts.subH = g.priceH, g.pricePx, subH
		local h = Card.new(scroll, opts)
		h.holder.Position = UDim2.fromOffset(PAD + c * (cw + g.gap), y)
		table.insert(handles, h)
	end
	local rows = #rowH
	scroll.CanvasSize = UDim2.fromOffset(0, if rows > 0 then y + rowH[rows] + PAD + 8 else 0)
	scroll.CanvasPosition = Vector2.zero
	return handles
end

-- vignettes 3D des cartes visibles (et d'une rangée de plus de chaque côté)
function CardGrid.loadVisible(scroll: ScrollingFrame, handles: { Card.Handle })
	local y0 = scroll.AbsolutePosition.Y - 200
	local y1 = scroll.AbsolutePosition.Y + scroll.AbsoluteSize.Y + 200
	for _, c in handles do
		local y = c.holder.AbsolutePosition.Y
		if y + c.holder.AbsoluteSize.Y >= y0 and y <= y1 then
			c.load()
		end
	end
end

-- grille vide qui défile verticalement
function CardGrid.scroller(parent: Instance): ScrollingFrame
	local grid = Instance.new("ScrollingFrame")
	grid.Name = "Grille"
	grid.BackgroundTransparency = 1
	grid.BorderSizePixel = 0
	grid.ScrollingDirection = Enum.ScrollingDirection.Y
	grid.CanvasSize = UDim2.new()
	grid.ScrollBarThickness = 4
	grid.ScrollBarImageTransparency = 0.5
	grid.Parent = parent
	return grid
end

return CardGrid

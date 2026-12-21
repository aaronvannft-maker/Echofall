-- Généré par roblox/tools/export-data.mjs depuis src/ranked.js : ne pas modifier à la main.
-- (Les tableaux sont indexés à partir de 1 en Luau ; les IDs restent ceux du web.)
return {
	DEBUT = 3,
	ELO0 = 1000,
	ELO_GAIN = {
		survive = 30,
		surviveMax = 16,
		kill = 6,
		killMax = 10,
		top = { { 1, 45, "Top 1" }, { 10, 22, "Top 10" }, { 15, 13, "Top 15" }, { 20, 6, "Top 20" } },
		minWin = 15,
	},
	TIERS = {
		{ id = 0, name = "Non classé", color = "#9aa3b5", glow = "#5a6276", elo = -1 },
		{ id = 1, name = "Bronze", color = "#e09a5c", glow = "#8a4a22", elo = 0 },
		{ id = 2, name = "Argent", color = "#dfe6f2", glow = "#7a8aa6", elo = 1200 },
		{ id = 3, name = "Diamant", color = "#7af0ff", glow = "#2a8ac8", elo = 1500 },
		{ id = 4, name = "ECHOMASTER", color = "#ff5ea8", glow = "#9a2aff", elo = 1800 },
	},
}

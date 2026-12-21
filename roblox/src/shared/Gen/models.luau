--!strict
-- Généré par roblox/tools/export-models.mjs depuis public/models : ne pas modifier à la main.
-- Pour chaque modèle : taille (m), empreinte du fichier envoyé, parties { nom, couleur, texturée, centre (m), taille (m) }.
export type Part = { name: string, color: string, tex: boolean, glow: boolean, c: { number }, s: { number } }
export type Model = { file: string, hash: string, size: { number }, parts: { Part } }
local M: { [string]: Model } = {
	["arch_5_5"] = { file = "arch_5_5", hash = "23f258490343", size = { 18.0348, 8.098, 4.4513 }, parts = {
		{ name = "tint", color = "#ffffff", tex = false, glow = false, c = { 0, 3.349, 0.0623 }, s = { 18.0348, 8.098, 4.4513 } },
	} },
	["arch_6"] = { file = "arch_6", hash = "b0d2ca17b3d0", size = { 19.0348, 8.638, 4.4513 }, parts = {
		{ name = "tint", color = "#ffffff", tex = false, glow = false, c = { 0, 3.619, 0.0623 }, s = { 19.0348, 8.638, 4.4513 } },
	} },
	["arch_6_5"] = { file = "arch_6_5", hash = "0ea312d5979b", size = { 20.0348, 9.178, 4.4513 }, parts = {
		{ name = "tint", color = "#ffffff", tex = false, glow = false, c = { 0, 3.889, 0.0623 }, s = { 20.0348, 9.178, 4.4513 } },
	} },
	["arch_7"] = { file = "arch_7", hash = "44bebc1a9f8d", size = { 21.0348, 9.718, 4.4513 }, parts = {
		{ name = "tint", color = "#ffffff", tex = false, glow = false, c = { 0, 4.159, 0.0623 }, s = { 21.0348, 9.718, 4.4513 } },
	} },
	["arch_7_5"] = { file = "arch_7_5", hash = "d06551685d09", size = { 22.0348, 10.258, 4.4513 }, parts = {
		{ name = "tint", color = "#ffffff", tex = false, glow = false, c = { 0, 4.429, 0.0623 }, s = { 22.0348, 10.258, 4.4513 } },
	} },
	["barrel"] = { file = "barrel", hash = "7a4db16df2c6", size = { 0.2, 0.25, 0.1732 }, parts = {
		{ name = "metalRed", color = "#ffd07c", tex = false, glow = false, c = { 0, 0.125, 0 }, s = { 0.2, 0.25, 0.1732 } },
		{ name = "metal", color = "#edf0f5", tex = false, glow = false, c = { 0, 0.1625, 0 }, s = { 0.2, 0.175, 0.1732 } },
	} },
	["barrels"] = { file = "barrels", hash = "4db508117714", size = { 0.55, 0.35, 0.4964 }, parts = {
		{ name = "metalRed", color = "#ffd07c", tex = false, glow = false, c = { 0, 0.225, 0 }, s = { 0.45, 0.25, 0.3964 } },
		{ name = "metal", color = "#edf0f5", tex = false, glow = false, c = { 0, 0.175, 0 }, s = { 0.55, 0.35, 0.4964 } },
		{ name = "metalDark", color = "#d6dbe4", tex = false, glow = false, c = { 0, 0.05, 0 }, s = { 0.55, 0.1, 0.4964 } },
	} },
	["barrels_snow"] = { file = "barrels_snow", hash = "bf0ba7b143d3", size = { 0.55, 0.35, 0.4964 }, parts = {
		{ name = "metalRed", color = "#ffd07c", tex = false, glow = false, c = { 0, 0.225, 0 }, s = { 0.45, 0.25, 0.3964 } },
		{ name = "snow:metalRed", color = "#ffd07c", tex = false, glow = false, c = { 0, 0.35, 0 }, s = { 0.45, 0, 0.3964 } },
		{ name = "metal", color = "#edf0f5", tex = false, glow = false, c = { 0, 0.1375, 0 }, s = { 0.45, 0.275, 0.4964 } },
		{ name = "snow:metal", color = "#edf0f5", tex = false, glow = false, c = { 0, 0.225, 0 }, s = { 0.55, 0.25, 0.4964 } },
		{ name = "metalDark", color = "#d6dbe4", tex = false, glow = false, c = { 0, 0.05, 0 }, s = { 0.55, 0.1, 0.4964 } },
	} },
	["blaster_b"] = { file = "blaster_b", hash = "7e7ac3e72122", size = { 0.155, 0.3105, 0.4201 }, parts = {
		{ name = "colormap", color = "#ffffff", tex = true, glow = false, c = { 0, 0.1552, 0 }, s = { 0.155, 0.3105, 0.4201 } },
	} },
	["blaster_d"] = { file = "blaster_d", hash = "5c56941dd54e", size = { 0.165, 0.3719, 0.9079 }, parts = {
		{ name = "colormap", color = "#ffffff", tex = true, glow = false, c = { 0, 0.186, 0 }, s = { 0.165, 0.3719, 0.9079 } },
	} },
	["blaster_e"] = { file = "blaster_e", hash = "27de42b4d2f2", size = { 0.1665, 0.405, 1.39 }, parts = {
		{ name = "colormap", color = "#ffffff", tex = true, glow = false, c = { 0, 0.2025, 0 }, s = { 0.1665, 0.405, 1.39 } },
	} },
	["blaster_f"] = { file = "blaster_f", hash = "84ed22c977c8", size = { 0.17, 0.445, 1.31 }, parts = {
		{ name = "colormap", color = "#ffffff", tex = true, glow = false, c = { 0, 0.2225, 0 }, s = { 0.17, 0.445, 1.31 } },
	} },
	["blaster_h"] = { file = "blaster_h", hash = "a910e00bcd6a", size = { 0.165, 0.2745, 0.648 }, parts = {
		{ name = "colormap", color = "#ffffff", tex = true, glow = false, c = { 0, 0.1373, 0 }, s = { 0.165, 0.2745, 0.648 } },
	} },
	["blaster_i"] = { file = "blaster_i", hash = "3d5398529161", size = { 0.165, 0.32, 0.52 }, parts = {
		{ name = "colormap", color = "#ffffff", tex = true, glow = false, c = { 0, 0.16, 0 }, s = { 0.165, 0.32, 0.52 } },
	} },
	["blaster_j"] = { file = "blaster_j", hash = "1b849aa9706a", size = { 0.155, 0.3619, 0.61 }, parts = {
		{ name = "colormap", color = "#ffffff", tex = true, glow = false, c = { 0, 0.1809, 0 }, s = { 0.155, 0.3619, 0.61 } },
	} },
	["blaster_m"] = { file = "blaster_m", hash = "420cd51d9ced", size = { 0.165, 0.3374, 0.6201 }, parts = {
		{ name = "colormap", color = "#ffffff", tex = true, glow = false, c = { 0, 0.1687, 0 }, s = { 0.165, 0.3374, 0.6201 } },
	} },
	["blaster_p"] = { file = "blaster_p", hash = "7067938a3af0", size = { 0.16, 0.3709, 0.8621 }, parts = {
		{ name = "colormap", color = "#ffffff", tex = true, glow = false, c = { 0, 0.1854, 0 }, s = { 0.16, 0.3709, 0.8621 } },
	} },
	["blaster_q"] = { file = "blaster_q", hash = "0029135f6aa7", size = { 0.17, 0.3238, 0.7104 }, parts = {
		{ name = "colormap", color = "#ffffff", tex = true, glow = false, c = { 0, 0.1619, 0 }, s = { 0.17, 0.3238, 0.7104 } },
	} },
	["bush"] = { file = "bush", hash = "863017a5cb96", size = { 0.396, 0.2444, 0.396 }, parts = {
		{ name = "grass", color = "#73eddd", tex = false, glow = false, c = { 0, 0.1222, 0 }, s = { 0.396, 0.2444, 0.396 } },
	} },
	["bush_large"] = { file = "bush_large", hash = "6c8b43fe2998", size = { 0.3743, 0.2429, 0.3357 }, parts = {
		{ name = "grass", color = "#73eddd", tex = false, glow = false, c = { 0, 0.1215, 0 }, s = { 0.3743, 0.2429, 0.3357 } },
	} },
	["bush_large_snow"] = { file = "bush_large_snow", hash = "5b4e6b3b7208", size = { 0.3743, 0.2429, 0.3357 }, parts = {
		{ name = "grass", color = "#73eddd", tex = false, glow = false, c = { 0, 0.1215, 0 }, s = { 0.3743, 0.2429, 0.3357 } },
		{ name = "snow:grass", color = "#73eddd", tex = false, glow = false, c = { 0, 0.1215, 0 }, s = { 0.3743, 0.2429, 0.3357 } },
	} },
	["bush_snow"] = { file = "bush_snow", hash = "4e49afb67c7e", size = { 0.396, 0.2444, 0.396 }, parts = {
		{ name = "grass", color = "#73eddd", tex = false, glow = false, c = { 0, 0.1222, 0 }, s = { 0.396, 0.2444, 0.396 } },
		{ name = "snow:grass", color = "#73eddd", tex = false, glow = false, c = { 0, 0.1222, 0 }, s = { 0.396, 0.2444, 0.396 } },
	} },
	["cactus_0"] = { file = "cactus_0", hash = "1160852e5c77", size = { 1.4345, 3.44, 0.8 }, parts = {
		{ name = "c_4e9152", color = "#4e9152", tex = false, glow = false, c = { 0.3172, 1.67, 0 }, s = { 1.4345, 3.44, 0.8 } },
		{ name = "c_7cc276", color = "#7cc276", tex = false, glow = false, c = { 0, 1.5, 0 }, s = { 0.8, 2.9, 0.8 } },
	} },
	["cactus_0f"] = { file = "cactus_0f", hash = "28178aa568b7", size = { 1.4345, 3.4636, 0.8 }, parts = {
		{ name = "c_4e9152", color = "#4e9152", tex = false, glow = false, c = { 0.3172, 1.67, 0 }, s = { 1.4345, 3.44, 0.8 } },
		{ name = "c_7cc276", color = "#7cc276", tex = false, glow = false, c = { 0, 1.5, 0 }, s = { 0.8, 2.9, 0.8 } },
		{ name = "c_ffd27a", color = "#ffd27a", tex = false, glow = false, c = { 0.18, 3.32, 0 }, s = { 0.1871, 0.1871, 0.1871 } },
		{ name = "c_ff7ab0", color = "#ff7ab0", tex = false, glow = false, c = { -0.0896, 3.32, -0.0008 }, s = { 0.1898, 0.1871, 0.4994 } },
	} },
	["cactus_1"] = { file = "cactus_1", hash = "3b65da1554e6", size = { 2.069, 3.44, 0.8 }, parts = {
		{ name = "c_4e9152", color = "#4e9152", tex = false, glow = false, c = { 0, 1.67, 0 }, s = { 2.069, 3.44, 0.8 } },
		{ name = "c_7cc276", color = "#7cc276", tex = false, glow = false, c = { 0, 1.5, 0 }, s = { 0.8, 2.9, 0.8 } },
	} },
	["cactus_1f"] = { file = "cactus_1f", hash = "a79036cc310c", size = { 2.069, 3.4636, 0.8 }, parts = {
		{ name = "c_4e9152", color = "#4e9152", tex = false, glow = false, c = { 0, 1.67, 0 }, s = { 2.069, 3.44, 0.8 } },
		{ name = "c_7cc276", color = "#7cc276", tex = false, glow = false, c = { 0, 1.5, 0 }, s = { 0.8, 2.9, 0.8 } },
		{ name = "c_ffd27a", color = "#ffd27a", tex = false, glow = false, c = { 0.18, 3.32, 0 }, s = { 0.1871, 0.1871, 0.1871 } },
		{ name = "c_ff7ab0", color = "#ff7ab0", tex = false, glow = false, c = { -0.0896, 3.32, -0.0008 }, s = { 0.1898, 0.1871, 0.4994 } },
	} },
	["cactus_2"] = { file = "cactus_2", hash = "fdfb6f2e448e", size = { 1.4345, 3.44, 0.8 }, parts = {
		{ name = "c_5f9e58", color = "#5f9e58", tex = false, glow = false, c = { -0.3172, 1.67, 0 }, s = { 1.4345, 3.44, 0.8 } },
		{ name = "c_7cc276", color = "#7cc276", tex = false, glow = false, c = { 0, 1.5, 0 }, s = { 0.8, 2.9, 0.8 } },
	} },
	["cactus_2f"] = { file = "cactus_2f", hash = "ba792271fd85", size = { 1.4345, 3.4636, 0.8 }, parts = {
		{ name = "c_5f9e58", color = "#5f9e58", tex = false, glow = false, c = { -0.3172, 1.67, 0 }, s = { 1.4345, 3.44, 0.8 } },
		{ name = "c_7cc276", color = "#7cc276", tex = false, glow = false, c = { 0, 1.5, 0 }, s = { 0.8, 2.9, 0.8 } },
		{ name = "c_ffd27a", color = "#ffd27a", tex = false, glow = false, c = { 0.18, 3.32, 0 }, s = { 0.1871, 0.1871, 0.1871 } },
		{ name = "c_ff7ab0", color = "#ff7ab0", tex = false, glow = false, c = { -0.0896, 3.32, -0.0008 }, s = { 0.1898, 0.1871, 0.4994 } },
	} },
	["campfire"] = { file = "campfire", hash = "acdb902a6341", size = { 0.5408, 0.0778, 0.5155 }, parts = {
		{ name = "stone", color = "#ddf2f5", tex = false, glow = false, c = { 0, 0.0389, 0 }, s = { 0.5408, 0.0778, 0.5155 } },
	} },
	["cargo_ship"] = { file = "cargo_ship", hash = "54cfd72e5f1b", size = { 1.5999, 0.8001, 2.45 }, parts = {
		{ name = "metalDark", color = "#d6dbe4", tex = false, glow = false, c = { 0, 0.4001, 0.025 }, s = { 1.5999, 0.8001, 2.4001 } },
		{ name = "dark", color = "#8f949e", tex = false, glow = false, c = { 0, 0.3686, 0 }, s = { 1.5, 0.4628, 2.45 } },
		{ name = "metalRed", color = "#ffd07c", tex = false, glow = false, c = { 0, 0.55, -0.275 }, s = { 1.5999, 0.3, 1.8001 } },
		{ name = "metal", color = "#edf0f5", tex = false, glow = false, c = { 0, 0.3001, 1.225 }, s = { 1.5999, 0.4, 0 } },
	} },
	["chest"] = { file = "chest", hash = "567488ffd467", size = { 1.1793, 0.8986, 0.8237 }, parts = {
		{ name = "DarkWood", color = "#574039", tex = false, glow = false, c = { 0, 0.4493, -0.0205 }, s = { 1.1793, 0.8986, 0.7828 } },
		{ name = "Wood", color = "#705147", tex = false, glow = false, c = { 0, 0.4706, -0.0263 }, s = { 1.1256, 0.8174, 0.7387 } },
		{ name = "Metal", color = "#464255", tex = false, glow = false, c = { 0.0074, 0.4886, 0.3683 }, s = { 0.1222, 0.1699, 0.0871 } },
	} },
	["column"] = { file = "column", hash = "296abed97bb6", size = { 0.3, 1, 0.3 }, parts = {
		{ name = "stoneDark", color = "#ccdbde", tex = false, glow = false, c = { 0, 0.58, 0 }, s = { 0.3, 0.84, 0.3 } },
		{ name = "stone", color = "#ddf2f5", tex = false, glow = false, c = { 0, 0.5, 0 }, s = { 0.3, 1, 0.3 } },
		{ name = "_defaultMat", color = "#ffffff", tex = false, glow = false, c = { 0, 0.8, 0 }, s = { 0.22, 0, 0.22 } },
	} },
	["column_broken"] = { file = "column_broken", hash = "2b84aac1d555", size = { 0.3, 0.7, 0.3 }, parts = {
		{ name = "stoneDark", color = "#ccdbde", tex = false, glow = false, c = { 0, 0.43, 0 }, s = { 0.3, 0.54, 0.3 } },
		{ name = "stone", color = "#ddf2f5", tex = false, glow = false, c = { 0, 0.35, 0 }, s = { 0.3, 0.7, 0.3 } },
	} },
	["crate"] = { file = "crate", hash = "f14a2646857e", size = { 0.5495, 0.37, 1 }, parts = {
		{ name = "colormap", color = "#ffffff", tex = true, glow = false, c = { 0, 0.185, 0 }, s = { 0.5495, 0.37, 1 } },
	} },
	["crystal"] = { file = "crystal", hash = "9a79b0d4c39f", size = { 1.4759, 1.6546, 1.4819 }, parts = {
		{ name = "Atlas", color = "#ffffff", tex = true, glow = false, c = { 0, 0.8273, 0 }, s = { 1.4759, 1.6546, 1.4819 } },
	} },
	["crystal_rock"] = { file = "crystal_rock", hash = "7334016e53c3", size = { 0.8339, 0.541, 0.9193 }, parts = {
		{ name = "rockTrack", color = "#fdc9b3", tex = false, glow = false, c = { 0, 0.25, 0 }, s = { 0.8339, 0.5, 0.9193 } },
		{ name = "rock", color = "#f5bea7", tex = false, glow = false, c = { 0.0023, 0.3361, 0.0055 }, s = { 0.7291, 0.3278, 0.8122 } },
		{ name = "crystal", color = "#78f1ca", tex = false, glow = false, c = { -0.0406, 0.3251, -0.0257 }, s = { 0.6253, 0.4316, 0.7755 } },
	} },
	["crystal_rock_snow"] = { file = "crystal_rock_snow", hash = "78b9106a6fd9", size = { 0.8339, 0.541, 0.9193 }, parts = {
		{ name = "rockTrack", color = "#fdc9b3", tex = false, glow = false, c = { 0, 0.25, 0 }, s = { 0.8339, 0.5, 0.9193 } },
		{ name = "snow:rockTrack", color = "#fdc9b3", tex = false, glow = false, c = { 0.1291, 0.0516, 0.0556 }, s = { 0.5756, 0.1033, 0.8081 } },
		{ name = "snow:rock", color = "#f5bea7", tex = false, glow = false, c = { 0.0023, 0.3361, 0.0055 }, s = { 0.7291, 0.3278, 0.8122 } },
		{ name = "crystal", color = "#78f1ca", tex = false, glow = false, c = { -0.0406, 0.3251, -0.0257 }, s = { 0.6253, 0.4316, 0.7755 } },
		{ name = "snow:crystal", color = "#78f1ca", tex = false, glow = false, c = { -0.0422, 0.3492, -0.0301 }, s = { 0.612, 0.3835, 0.7668 } },
	} },
	["fence"] = { file = "fence", hash = "3f2087806d06", size = { 1, 0.345, 0.0699 }, parts = {
		{ name = "wood", color = "#ffc5a7", tex = false, glow = false, c = { 0, 0.1725, 0 }, s = { 1, 0.345, 0.0699 } },
		{ name = "woodDark", color = "#e3af94", tex = false, glow = false, c = { 0, 0.1725, 0 }, s = { 0.86, 0.2208, 0.0259 } },
	} },
	["fence_snow"] = { file = "fence_snow", hash = "9818dc846c38", size = { 1, 0.345, 0.0699 }, parts = {
		{ name = "wood", color = "#ffc5a7", tex = false, glow = false, c = { 0, 0.1725, 0 }, s = { 1, 0.345, 0.0699 } },
		{ name = "snow:wood", color = "#ffc5a7", tex = false, glow = false, c = { 0, 0.2346, 0 }, s = { 1, 0.2208, 0.0699 } },
		{ name = "woodDark", color = "#e3af94", tex = false, glow = false, c = { 0, 0.1725, 0 }, s = { 0.86, 0.2208, 0.0259 } },
	} },
	["flower_red"] = { file = "flower_red", hash = "49684948c305", size = { 0.1591, 0.2925, 0.1811 }, parts = {
		{ name = "grass", color = "#73eddd", tex = false, glow = false, c = { 0, 0.0912, 0 }, s = { 0.1591, 0.1825, 0.1811 } },
		{ name = "colorRed", color = "#f19398", tex = false, glow = false, c = { 0.0295, 0.2375, 0 }, s = { 0.082, 0.11, 0.082 } },
	} },
	["fountain"] = { file = "fountain", hash = "bfa7d47f590e", size = { 4.2, 2.6, 4.2 }, parts = {
		{ name = "g_9ff6ff", color = "#9ff6ff", tex = false, glow = true, c = { 0, 1.3, 0 }, s = { 0.9, 2.6, 0.9 } },
		{ name = "g_6ad8f0", color = "#6ad8f0", tex = false, glow = true, c = { 0, 0.02, 0 }, s = { 4.2, 0, 4.2 } },
	} },
	["generator"] = { file = "generator", hash = "047396807393", size = { 0.7, 0.4, 0.525 }, parts = {
		{ name = "dark", color = "#8f949e", tex = false, glow = false, c = { 0, 0.175, -0.0875 }, s = { 0.7, 0.3501, 0.3501 } },
		{ name = "metalDark", color = "#d6dbe4", tex = false, glow = false, c = { 0.05, 0.1375, 0.0625 }, s = { 0.5, 0.275, 0.4 } },
		{ name = "metalRed", color = "#ffd07c", tex = false, glow = false, c = { 0.05, 0.275, 0.0625 }, s = { 0.5, 0.25, 0.4 } },
		{ name = "metal", color = "#edf0f5", tex = false, glow = false, c = { 0.05, 0.3, 0.0625 }, s = { 0.5, 0.1, 0.4 } },
		{ name = "_defaultMat", color = "#ffffff", tex = false, glow = false, c = { 0.05, 0.05, 0.0625 }, s = { 0.4, 0, 0.3 } },
	} },
	["grenade"] = { file = "grenade", hash = "864059658872", size = { 0.1689, 0.2377, 0.1599 }, parts = {
		{ name = "colormap", color = "#ffffff", tex = true, glow = false, c = { 0, 0.1189, 0 }, s = { 0.1689, 0.2377, 0.1599 } },
	} },
	["gun_aiguille"] = { file = "gun_aiguille", hash = "870b219c6b56", size = { 0.1165, 0.4023, 0.4631 }, parts = {
		{ name = "steel", color = "#c4c4c4", tex = false, glow = false, c = { 0, 0.0347, -0.0951 }, s = { 0.0977, 0.2144, 0.4165 } },
		{ name = "dark", color = "#16171b", tex = false, glow = false, c = { 0, -0.0158, -0.0991 }, s = { 0.1165, 0.3455, 0.4097 } },
		{ name = "poly", color = "#2b2d33", tex = false, glow = false, c = { 0, -0.0915, -0.0654 }, s = { 0.1052, 0.3077, 0.4492 } },
		{ name = "glow", color = "#ffffff", tex = false, glow = true, c = { 0, 0.0321, -0.0884 }, s = { 0.0992, 0.0111, 0.2653 } },
	} },
	["gun_bullpup"] = { file = "gun_bullpup", hash = "5b52d8ed4900", size = { 0.0757, 0.3432, 0.7595 }, parts = {
		{ name = "steel", color = "#c4c4c4", tex = false, glow = false, c = { 0, 0.012, -0.1838 }, s = { 0.0363, 0.0862, 0.3634 } },
		{ name = "od", color = "#596046", tex = false, glow = false, c = { 0, 0.0285, 0.0854 }, s = { 0.0678, 0.1732, 0.5909 } },
		{ name = "dark", color = "#16171b", tex = false, glow = false, c = { 0.0004, 0.0055, 0.1018 }, s = { 0.0757, 0.3432, 0.5843 } },
		{ name = "poly", color = "#2b2d33", tex = false, glow = false, c = { 0, -0.0798, 0.0527 }, s = { 0.0452, 0.1619, 0.1153 } },
		{ name = "glass", color = "#7fc4ff", tex = false, glow = false, c = { 0, 0.1524, 0.018 }, s = { 0.0371, 0.0323, 0.0019 } },
		{ name = "red", color = "#ff3030", tex = false, glow = true, c = { 0, 0.1524, 0.018 }, s = { 0.0052, 0.003, 0.003 } },
		{ name = "glow", color = "#ffffff", tex = false, glow = true, c = { 0, 0.0503, 0.0237 }, s = { 0.0733, 0.0057, 0.3323 } },
	} },
	["gun_eventail"] = { file = "gun_eventail", hash = "a000b21e6b58", size = { 0.0482, 0.1204, 0.7029 }, parts = {
		{ name = "steel", color = "#c4c4c4", tex = false, glow = false, c = { 0, 0.011, -0.1844 }, s = { 0.0381, 0.0653, 0.4496 } },
		{ name = "dark", color = "#16171b", tex = false, glow = false, c = { 0, -0.0191, 0.0277 }, s = { 0.0482, 0.1043, 0.532 } },
		{ name = "red", color = "#ff3030", tex = false, glow = true, c = { 0, 0.0449, -0.4006 }, s = { 0.0067, 0.004, 0.004 } },
		{ name = "wood", color = "#7a4a2a", tex = false, glow = false, c = { 0, -0.0172, 0.0169 }, s = { 0.0471, 0.1126, 0.5354 } },
		{ name = "glow", color = "#ffffff", tex = false, glow = true, c = { 0, 0.0218, -0.033 }, s = { 0.0408, 0.004, 0.1056 } },
	} },
	["gun_faucheuse"] = { file = "gun_faucheuse", hash = "45d6594bdcdf", size = { 0.1063, 0.2517, 0.9541 }, parts = {
		{ name = "steel", color = "#c4c4c4", tex = false, glow = false, c = { 0, 0.0318, -0.2512 }, s = { 0.0607, 0.1169, 0.748 } },
		{ name = "dark", color = "#16171b", tex = false, glow = false, c = { -0.0166, 0.013, -0.0479 }, s = { 0.1063, 0.1852, 0.7535 } },
		{ name = "od", color = "#596046", tex = false, glow = false, c = { -0.0166, -0.071, -0.0528 }, s = { 0.1035, 0.134, 0.1056 } },
		{ name = "poly", color = "#2b2d33", tex = false, glow = false, c = { 0, 0.006, -0.0279 }, s = { 0.058, 0.2154, 0.6911 } },
		{ name = "glow", color = "#ffffff", tex = false, glow = true, c = { 0, 0.052, -0.0325 }, s = { 0.064, 0.0065, 0.2598 } },
	} },
	["gun_lancier"] = { file = "gun_lancier", hash = "fd39ea9d7f73", size = { 0.1327, 0.2408, 1.0758 }, parts = {
		{ name = "steel", color = "#c4c4c4", tex = false, glow = false, c = { 0.0212, 0.0501, -0.3037 }, s = { 0.1327, 0.1639, 0.7762 } },
		{ name = "poly", color = "#2b2d33", tex = false, glow = false, c = { 0, -0.027, 0.0505 }, s = { 0.0602, 0.1573, 0.6435 } },
		{ name = "dark", color = "#16171b", tex = false, glow = false, c = { 0.0087, 0.0262, -0.1468 }, s = { 0.0806, 0.2178, 1.0614 } },
		{ name = "glass", color = "#7fc4ff", tex = false, glow = false, c = { 0, 0.1055, -0.1683 }, s = { 0.0826, 0.0486, 0.0025 } },
		{ name = "glow", color = "#ffffff", tex = false, glow = true, c = { 0, 0.0198, -0.0717 }, s = { 0.0637, 0.0059, 0.2784 } },
	} },
	["gun_orage"] = { file = "gun_orage", hash = "95558d7c8e22", size = { 0.1953, 0.2394, 0.7004 }, parts = {
		{ name = "steel", color = "#c4c4c4", tex = false, glow = false, c = { 0, 0.0333, -0.0718 }, s = { 0.1863, 0.1255, 0.6821 } },
		{ name = "dark", color = "#16171b", tex = false, glow = false, c = { 0, 0.0195, -0.1707 }, s = { 0.1953, 0.215, 0.4851 } },
		{ name = "glass", color = "#7fc4ff", tex = false, glow = false, c = { 0, 0.1037, -0.2432 }, s = { 0.0351, 0.0305, 0.0018 } },
		{ name = "red", color = "#ff3030", tex = false, glow = true, c = { 0, 0.1037, -0.2432 }, s = { 0.0049, 0.0029, 0.0029 } },
		{ name = "poly", color = "#2b2d33", tex = false, glow = false, c = { 0, -0.0225, -0.0073 }, s = { 0.061, 0.1797, 0.5889 } },
		{ name = "glow", color = "#ffffff", tex = false, glow = true, c = { 0, 0.0296, 0.0179 }, s = { 0.0647, 0.0054, 0.1256 } },
	} },
	["gun_refracteur"] = { file = "gun_refracteur", hash = "6f0494137690", size = { 0.0647, 0.2412, 0.7113 }, parts = {
		{ name = "steel", color = "#c4c4c4", tex = false, glow = false, c = { 0, 0.0115, -0.1832 }, s = { 0.0559, 0.0806, 0.3712 } },
		{ name = "white", color = "#d9dde6", tex = false, glow = false, c = { 0, 0.0066, 0.0349 }, s = { 0.0597, 0.1382, 0.5294 } },
		{ name = "dark", color = "#16171b", tex = false, glow = false, c = { 0, 0.0106, -0.0527 }, s = { 0.0627, 0.2412, 0.2473 } },
		{ name = "cell", color = "#4fe6ff", tex = false, glow = true, c = { 0, 0.0351, -0.1751 }, s = { 0.0647, 0.0386, 0.4731 } },
		{ name = "glass", color = "#7fc4ff", tex = false, glow = false, c = { 0, 0.1084, -0.0272 }, s = { 0.0343, 0.0299, 0.0018 } },
		{ name = "red", color = "#ff3030", tex = false, glow = true, c = { 0, 0.1084, -0.0272 }, s = { 0.0048, 0.0028, 0.0028 } },
		{ name = "glow", color = "#ffffff", tex = false, glow = true, c = { 0, 0.0536, -0.0527 }, s = { 0.0633, 0.0053, 0.2107 } },
	} },
	["gun_ruche"] = { file = "gun_ruche", hash = "35b9b4f2a38d", size = { 0.0708, 0.2687, 0.55 }, parts = {
		{ name = "steel", color = "#c4c4c4", tex = false, glow = false, c = { 0, 0.0152, -0.0417 }, s = { 0.0482, 0.085, 0.5333 } },
		{ name = "dark", color = "#16171b", tex = false, glow = false, c = { 0, -0.0223, -0.0833 }, s = { 0.0708, 0.2687, 0.3083 } },
		{ name = "poly", color = "#2b2d33", tex = false, glow = false, c = { 0, -0.0463, -0.0042 }, s = { 0.051, 0.2093, 0.4917 } },
		{ name = "glass", color = "#7fc4ff", tex = false, glow = false, c = { 0, 0.0904, -0.0258 }, s = { 0.0326, 0.0283, 0.0017 } },
		{ name = "red", color = "#ff3030", tex = false, glow = true, c = { 0, 0.0904, -0.0258 }, s = { 0.0045, 0.0027, 0.0027 } },
		{ name = "glow", color = "#ffffff", tex = false, glow = true, c = { 0, 0.0058, -0.0542 }, s = { 0.0524, 0.005, 0.1917 } },
	} },
	["gun_strate"] = { file = "gun_strate", hash = "0bf234b4120a", size = { 0.0819, 0.291, 0.7527 }, parts = {
		{ name = "steel", color = "#c4c4c4", tex = false, glow = false, c = { 0.0056, 0.0187, -0.1376 }, s = { 0.0624, 0.0938, 0.7312 } },
		{ name = "dark", color = "#16171b", tex = false, glow = false, c = { 0, -0.0238, -0.1226 }, s = { 0.081, 0.291, 0.7441 } },
		{ name = "poly", color = "#2b2d33", tex = false, glow = false, c = { 0, -0.0457, -0.0653 }, s = { 0.0819, 0.2344, 0.6092 } },
		{ name = "glass", color = "#7fc4ff", tex = false, glow = false, c = { 0, 0.0994, -0.0267 }, s = { 0.0336, 0.0292, 0.0017 } },
		{ name = "red", color = "#ff3030", tex = false, glow = true, c = { 0, 0.0994, -0.0267 }, s = { 0.0047, 0.0028, 0.0028 } },
		{ name = "glow", color = "#ffffff", tex = false, glow = true, c = { 0, 0.0318, -0.0172 }, s = { 0.0488, 0.0052, 0.1376 } },
	} },
	["gun_tonnerre"] = { file = "gun_tonnerre", hash = "6b52bf53d896", size = { 0.1147, 0.3991, 0.5326 }, parts = {
		{ name = "steel", color = "#c4c4c4", tex = false, glow = false, c = { 0, -0.0432, -0.1182 }, s = { 0.1043, 0.3823, 0.5303 } },
		{ name = "dark", color = "#16171b", tex = false, glow = false, c = { 0, -0.0091, -0.1243 }, s = { 0.1147, 0.3479, 0.5227 } },
		{ name = "wood", color = "#7a4a2a", tex = false, glow = false, c = { 0, -0.1073, 0.0575 }, s = { 0.1108, 0.1725, 0.104 } },
		{ name = "red", color = "#ff3030", tex = false, glow = true, c = { 0, 0.162, -0.2683 }, s = { 0.0212, 0.0058, 0.0077 } },
		{ name = "glow", color = "#ffffff", tex = false, glow = true, c = { 0, 0.0316, -0.0958 }, s = { 0.0991, 0.0096, 0.2683 } },
	} },
	["gun_vigie"] = { file = "gun_vigie", hash = "f70c419a2874", size = { 0.0978, 0.3078, 1.0968 }, parts = {
		{ name = "steel", color = "#c4c4c4", tex = false, glow = false, c = { 0.0006, 0.0568, -0.2422 }, s = { 0.0899, 0.1835, 1.0701 } },
		{ name = "dark", color = "#16171b", tex = false, glow = false, c = { 0.0001, -0.0024, -0.1038 }, s = { 0.0961, 0.3078, 0.8465 } },
		{ name = "tan", color = "#9a8360", tex = false, glow = false, c = { 0, -0.0299, -0.1128 }, s = { 0.0978, 0.237, 0.8393 } },
		{ name = "glass", color = "#7fc4ff", tex = false, glow = false, c = { 0, 0.1225, -0.1592 }, s = { 0.0811, 0.0477, 0.0032 } },
		{ name = "glow", color = "#ffffff", tex = false, glow = true, c = { 0, 0.0394, -0.0213 }, s = { 0.0605, 0.0064, 0.1704 } },
	} },
	["helipad"] = { file = "helipad", hash = "722e9975a18c", size = { 6, 0.002, 6 }, parts = {
		{ name = "g_ffe08a", color = "#ffe08a", tex = false, glow = true, c = { 0, 0.01, 0 }, s = { 6, 0, 6 } },
		{ name = "g_f4f0ff", color = "#f4f0ff", tex = false, glow = true, c = { 0, 0.012, 0 }, s = { 2.12, 0, 2.6 } },
	} },
	["igloo"] = { file = "igloo", hash = "e3d208b9f6e6", size = { 4.6, 2.3, 5.2623 }, parts = {
		{ name = "c_eef4ff", color = "#eef4ff", tex = false, glow = false, c = { 0, 1.05, 0 }, s = { 4.6, 2.3, 4.4847 } },
		{ name = "c_c8d8ee", color = "#c8d8ee", tex = false, glow = false, c = { 0, 1.3317, 0 }, s = { 4.4426, 1.3289, 4.4426 } },
		{ name = "c_e6eefc", color = "#e6eefc", tex = false, glow = false, c = { 0, 0.325, -2.2 }, s = { 1.7, 0.85, 1.6 } },
		{ name = "c_2a3458", color = "#2a3458", tex = false, glow = false, c = { 0, 0.23, -3.02 }, s = { 1.24, 0.62, 0 } },
	} },
	["lamp"] = { file = "lamp", hash = "73685603ca8a", size = { 1.1539, 4.41, 0.32 }, parts = {
		{ name = "c_4a4560", color = "#4a4560", tex = false, glow = false, c = { 0.373, 2.205, 0 }, s = { 0.9539, 4.41, 0.24 } },
		{ name = "g_fff2c0", color = "#fff2c0", tex = false, glow = true, c = { 0.8, 4.24, 0 }, s = { 0.5, 0.14, 0.32 } },
	} },
	["log"] = { file = "log", hash = "6b007c5be3dc", size = { 1, 0.4167, 0.5493 }, parts = {
		{ name = "woodBark", color = "#f2be9e", tex = false, glow = false, c = { 0, 0.2083, 0 }, s = { 1, 0.4167, 0.5493 } },
		{ name = "woodInner", color = "#fbedde", tex = false, glow = false, c = { 0, 0.1725, -0.0219 }, s = { 1, 0.245, 0.245 } },
	} },
	["log_snow"] = { file = "log_snow", hash = "a0e4603897dd", size = { 1, 0.4167, 0.5493 }, parts = {
		{ name = "woodBark", color = "#f2be9e", tex = false, glow = false, c = { 0, 0.2083, 0 }, s = { 1, 0.4167, 0.5493 } },
		{ name = "snow:woodBark", color = "#f2be9e", tex = false, glow = false, c = { 0, 0.2946, 0 }, s = { 1, 0.2442, 0.5493 } },
		{ name = "woodInner", color = "#fbedde", tex = false, glow = false, c = { 0, 0.1725, -0.0219 }, s = { 1, 0.245, 0.245 } },
		{ name = "snow:woodInner", color = "#fbedde", tex = false, glow = false, c = { 0, 0.0592, -0.0219 }, s = { 1, 0.0184, 0.245 } },
	} },
	["mushroom_red"] = { file = "mushroom_red", hash = "bb81eb53f4f5", size = { 0.1235, 0.2505, 0.1426 }, parts = {
		{ name = "colorRed", color = "#f19398", tex = false, glow = false, c = { 0, 0.2234, 0 }, s = { 0.1235, 0.0543, 0.1426 } },
		{ name = "_defaultMat", color = "#ffffff", tex = false, glow = false, c = { 0, 0.0981, 0 }, s = { 0.1235, 0.1962, 0.1426 } },
	} },
	["obelisk"] = { file = "obelisk", hash = "9cd8f60bf8b7", size = { 0.307, 0.8754, 0.307 }, parts = {
		{ name = "stoneDark", color = "#ccdbde", tex = false, glow = false, c = { 0, 0.2688, 0 }, s = { 0.261, 0.3491, 0.261 } },
		{ name = "stone", color = "#ddf2f5", tex = false, glow = false, c = { 0, 0.4377, 0 }, s = { 0.307, 0.8754, 0.307 } },
	} },
	["orb"] = { file = "orb", hash = "14850eb5ad32", size = { 1.62, 0.84, 1.62 }, parts = {
		{ name = "tint", color = "#ffffff", tex = false, glow = true, c = { 0, 0, 0 }, s = { 1.62, 0.84, 1.62 } },
	} },
	["rock_large"] = { file = "rock_large", hash = "2d236ad8003e", size = { 0.7849, 0.2597, 1.0155 }, parts = {
		{ name = "dirt", color = "#f2be9e", tex = false, glow = false, c = { 0, 0.1299, 0 }, s = { 0.7849, 0.2597, 1.0155 } },
		{ name = "grass", color = "#73eddd", tex = false, glow = false, c = { 0, 0.2597, 0.0101 }, s = { 0.5416, 0, 0.6805 } },
	} },
	["rock_large_snow"] = { file = "rock_large_snow", hash = "24daf95ffa7a", size = { 0.7849, 0.2597, 1.0155 }, parts = {
		{ name = "dirt", color = "#f2be9e", tex = false, glow = false, c = { 0, 0.1299, 0 }, s = { 0.7849, 0.2597, 1.0155 } },
		{ name = "snow:dirt", color = "#f2be9e", tex = false, glow = false, c = { 0, 0.202, 0 }, s = { 0.7849, 0.1154, 1.0155 } },
		{ name = "snow:grass", color = "#73eddd", tex = false, glow = false, c = { 0, 0.2597, 0.0101 }, s = { 0.5416, 0, 0.6805 } },
	} },
	["rock_small"] = { file = "rock_small", hash = "1c65417b8f05", size = { 0.3608, 0.1912, 0.3608 }, parts = {
		{ name = "grass", color = "#73eddd", tex = false, glow = false, c = { 0.0014, 0.1912, -0.0154 }, s = { 0.1323, 0, 0.1297 } },
		{ name = "dirt", color = "#f2be9e", tex = false, glow = false, c = { 0, 0.0956, 0 }, s = { 0.3608, 0.1912, 0.3608 } },
	} },
	["rock_tall"] = { file = "rock_tall", hash = "f2050462883d", size = { 0.983, 0.9959, 0.6832 }, parts = {
		{ name = "dirt", color = "#f2be9e", tex = false, glow = false, c = { 0, 0.498, 0 }, s = { 0.983, 0.9959, 0.6832 } },
		{ name = "grass", color = "#73eddd", tex = false, glow = false, c = { 0.0291, 0.5439, -0.01 }, s = { 0.81, 0.9041, 0.5305 } },
		{ name = "_defaultMat", color = "#ffffff", tex = false, glow = false, c = { 0, 0, 0 }, s = { 0.983, 0, 0.6832 } },
	} },
	["rock_tall_snow"] = { file = "rock_tall_snow", hash = "457edc849306", size = { 0.983, 0.9959, 0.6832 }, parts = {
		{ name = "dirt", color = "#f2be9e", tex = false, glow = false, c = { 0.0671, 0.498, 0.0521 }, s = { 0.7339, 0.9959, 0.579 } },
		{ name = "snow:dirt", color = "#f2be9e", tex = false, glow = false, c = { 0, 0.1156, -0.0097 }, s = { 0.983, 0.2312, 0.6639 } },
		{ name = "snow:grass", color = "#73eddd", tex = false, glow = false, c = { 0.0291, 0.5439, -0.01 }, s = { 0.81, 0.9041, 0.5305 } },
		{ name = "_defaultMat", color = "#ffffff", tex = false, glow = false, c = { 0, 0, 0 }, s = { 0.983, 0, 0.6832 } },
	} },
	["sedan"] = { file = "sedan", hash = "70c2732d57d3", size = { 1.4999, 1.3, 2.55 }, parts = {
		{ name = "colormap", color = "#ffffff", tex = true, glow = false, c = { 0, 0.65, 0 }, s = { 1.4999, 1.3, 2.55 } },
	} },
	["snowman"] = { file = "snowman", hash = "e09972150d1e", size = { 1.9035, 2.4472, 1.2145 }, parts = {
		{ name = "c_f4f8ff", color = "#f4f8ff", tex = false, glow = false, c = { 0, 1.0031, 0 }, s = { 1.2145, 2.2207, 1.2145 } },
		{ name = "c_ff8a3a", color = "#ff8a3a", tex = false, glow = false, c = { 0, 1.8, -0.36 }, s = { 0.1039, 0.12, 0.32 } },
		{ name = "c_2a2540", color = "#2a2540", tex = false, glow = false, c = { 0, 1.6775, -0.0725 }, s = { 0.6087, 1.325, 0.785 } },
		{ name = "c_ff5e7a", color = "#ff5e7a", tex = false, glow = false, c = { 0, 1.55, 0 }, s = { 0.74, 0.1331, 0.74 } },
		{ name = "c_6b4a32", color = "#6b4a32", tex = false, glow = false, c = { 0, 1.4, 0 }, s = { 1.9035, 0.4557, 0.06 } },
	} },
	["stump"] = { file = "stump", hash = "1354db293f9d", size = { 0.3213, 0.2065, 0.371 }, parts = {
		{ name = "woodBark", color = "#f2be9e", tex = false, glow = false, c = { 0, 0.1032, 0 }, s = { 0.3213, 0.2065, 0.371 } },
		{ name = "woodInner", color = "#fbedde", tex = false, glow = false, c = { 0, 0.1925, 0 }, s = { 0.1863, 0.028, 0.2151 } },
	} },
	["suv"] = { file = "suv", hash = "e0bcc9e0bf8d", size = { 1.4999, 1.2999, 2.7 }, parts = {
		{ name = "colormap", color = "#ffffff", tex = true, glow = false, c = { 0, 0.65, 0 }, s = { 1.4999, 1.2999, 2.7 } },
	} },
	["suv_luxury"] = { file = "suv_luxury", hash = "e5d023499f97", size = { 1.5, 1.3, 2.85 }, parts = {
		{ name = "colormap", color = "#ffffff", tex = true, glow = false, c = { 0, 0.65, 0 }, s = { 1.5, 1.3, 2.85 } },
	} },
	["tent"] = { file = "tent", hash = "89a6caa6e54d", size = { 0.8749, 0.5611, 0.6664 }, parts = {
		{ name = "colorRed", color = "#f19398", tex = false, glow = false, c = { 0, 0.259, 0 }, s = { 0.8181, 0.518, 0.6664 } },
		{ name = "wood", color = "#ffc5a7", tex = false, glow = false, c = { 0, 0.2806, 0.0156 }, s = { 0.8749, 0.5611, 0.5784 } },
	} },
	["tent_snow"] = { file = "tent_snow", hash = "8cedb6020cca", size = { 0.8749, 0.5611, 0.6664 }, parts = {
		{ name = "colorRed", color = "#f19398", tex = false, glow = false, c = { 0, 0.259, 0 }, s = { 0.8181, 0.518, 0.6664 } },
		{ name = "snow:colorRed", color = "#f19398", tex = false, glow = false, c = { 0, 0.2995, 0.015 }, s = { 0.8181, 0.437, 0.6364 } },
		{ name = "wood", color = "#ffc5a7", tex = false, glow = false, c = { 0, 0.2806, 0.0156 }, s = { 0.8749, 0.5611, 0.5784 } },
		{ name = "snow:wood", color = "#ffc5a7", tex = false, glow = false, c = { 0, 0.336, 0.0156 }, s = { 0.8749, 0.4501, 0.5784 } },
	} },
	["tree_autumn"] = { file = "tree_autumn", hash = "61f9c196867b", size = { 0.755, 1.7079, 0.6539 }, parts = {
		{ name = "woodBirch", color = "#fff9f0", tex = false, glow = false, c = { 0, 0.8539, 0 }, s = { 0.755, 1.7079, 0.6539 } },
		{ name = "leafsFall", color = "#ffc78a", tex = false, glow = false, c = { 0, 1.2541, 0 }, s = { 0.755, 0.9075, 0.6539 } },
	} },
	["tree_autumn_snow"] = { file = "tree_autumn_snow", hash = "84f934ecb6b3", size = { 0.755, 1.7079, 0.6539 }, parts = {
		{ name = "woodBirch", color = "#fff9f0", tex = false, glow = false, c = { 0, 0.8539, 0 }, s = { 0.755, 1.7079, 0.6539 } },
		{ name = "snow:woodBirch", color = "#fff9f0", tex = false, glow = false, c = { 0, 0.4777, 0 }, s = { 0.755, 0.9554, 0.6539 } },
		{ name = "leafsFall", color = "#ffc78a", tex = false, glow = false, c = { 0, 1.1504, 0 }, s = { 0.755, 0.7001, 0.6539 } },
		{ name = "snow:leafsFall", color = "#ffc78a", tex = false, glow = false, c = { 0, 1.6042, 0 }, s = { 0.5813, 0.2074, 0.5036 } },
	} },
	["tree_dark"] = { file = "tree_dark", hash = "1efd6029f097", size = { 0.755, 1.7079, 0.6539 }, parts = {
		{ name = "woodBarkDark", color = "#e7b5a3", tex = false, glow = false, c = { 0.0112, 0.4002, -0.0008 }, s = { 0.2667, 0.8004, 0.2717 } },
		{ name = "leafsDark", color = "#72d3d5", tex = false, glow = false, c = { 0, 1.2541, 0 }, s = { 0.755, 0.9075, 0.6539 } },
	} },
	["tree_dark_snow"] = { file = "tree_dark_snow", hash = "ce00d1fd0149", size = { 0.755, 1.7079, 0.6539 }, parts = {
		{ name = "woodBarkDark", color = "#e7b5a3", tex = false, glow = false, c = { 0.0112, 0.4002, -0.0008 }, s = { 0.2667, 0.8004, 0.2717 } },
		{ name = "snow:woodBarkDark", color = "#e7b5a3", tex = false, glow = false, c = { 0.0111, 0.4856, -0.0008 }, s = { 0.2643, 0.4897, 0.2692 } },
		{ name = "leafsDark", color = "#72d3d5", tex = false, glow = false, c = { 0, 1.1504, 0 }, s = { 0.755, 0.7001, 0.6539 } },
		{ name = "snow:leafsDark", color = "#72d3d5", tex = false, glow = false, c = { 0, 1.6042, 0 }, s = { 0.5813, 0.2074, 0.5036 } },
	} },
	["tree_fat"] = { file = "tree_fat", hash = "dbc23fca3ac2", size = { 0.755, 1.1504, 0.6539 }, parts = {
		{ name = "leafsGreen", color = "#70e6d6", tex = false, glow = false, c = { 0, 0.6966, 0 }, s = { 0.755, 0.9075, 0.6539 } },
		{ name = "woodBark", color = "#f2be9e", tex = false, glow = false, c = { 0, 0.1214, 0 }, s = { 0.1376, 0.2429, 0.1376 } },
	} },
	["tree_fat_snow"] = { file = "tree_fat_snow", hash = "d29d95af0a1d", size = { 0.755, 1.1504, 0.6539 }, parts = {
		{ name = "leafsGreen", color = "#70e6d6", tex = false, glow = false, c = { 0, 0.5929, 0 }, s = { 0.755, 0.7, 0.6539 } },
		{ name = "snow:leafsGreen", color = "#70e6d6", tex = false, glow = false, c = { 0, 1.0466, 0 }, s = { 0.5813, 0.2075, 0.5035 } },
		{ name = "woodBark", color = "#f2be9e", tex = false, glow = false, c = { 0, 0.1214, 0 }, s = { 0.1376, 0.2429, 0.1376 } },
	} },
	["tree_oak"] = { file = "tree_oak", hash = "4ed6f83c76aa", size = { 0.6406, 1.2262, 0.7397 }, parts = {
		{ name = "leafsGreen", color = "#70e6d6", tex = false, glow = false, c = { 0, 0.8633, 0 }, s = { 0.6406, 0.7258, 0.7397 } },
		{ name = "woodBark", color = "#f2be9e", tex = false, glow = false, c = { -0.0149, 0.2502, 0 }, s = { 0.3824, 0.5004, 0.374 } },
	} },
	["tree_oak_snow"] = { file = "tree_oak_snow", hash = "b3a2692c8cc6", size = { 0.6406, 1.2262, 0.7397 }, parts = {
		{ name = "leafsGreen", color = "#70e6d6", tex = false, glow = false, c = { 0, 0.8065, 0 }, s = { 0.6406, 0.6121, 0.7397 } },
		{ name = "snow:leafsGreen", color = "#70e6d6", tex = false, glow = false, c = { 0, 1.1694, 0 }, s = { 0.5445, 0.1137, 0.6288 } },
		{ name = "woodBark", color = "#f2be9e", tex = false, glow = false, c = { -0.0149, 0.2502, 0 }, s = { 0.3824, 0.5004, 0.374 } },
		{ name = "snow:woodBark", color = "#f2be9e", tex = false, glow = false, c = { -0.0149, 0.1684, 0 }, s = { 0.3824, 0.3368, 0.374 } },
	} },
	["tree_palm"] = { file = "tree_palm", hash = "5467586ba6a6", size = { 1.0343, 1.3557, 1.0343 }, parts = {
		{ name = "leafsGreen", color = "#70e6d6", tex = false, glow = false, c = { 0, 1.2588, 0 }, s = { 1.0343, 0.1937, 1.0343 } },
		{ name = "woodBark", color = "#f2be9e", tex = false, glow = false, c = { 0, 0.6238, -0.0203 }, s = { 0.1695, 1.2476, 0.2049 } },
	} },
	["tree_pine"] = { file = "tree_pine", hash = "5cdce2747fa7", size = { 0.532, 1.5458, 0.532 }, parts = {
		{ name = "leafsDark", color = "#72d3d5", tex = false, glow = false, c = { 0, 1.0447, 0 }, s = { 0.532, 1.0022, 0.532 } },
		{ name = "woodBarkDark", color = "#e7b5a3", tex = false, glow = false, c = { 0.01, 0.2718, -0.0093 }, s = { 0.1699, 0.5436, 0.1686 } },
	} },
	["tree_pine_snow"] = { file = "tree_pine_snow", hash = "e92fc1592302", size = { 0.532, 1.5458, 0.532 }, parts = {
		{ name = "leafsDark", color = "#72d3d5", tex = false, glow = false, c = { 0, 1.0447, 0 }, s = { 0.532, 1.0022, 0.532 } },
		{ name = "snow:leafsDark", color = "#72d3d5", tex = false, glow = false, c = { 0, 0.7653, 0 }, s = { 0.532, 0.4434, 0.532 } },
		{ name = "woodBarkDark", color = "#e7b5a3", tex = false, glow = false, c = { 0.01, 0.2718, -0.0093 }, s = { 0.1699, 0.5436, 0.1686 } },
		{ name = "snow:woodBarkDark", color = "#e7b5a3", tex = false, glow = false, c = { 0.0376, 0.3131, -0.0316 }, s = { 0.1123, 0.2167, 0.1223 } },
	} },
	["tree_pine_tall"] = { file = "tree_pine_tall", hash = "584ad80cf8cf", size = { 0.3862, 1.5296, 0.392 }, parts = {
		{ name = "woodBarkDark", color = "#e7b5a3", tex = false, glow = false, c = { -0.0333, 0.3143, -0.0007 }, s = { 0.1777, 0.6286, 0.1979 } },
		{ name = "leafsDark", color = "#72d3d5", tex = false, glow = false, c = { 0, 1.0791, 0 }, s = { 0.3862, 0.901, 0.392 } },
	} },
	["tree_pine_tall_snow"] = { file = "tree_pine_tall_snow", hash = "54b7dfd42b61", size = { 0.3862, 1.5296, 0.392 }, parts = {
		{ name = "woodBarkDark", color = "#e7b5a3", tex = false, glow = false, c = { -0.0333, 0.3143, -0.0007 }, s = { 0.1777, 0.6286, 0.1979 } },
		{ name = "snow:woodBarkDark", color = "#e7b5a3", tex = false, glow = false, c = { -0.0563, 0.437, -0.0006 }, s = { 0.13, 0.2799, 0.1963 } },
		{ name = "leafsDark", color = "#72d3d5", tex = false, glow = false, c = { 0, 1.0791, 0 }, s = { 0.3862, 0.901, 0.392 } },
		{ name = "snow:leafsDark", color = "#72d3d5", tex = false, glow = false, c = { 0, 1.0791, 0.0125 }, s = { 0.3862, 0.901, 0.3669 } },
	} },
}
local web: any = {
	TREE_MODELS = { verdance = { "tree_pine", "tree_oak", "tree_fat" }, cristaux = { "tree_pine_tall", "tree_dark", "tree_pine" }, ruines = { "tree_autumn", "tree_fat", "tree_oak" }, cite = { "tree_pine", "tree_oak", "tree_fat" }, braise = { "tree_dark", "tree_autumn", "tree_pine_tall" }, montagne = { "tree_pine", "tree_pine_tall", "tree_pine" }, jungle = { "tree_fat", "tree_oak", "tree_dark" }, lagon = { "tree_oak", "tree_fat", "tree_oak" }, ville = { "tree_oak", "tree_fat", "tree_oak" }, volcan = { "tree_dark", "tree_pine_tall", "tree_dark" }, toundra = { "tree_pine", "tree_pine_tall", "tree_pine" }, sapins = { "tree_pine_tall", "tree_pine", "tree_pine_tall" }, pics = { "tree_pine", "tree_pine_tall", "tree_pine" }, glacier = { "tree_pine", "tree_pine_tall", "tree_pine" }, village = { "tree_pine", "tree_pine_tall", "tree_oak" }, sources = { "tree_pine", "tree_pine_tall", "tree_pine" }, dunes = { "tree_dark", "tree_autumn", "tree_dark" }, canyon = { "tree_autumn", "tree_dark", "tree_autumn" }, oasis = { "tree_oak", "tree_fat", "tree_oak" }, kasbah = { "tree_oak", "tree_fat", "tree_oak" }, salines = { "tree_dark", "tree_dark", "tree_dark" } },
	TREE_H = { tree_pine = 5.4, tree_pine_tall = 6.2, tree_oak = 4.6, tree_fat = 4.4, tree_dark = 5, tree_autumn = 5, tree_palm = 5 },
	DECOR = { verdance = { bush = 48, flower = 20, mushroom = 8, pebble = 6, stump = 4 }, cristaux = { bush = 18, flower = 6, pebble = 12, shard = 12 }, ruines = { bush = 22, flower = 5, pebble = 14, stump = 5 }, cite = { bush = 24, flower = 12, pebble = 4 }, braise = { bush = 12, pebble = 18, stump = 3, shard = 6 }, montagne = { bush = 22, flower = 6, pebble = 16, stump = 5 }, jungle = { bush = 80, flower = 16, mushroom = 16, stump = 6 }, lagon = { bush = 16, flower = 6, pebble = 8 }, ville = { bush = 14, flower = 10 }, volcan = { pebble = 26, stump = 4, shard = 10 }, toundra = { bush = 16, pebble = 12, stump = 4 }, sapins = { bush = 26, pebble = 8, stump = 8, mushroom = 4 }, pics = { bush = 8, pebble = 18, stump = 3 }, glacier = { pebble = 8, shard = 16 }, village = { bush = 10, pebble = 4 }, sources = { bush = 14, pebble = 16, flower = 6 }, dunes = { bush = 4, pebble = 10 }, canyon = { bush = 10, pebble = 22, stump = 3 }, oasis = { bush = 30, flower = 14, pebble = 4 }, kasbah = { bush = 8, flower = 6, pebble = 4 }, salines = { pebble = 14, shard = 10 } },
	FLOWER_COLS = { "#ff7ae0", "#ffd27a", "#9ff6ff", "#ff8a8a", "#c9a4ff" },
}
return { models = M, web = web }

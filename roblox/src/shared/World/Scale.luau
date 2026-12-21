--!strict
-- Échelle entre le jeu web (mètres) et Roblox (studs). Un avatar Roblox mesure environ 5,5 studs,
-- un personnage du web environ 1,8 m : 3 studs par mètre.
return {
	S = 3, -- studs par mètre
	VOXEL = 4, -- taille d'un voxel de terrain Roblox (studs)
	-- Le lissage du terrain Roblox place la surface environ un demi-voxel au-dessus de la hauteur
	-- donnée par l'occupation (mesuré dans le moteur : +2 studs partout). On écrit donc le terrain
	-- d'autant plus bas pour que la surface visible et les collisions tombent sur le relief web.
	LIFT = 2,
}

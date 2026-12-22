--!nonstrict
-- Remise en jeu d'un combattant avec un corps neuf (arène à chaque manche, bac à sable après chaque
-- élimination) : nouveau personnage habillé avec son aura, posé debout, et équipement imposé.
local Actors = require(script.Parent.Combat.Actors)
local Cosmetic = require(script.Parent.Combat.Cosmetic)
local ProfileService = require(script.Parent.ProfileService)
local Bots = require(script.Parent.Bots)

local Respawn = {}

-- pose le modèle debout, pieds en feet (studs), tourné vers look (studs, à la même hauteur)
function Respawn.stand(model: Model, feet: Vector3, look: Vector3)
	local hum = model:FindFirstChildOfClass("Humanoid")
	local root = model:FindFirstChild("HumanoidRootPart") :: BasePart?
	local up = (if hum then hum.HipHeight else 2) + (if root then root.Size.Y / 2 else 1)
	local p = feet + Vector3.new(0, up, 0)
	local toward = Vector3.new(look.X, p.Y, look.Z)
	model:PivotTo(if (toward - p).Magnitude > 0.01 then CFrame.lookAt(p, toward) else CFrame.new(p))
end

-- corps neuf (habillé, aura) posé en feet, tourné vers look
function Respawn.body(a, feet: Vector3, look: Vector3)
	if a.bot then
		Bots.place(a, CFrame.new(feet))
		if a.model then
			Respawn.stand(a.model, feet, look)
		end
		return
	end
	local p = a.player
	if not p or not p.Parent then
		return
	end
	a.model = nil -- l'ancien corps ne doit plus rien signaler (mort à sa destruction)
	p:LoadCharacterAsync()
	local char = p.Character
	if not char then
		return
	end
	if a.cos then
		Cosmetic.dress(char, a.cos.skin)
		Cosmetic.aura(char, a.cos)
	end
	Respawn.stand(char, feet, look)
	Actors.attach(a, char)
end

-- équipement imposé : { slots = {arme|false, arme|false}, ammo, items, armor }
function Respawn.equip(a, kit)
	a.inv = {
		slots = { kit.slots[1] and table.clone(kit.slots[1]) or false, kit.slots[2] and table.clone(kit.slots[2]) or false },
		active = if kit.slots[1] then 1 else 3,
		ammo = table.clone(kit.ammo),
		items = table.clone(kit.items),
		armor = kit.armor,
	}
end

-- combattant d'un joueur, avec ses cosmétiques et sa cote
function Respawn.newPlayer(p: Player, team: number)
	local a = Actors.new(p.DisplayName, team, false, p)
	local prof = ProfileService.wait(p, 8)
	a.cos = if prof then Cosmetic.of(prof) else nil
	a.elo = if prof then prof.p.ranked.elo else 1000
	return a
end

return Respawn

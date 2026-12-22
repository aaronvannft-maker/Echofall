--!nonstrict
-- Décor du menu principal (main.js buildMenuScene du web) : une vraie carte de l'Archipel, tirée au hasard,
-- sous les îles vitrines des groupes, son ciel, et le vaisseau qui tourne au-dessus (dessiné par les
-- clients à partir de ReplicatedStorage.Ship). « MenuReady » passe à vrai quand tout est construit.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local lualib = require(ReplicatedStorage.Shared.Gen.lualib_bundle)
local W = require(ReplicatedStorage.Shared.Gen.world)
local Builder = require(script.Parent.Parent.World.Builder)
local SkyLook = require(script.Parent.Parent.World.SkyLook)
local Drop = require(script.Parent.Parent.Drop)

local MenuWorld = {}

function MenuWorld.build()
	SkyLook.apply("archipel")
	local seed = 1337 + math.random(0, 999)
	local t0 = os.clock()
	local world = lualib.__TS__New(W.World, seed, { map = "archipel" })
	Builder.build(world, "archipel", {})
	Drop.buildShip()
	ReplicatedStorage:SetAttribute("MenuReady", true)
	print(string.format("[ECHOFALL] décor du menu : carte archipel (graine %d) en %.1f s", seed, os.clock() - t0))
end

return MenuWorld

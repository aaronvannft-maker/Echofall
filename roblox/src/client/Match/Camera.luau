--!nonstrict
-- Caméra : 1re personne au sol (corps et arme du personnage cachés pour soi, l'arme vue la remplace),
-- vue de dos pendant la chute et le planeur, zoom en visée, recul et secousses ; après la mort, on suit
-- un coéquipier encore en vie ou celui qui nous a éliminé.
local Players = game:GetService("Players")
local Settings = require(script.Parent.Parent.Settings)

local Camera = {}
local player = Players.LocalPlayer
local fov = 70
local spectating: Model? = nil

-- mode de vue : "first" (au sol), "third" (chute, planeur), "spectate" (après la mort)
function Camera.set(view: string)
	if view == "first" then
		player.CameraMode = Enum.CameraMode.LockFirstPerson
	else
		player.CameraMode = Enum.CameraMode.Classic
		player.CameraMinZoomDistance = 0.5
		player.CameraMaxZoomDistance = 40
		if view == "third" then
			player.CameraMinZoomDistance = 16
		elseif view == "drive" then
			-- distances posées par la conduite (selon le véhicule)
			return
		end
	end
end

local function hideSelf()
	local char = player.Character
	if not char then
		return
	end
	for _, d in char:GetDescendants() do
		if d:IsA("BasePart") or d:IsA("Decal") then
			d.LocalTransparencyModifier = 1
		end
	end
end

-- suit un autre combattant (par son modèle)
function Camera.spectate(m: Model?)
	spectating = m
	local hum = m and m:FindFirstChildOfClass("Humanoid")
	if hum then
		Camera.set("spectate")
		workspace.CurrentCamera.CameraSubject = hum
	end
end

function Camera.spectating(): Model?
	return spectating
end

-- à chaque image, après la caméra de Roblox : zoom de visée, recul (radians), secousse
function Camera.update(dt: number, zoom: number, recoil: number, shake: number, firstPerson: boolean)
	local cam = workspace.CurrentCamera
	local target = Settings.get("fov") / math.max(zoom, 1)
	if Settings.get("reduceMotion") then
		shake = 0
	end
	fov += (target - fov) * (1 - math.exp(-dt * 14))
	cam.FieldOfView = fov
	if firstPerson then
		hideSelf()
	end
	local jitter = if shake > 0.01 then CFrame.Angles((math.random() - 0.5) * shake * 0.05, (math.random() - 0.5) * shake * 0.05, 0) else CFrame.identity
	if recoil > 0.0005 or shake > 0.01 then
		cam.CFrame = cam.CFrame * CFrame.Angles(recoil, 0, 0) * jitter
	end
end

return Camera

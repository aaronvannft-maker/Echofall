-- Dans le vrai moteur : les poses d'émote sur un vrai personnage R15 — les articulations prennent la pose
-- (bras levé pour « salut », corps assis pour « pause »), l'émote s'arrête seule à la fin, et quand le
-- personnage bouge.
local RS = game:GetService("ReplicatedStorage")
local SSS = game:GetService("ServerScriptService")
local HttpService = game:GetService("HttpService")
local out = {}
local ok, err = pcall(function()
	local Rig = require(SSS.Server.Bots.Rig)
	require(SSS.Server.Remotes).event("Emote") -- canal attendu par le module des joueurs
	local Emotes = require(game:GetService("StarterPlayer").StarterPlayerScripts.Client.Match.Emotes)
	local m = Rig.make("Testeur", Random.new(3))
	m:PivotTo(CFrame.new(0, 600, 0))
	m.HumanoidRootPart.Anchored = true
	m.Parent = workspace
	local shoulder = m.RightUpperArm.RightShoulder :: any
	local root = m.LowerTorso.Root :: any
	-- la physique ne tourne pas en session de test : on joue nous-mêmes l'étape de chaque image
	local function run(sec: number)
		local t1 = os.clock() + sec
		while os.clock() < t1 do
			Emotes.step()
			task.wait()
		end
	end
	Emotes.start(m, "wave")
	run(0.6)
	out.waving = Emotes.of(m)
	Emotes.step() -- relu juste après la pose (l'animateur la réécrit à chaque image)
	local _, _, rz = shoulder.Transform:ToEulerAnglesXYZ()
	out.armZ = math.floor(rz * 100) / 100 -- bras levé : environ +2,6 rad
	run(2.3)
	out.waveEnded = Emotes.of(m) == nil
	Emotes.start(m, "sit")
	run(0.6)
	Emotes.step()
	out.sitDrop = math.floor(root.Transform.Position.Y * 100) / 100 -- corps descendu (≈ -1,9 stud)
	m.HumanoidRootPart.Anchored = false
	m.HumanoidRootPart.AssemblyLinearVelocity = Vector3.new(20, 0, 0)
	m.HumanoidRootPart.Anchored = true -- garde la vitesse lue par l'arrêt
	run(0.3)
	out.velocityRead = m.HumanoidRootPart.AssemblyLinearVelocity.Magnitude
	out.sitStoppedByMove = Emotes.of(m) == nil
	out.rootRestored = math.abs(root.Transform.Position.Y) < 0.01 -- le corps revient à sa place
	m:Destroy()
end)
out.ok, out.err = ok, if ok then nil else tostring(err)
return HttpService:JSONEncode(out)

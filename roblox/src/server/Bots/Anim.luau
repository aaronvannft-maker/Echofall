--!nonstrict
-- Animations d'un bot, jouées par le serveur (le script Animate de Roblox ne tourne que pour les joueurs) :
-- repos, course, saut, chute, et bras qui tient l'arme quand un outil est en main.
local Anim = {}
-- animations R15 par défaut de Roblox
local IDS = {
	idle = "rbxassetid://507766666",
	run = "rbxassetid://507767714",
	jump = "rbxassetid://507765000",
	fall = "rbxassetid://507767968",
	tool = "rbxassetid://507768375",
}

function Anim.attach(m: Model)
	local hum = m:FindFirstChildOfClass("Humanoid")
	local animator = hum:FindFirstChildOfClass("Animator") or Instance.new("Animator")
	animator.Parent = hum
	local tracks = {}
	for k, id in IDS do
		local a = Instance.new("Animation")
		a.AnimationId = id
		local ok, t = pcall(animator.LoadAnimation, animator, a)
		if ok then
			tracks[k] = t
		end
	end
	local current = nil
	local function play(k: string, fade: number?)
		if current == k or not tracks[k] then
			return
		end
		if current and tracks[current] then
			tracks[current]:Stop(fade or 0.2)
		end
		current = k
		tracks[k]:Play(fade or 0.2)
	end
	hum.Running:Connect(function(speed)
		if hum:GetState() == Enum.HumanoidStateType.Running or hum:GetState() == Enum.HumanoidStateType.RunningNoPhysics then
			play(if speed > 0.6 then "run" else "idle")
		end
	end)
	hum.StateChanged:Connect(function(_, new)
		if new == Enum.HumanoidStateType.Jumping then
			play("jump", 0.1)
		elseif new == Enum.HumanoidStateType.Freefall then
			play("fall", 0.3)
		elseif new == Enum.HumanoidStateType.Landed then
			play("idle")
		end
	end)
	local function toolPose()
		local t = tracks.tool
		if not t then
			return
		end
		if m:FindFirstChildOfClass("Tool") then
			if not t.IsPlaying then
				t:Play(0.1)
			end
		elseif t.IsPlaying then
			t:Stop(0.1)
		end
	end
	m.ChildAdded:Connect(toolPose)
	m.ChildRemoved:Connect(toolPose)
	play("idle")
end

return Anim

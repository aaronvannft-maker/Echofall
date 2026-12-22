--!nonstrict
-- Sons du jeu : ceux du web, rendus à l'identique dans une seule planche audio (voir tools/export-sounds.mjs).
-- Chaque son est une portion de la planche (PlaybackRegion). Placé dans le monde quand une position est
-- donnée (atténué jusqu'à sa portée du web), sinon joué tel quel. Anti-répétition de 25 ms par son,
-- comme le web. Musique : la nappe du web en boucle. Clic sur tous les boutons de l'interface.
local Debris = game:GetService("Debris")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local SoundService = game:GetService("SoundService")
local Data = require(ReplicatedStorage.Shared.Data.Sounds)

local Sfx = {}
local S = 3 -- studs par mètre
local ID = "rbxassetid://" .. Data.id
local last: { [string]: number } = {}
local music: Sound? = nil

local function sound(name: string, vol: number): Sound?
	local d = Data.sounds[name]
	if not d then
		return nil
	end
	local s = Instance.new("Sound")
	s.SoundId = ID
	s.PlaybackRegionsEnabled = true
	s.PlaybackRegion = NumberRange.new(d.start, d.start + d.len)
	s.Volume = vol
	return s
end

-- at : position (studs) d'où vient le son ; vol : 0..1 (1 par défaut)
function Sfx.play(name: string, at: Vector3?, vol: number?)
	local key = name .. (if at then "p" else "")
	local now = os.clock()
	if last[key] and now - last[key] < 0.025 then
		return
	end
	last[key] = now
	local s = sound(name, (vol or 1) * 0.8)
	if not s then
		return
	end
	local d = Data.sounds[name]
	if at then
		local a = Instance.new("Attachment")
		a.WorldPosition = at
		a.Parent = workspace.Terrain
		s.RollOffMode = Enum.RollOffMode.LinearSquare
		s.RollOffMinDistance = 6
		s.RollOffMaxDistance = d.maxD * S
		s.Parent = a
		Debris:AddItem(a, d.len + 0.3)
	else
		s.Parent = SoundService
		Debris:AddItem(s, d.len + 0.3)
	end
	s:Play()
end

-- musique d'ambiance (la nappe du web), en boucle
function Sfx.music(on: boolean, vol: number?)
	if on and not music then
		local d = Data.sounds.music
		music = sound("music", vol or 0.35)
		if music then
			music.Looped = true
			music.LoopRegion = NumberRange.new(d.start, d.start + d.len)
			music.Parent = SoundService
			music:Play()
		end
	elseif on and music then
		music.Volume = vol or music.Volume
	elseif not on and music then
		music:Destroy()
		music = nil
	end
end

local function hookButton(b: Instance)
	if b:IsA("GuiButton") then
		b.Activated:Connect(function()
			Sfx.play("ui", nil, 0.7)
		end)
	end
end

function Sfx.init()
	task.spawn(function()
		local probe = sound("ui", 0)
		if probe then
			pcall(function()
				game:GetService("ContentProvider"):PreloadAsync({ probe })
			end)
			probe:Destroy()
		end
	end)
	local pg = Players.LocalPlayer:WaitForChild("PlayerGui")
	pg.DescendantAdded:Connect(hookButton)
	for _, b in pg:GetDescendants() do
		hookButton(b)
	end
end

return Sfx

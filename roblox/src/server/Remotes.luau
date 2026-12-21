--!strict
-- Canaux client ↔ serveur, créés par le serveur dans ReplicatedStorage.Remotes ; le client les attend par leur nom.
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local function root(): Instance
	local f = ReplicatedStorage:FindFirstChild("Remotes")
	if f then
		return f
	end
	local nf = Instance.new("Folder")
	nf.Name = "Remotes"
	nf.Parent = ReplicatedStorage
	return nf
end
local folder = root()

local Remotes = {}

function Remotes.event(name: string): RemoteEvent
	local r = folder:FindFirstChild(name)
	if r and r:IsA("RemoteEvent") then
		return r
	end
	local e = Instance.new("RemoteEvent")
	e.Name = name
	e.Parent = folder
	return e
end

function Remotes.func(name: string): RemoteFunction
	local r = folder:FindFirstChild(name)
	if r and r:IsA("RemoteFunction") then
		return r
	end
	local f = Instance.new("RemoteFunction")
	f.Name = name
	f.Parent = folder
	return f
end

return Remotes

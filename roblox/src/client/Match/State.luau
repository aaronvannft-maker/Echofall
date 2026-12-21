--!strict
-- Inventaire du joueur tel que le serveur l'envoie (canal « Inv »), plus la prédiction locale du chargeur
-- (le tir décompte tout de suite, le serveur recale à chaque envoi). changed se déclenche à chaque mise à jour.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Inventory = require(ReplicatedStorage.Shared.Logic.Inventory)
local Net = require(script.Parent.Net)

export type Snapshot = {
	slots: { any },
	active: number,
	ammo: { [string]: number },
	items: { [string]: number },
	armor: number,
	reloadEnd: number, -- os.clock() local de fin du rechargement (0 : aucun)
	useEnd: number, -- fin du soin en cours
	useKey: string?,
}

local State = {}
local changedEvent = Instance.new("BindableEvent")
State.changed = changedEvent.Event
State.inv = (Inventory.new() :: any) :: Snapshot
State.inv.reloadEnd = 0
State.inv.useEnd = 0

function State.weapon(): any?
	local s = State.inv.slots[State.inv.active]
	return if s then s else nil
end

function State.activeKey(): string
	local w = State.weapon()
	return if w then w.key else "fists"
end

function State.shieldMax(): number
	return Inventory.shieldMax(State.inv :: any)
end

function State.notify()
	changedEvent:Fire()
end

-- branche la réception de l'inventaire (appelé une fois, au début de la partie)
function State.init()
	Net.event("Inv").OnClientEvent:Connect(State.receive)
end

function State.receive(snap: any)
	if type(snap) ~= "table" then
		return
	end
	-- le serveur envoie des durées restantes : on les cale sur notre horloge
	local now = os.clock()
	snap.reloadEnd = if (snap.reloadLeft or 0) > 0 then now + snap.reloadLeft else 0
	snap.useEnd = if (snap.useLeft or 0) > 0 then now + snap.useLeft else 0
	State.inv = snap
	changedEvent:Fire()
end

return State

--!strict
-- Formation d'une partie à partir de la file d'attente (groupes qui ont appuyé sur JOUER) :
-- on prend les groupes du plus ancien au plus récent tant qu'ils tiennent dans la partie ;
-- on lance dès que la partie est presque pleine, ou quand le plus ancien attend depuis WAIT secondes.
-- Les bots complètent ensuite jusqu'à MAX combattants.
local Matchmaking = {}
Matchmaking.MAX = 30
Matchmaking.WAIT = 20
Matchmaking.FULL = 24 -- assez de joueurs pour partir sans attendre

export type Entry = { code: string, n: number, t: number }

-- renvoie les codes de groupe à envoyer ensemble, ou nil s'il faut encore attendre
function Matchmaking.batch(queue: { Entry }, now: number): { string }?
	if #queue == 0 then
		return nil
	end
	local sorted: { Entry } = table.clone(queue)
	table.sort(sorted, function(a: Entry, b: Entry)
		return a.t < b.t
	end)
	local codes, total = {}, 0
	for _, e in sorted do
		if total + e.n <= Matchmaking.MAX then
			table.insert(codes, e.code)
			total += e.n
		end
	end
	if total >= Matchmaking.FULL or now - sorted[1].t >= Matchmaking.WAIT then
		return codes
	end
	return nil
end

return Matchmaking

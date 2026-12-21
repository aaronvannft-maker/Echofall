--!strict
-- Découpage du minuteur de chute (même règle que timerInfo du web) : rend la clé de texte, le temps
-- restant (s) et l'état (calm, warn, void) d'après le calendrier sc et le temps de partie t.
type Schedule = { phases: { { warn: number, fall: number } }, voidStart: number }

return function(sc: Schedule, t: number): (string, number, string)
	for _, p in sc.phases do
		if t < p.warn then
			return "t_next_fall", p.warn - t, "calm"
		elseif t < p.fall then
			return "t_collapse", p.fall - t, "warn"
		end
	end
	if t < sc.voidStart then
		return "t_void_wake", sc.voidStart - t, "calm"
	end
	return "t_void", 0, "void"
end

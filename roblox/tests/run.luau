-- Lance tous les fichiers tests/*.spec.luau avec Lune : lune run tests/run
local fs = require("@lune/fs")
local process = require("@lune/process")

local T = { passed = 0, failed = 0, current = "" }
local function show(v: any): string
	if type(v) == "table" then
		local parts = {}
		for k, x in v do
			table.insert(parts, tostring(k) .. "=" .. show(x))
		end
		table.sort(parts)
		return "{" .. table.concat(parts, ", ") .. "}"
	end
	return tostring(v)
end
local function deepEq(a: any, b: any, tol: number?): boolean
	if type(a) == "number" and type(b) == "number" then
		return math.abs(a - b) <= (tol or 1e-9)
	end
	if type(a) ~= "table" or type(b) ~= "table" then
		return a == b
	end
	for k, v in a do
		if not deepEq(v, b[k], tol) then
			return false
		end
	end
	for k in b do
		if a[k] == nil then
			return false
		end
	end
	return true
end
function T.eq(got: any, want: any, what: string?, tol: number?)
	if deepEq(got, want, tol) then
		T.passed += 1
	else
		T.failed += 1
		print(string.format("  ✗ [%s] %s\n      obtenu : %s\n      attendu : %s", T.current, what or "", show(got), show(want)))
	end
end
function T.ok(cond: any, what: string)
	T.eq(not not cond, true, what)
end

for _, name in fs.readDir("tests") do
	if string.sub(name, -10) == ".spec.luau" then
		T.current = name
		local spec = require("./" .. string.sub(name, 1, -6))
		local okRun, err = pcall(spec, T)
		if not okRun then
			T.failed += 1
			print("  ✗ " .. name .. " a planté : " .. tostring(err))
		end
	end
end
print(string.format("tests Lune : %d ok, %d en échec", T.passed, T.failed))
if T.failed > 0 then
	process.exit(1)
end

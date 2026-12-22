// Traduit les modules de simulation du jeu web (JS pur) en Luau pour Roblox, à l'identique :
// 1) réécrit les opérations binaires JS (|, &, ^, <<, >>, >>>, ~, Math.imul…) en appels à jsbit.luau,
// 2) traduit avec TypeScriptToLua (cible Luau), 3) adapte les require au format Roblox (« ./module »).
// Usage : node roblox/tools/js2luau.mjs     (sortie : roblox/src/shared/Gen/)
import ts from 'typescript';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, rmSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const MODULES = ['util', 'config', 'world', 'physics', 'vehicles'];
const tmp = join(root, 'roblox', '.gen');
const out = join(root, 'roblox', 'src', 'shared', 'Gen');
rmSync(tmp, { recursive: true, force: true });
mkdirSync(join(tmp, 'in'), { recursive: true });

const BIN = {
  [ts.SyntaxKind.BarToken]: 'bor', [ts.SyntaxKind.AmpersandToken]: 'band', [ts.SyntaxKind.CaretToken]: 'bxor',
  [ts.SyntaxKind.LessThanLessThanToken]: 'shl', [ts.SyntaxKind.GreaterThanGreaterThanToken]: 'shr',
  [ts.SyntaxKind.GreaterThanGreaterThanGreaterThanToken]: 'ushr',
};
const ASSIGN = {
  [ts.SyntaxKind.BarEqualsToken]: 'bor', [ts.SyntaxKind.AmpersandEqualsToken]: 'band', [ts.SyntaxKind.CaretEqualsToken]: 'bxor',
  [ts.SyntaxKind.LessThanLessThanEqualsToken]: 'shl', [ts.SyntaxKind.GreaterThanGreaterThanEqualsToken]: 'shr',
  [ts.SyntaxKind.GreaterThanGreaterThanGreaterThanEqualsToken]: 'ushr',
};
const MATH = new Set(['imul', 'hypot', 'sign', 'trunc', 'clz32', 'fround', 'log2', 'log10', 'cbrt']);
const NUMBER = new Set(['isFinite', 'isInteger', 'isNaN']);
const TYPED = { Float32Array: 'f32', Float64Array: 'f32', Uint8Array: 'zeros', Int32Array: 'zeros', Uint16Array: 'zeros', Int16Array: 'zeros', Uint32Array: 'zeros' };
const f = ts.factory;
const call = (name, args) => f.createCallExpression(f.createPropertyAccessExpression(f.createIdentifier('__bit'), name), undefined, args);

const keyOf = (e) => (ts.isIdentifier(e) ? e.text : ts.isPropertyAccessExpression(e) && e.expression.kind === ts.SyntaxKind.ThisKeyword ? 'this.' + e.name.text : null);
const topLevel = (n) => { for (let p = n.parent; p; p = p.parent) if (ts.isFunctionLike(p)) return false; return true; };
// effets de bord qui obligent TypeScriptToLua à sortir des instructions avant l'expression
const hasEffects = (n) => {
  if (ts.isFunctionLike(n)) return false;
  if ((ts.isPostfixUnaryExpression(n) || ts.isPrefixUnaryExpression(n)) && (n.operator === ts.SyntaxKind.PlusPlusToken || n.operator === ts.SyntaxKind.MinusMinusToken)) return true;
  if (ts.isBinaryExpression(n) && n.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && n.operatorToken.kind <= ts.SyntaxKind.LastAssignment) return true;
  return !!ts.forEachChild(n, hasEffects);
};
const LAZY = new Set([ts.SyntaxKind.AmpersandAmpersandToken, ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken]);
const LOOPS = new Set([ts.SyntaxKind.ForStatement, ts.SyntaxKind.ForInStatement, ts.SyntaxKind.ForOfStatement, ts.SyntaxKind.WhileStatement, ts.SyntaxKind.DoStatement]);
function transformer(ctx) {
  const f32 = new Set();
  // TypeScriptToLua (cible Luau) traduit `continue` tel quel dans une boucle for(;;) devenue while :
  // l'incrément est sauté et la boucle tourne sans fin. On recopie l'incrément devant chaque continue.
  const fixContinue = (body, incr) => {
    const v = (n) => {
      if (LOOPS.has(n.kind) || ts.isFunctionLike(n) || ts.isClassLike(n)) return n;
      if (ts.isContinueStatement(n) && !n.label) return f.createBlock([f.createExpressionStatement(incr), n], false);
      return ts.visitEachChild(n, v, ctx);
    };
    return ts.visitEachChild(body, v, ctx);
  };
  const inner = (node) => {
    // écriture dans un Float32Array : arrondi 32 bits comme en JS
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken && ts.isElementAccessExpression(node.left) && f32.has(keyOf(node.left.expression))) {
      const n = ts.visitEachChild(node, visit, ctx);
      return f.createAssignment(n.left, call('fround', [n.right]));
    }
    const o = ts.getOriginalNode(node);
    const marked = o.pos >= 0 && curMarks.has(o.pos + ':' + o.end) && ts.isExpression(o);
    node = ts.visitEachChild(node, visit, ctx);
    // littéral d'objet de données (hors fonction, clés fixes) : on mémorise l'ordre des clés
    if (ts.isObjectLiteralExpression(o) && ts.isObjectLiteralExpression(node) && topLevel(o) && node.properties.length > 1
      && node.properties.every((p) => (ts.isPropertyAssignment(p) || ts.isShorthandPropertyAssignment(p)) && (ts.isIdentifier(p.name) || ts.isStringLiteral(p.name)))) {
      return call('obj', [node, f.createArrayLiteralExpression(node.properties.map((p) => f.createStringLiteral(p.name.text)))]);
    }
    // for…in et Object.keys : ordre JS
    if (ts.isForInStatement(node)) return f.createForOfStatement(undefined, node.initializer, call('keys', [node.expression]), node.statement);
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && ts.isIdentifier(node.expression.expression)
      && node.expression.expression.text === 'Object' && node.expression.name.text === 'keys') return call('keys', [...node.arguments]);
    // TypeScriptToLua (cible Luau) sort les effets d'une branche de ?: (ou de la droite de && || ??)
    // avant l'expression, donc sans condition : on enferme la branche dans une fonction appelée sur place.
    const lazy = (e) => (hasEffects(e) ? f.createCallExpression(f.createParenthesizedExpression(f.createArrowFunction(undefined, undefined, [], undefined, f.createToken(ts.SyntaxKind.EqualsGreaterThanToken), e)), undefined, []) : e);
    if (ts.isConditionalExpression(node)) node = f.updateConditionalExpression(node, node.condition, node.questionToken, lazy(node.whenTrue), node.colonToken, lazy(node.whenFalse));
    if (ts.isBinaryExpression(node) && LAZY.has(node.operatorToken.kind)) node = f.updateBinaryExpression(node, node.left, node.operatorToken, lazy(node.right));
    if (ts.isForStatement(node) && node.incrementor) {
      const body = ts.isBlock(node.statement) ? fixContinue(node.statement, node.incrementor) : fixContinue(f.createBlock([node.statement], true), node.incrementor);
      node = f.updateForStatement(node, node.initializer, node.condition, node.incrementor, body);
    }
    const asNum = o.pos >= 0 && curNums.has(o.pos + ':' + o.end) && ts.isExpression(o);
    const cast = o.pos >= 0 && ts.isExpression(o) ? curCasts.get(o.pos + ':' + o.end) : null;
    if (marked || asNum || cast) {
      const p = f.createParenthesizedExpression(node);
      ts.addSyntheticLeadingComment(p, ts.SyntaxKind.MultiLineCommentTrivia, `* @type {${cast || (marked ? 'any[]' : 'number')}} `, false);
      return p;
    }
    if (ts.isNewExpression(node) && ts.isIdentifier(node.expression) && TYPED[node.expression.text]) return call(TYPED[node.expression.text], [...(node.arguments || [])]);
    if (ts.isBinaryExpression(node)) {
      const k = node.operatorToken.kind;
      if (BIN[k]) return call(BIN[k], [node.left, node.right]);
      if (ASSIGN[k]) return f.createAssignment(node.left, call(ASSIGN[k], [node.left, node.right]));
    }
    if (ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.TildeToken) return call('bnot', [node.operand]);
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && ts.isIdentifier(node.expression.expression)
      && node.expression.expression.text === 'Math' && MATH.has(node.expression.name.text)) return call(node.expression.name.text, [...node.arguments]);
    if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) && ts.isIdentifier(node.expression.expression)
      && node.expression.expression.text === 'Number' && NUMBER.has(node.expression.name.text)) return call(node.expression.name.text, [...node.arguments]);
    // Number.isFinite passé tel quel (ex. tableau.every(Number.isFinite))
    if (ts.isPropertyAccessExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'Number' && NUMBER.has(node.name.text)
      && !(node.parent && ts.isCallExpression(node.parent) && node.parent.expression === node)) {
      const x = f.createIdentifier('x');
      return f.createArrowFunction(undefined, undefined, [f.createParameterDeclaration(undefined, undefined, x)], undefined, undefined, call(node.name.text, [x]));
    }
    if (node.kind === ts.SyntaxKind.RegularExpressionLiteral) return f.createStringLiteral('');
    return node;
  };
  // vérité JS (0, "", NaN faux) : test explicite, et a || b / a && b gardent la valeur JS
  const simple = (e) => ts.isIdentifier(e) || e.kind === ts.SyntaxKind.ThisKeyword || ts.isLiteralExpression(e) || (ts.isPropertyAccessExpression(e) && simple(e.expression));
  const visit = (node) => {
    const o = ts.getOriginalNode(node);
    const key = o.pos >= 0 ? o.pos + ':' + o.end : null;
    let r = inner(node);
    if (key && curLazy.has(key) && ts.isBinaryExpression(r)) {
      const isOr = curLazy.get(key) === 'or';
      const pick = (t) => f.createConditionalExpression(call('truthy', [t]), undefined, isOr ? t : r.right, undefined, isOr ? r.right : t);
      if (simple(r.left)) r = f.createParenthesizedExpression(pick(r.left));
      else {
        const t = f.createIdentifier('__t');
        r = f.createCallExpression(f.createParenthesizedExpression(f.createArrowFunction(undefined, undefined, [f.createParameterDeclaration(undefined, undefined, t)], undefined, f.createToken(ts.SyntaxKind.EqualsGreaterThanToken), pick(t))), undefined, [r.left]);
      }
    }
    if (key && curTruthy.has(key) && ts.isExpression(r)) r = call('truthy', [r]);
    return r;
  };
  // imports de modules non traduits (three.js, rendu) : retirés, leurs fonctions d'affichage ne servent pas sur Roblox
  const keep = (st) => !(ts.isImportDeclaration(st) && !MODULES.some((m) => st.moduleSpecifier.text === './' + m + '.js'));
  const scan = (n) => {
    if ((ts.isVariableDeclaration(n) && n.initializer) || (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.EqualsToken)) {
      const init = ts.isVariableDeclaration(n) ? n.initializer : n.right, target = ts.isVariableDeclaration(n) ? n.name : n.left;
      if (ts.isNewExpression(init) && ts.isIdentifier(init.expression) && init.expression.text === 'Float32Array') f32.add(keyOf(target));
    }
    ts.forEachChild(n, scan);
  };
  return (sf) => { scan(sf); return ts.visitNode(f.updateSourceFile(sf, sf.statements.filter(keep)), visit); };
}

// Analyse de types sur les sources d'origine : une valeur sans type (any) utilisée comme un tableau
// (.length, index numérique, méthodes de tableau) est marquée, puis annotée /** @type {any[]} */ pour que
// TypeScriptToLua applique bien le décalage d'indice (0 en JS, 1 en Luau).
const ARRAY_METHODS = new Set(['push', 'pop', 'shift', 'unshift', 'splice', 'map', 'filter', 'forEach', 'reduce', 'some', 'every', 'find', 'findIndex', 'sort', 'join', 'flatMap', 'fill', 'reverse', 'slice', 'concat', 'indexOf', 'includes', 'lastIndexOf', 'findLast', 'findLastIndex']);
const program = ts.createProgram(MODULES.map((m) => join(root, 'src', m + '.js')), { allowJs: true, checkJs: true, target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, noEmit: true, types: [] });
const checker = program.getTypeChecker();
const marks = {}, nums = {}, ambiguous = [];
const INDEX_NAMES = new Set(['i', 'hex']);
const isAny = (e) => (checker.getTypeAtLocation(e).flags & ts.TypeFlags.Any) !== 0;
const isNum = (e) => (checker.getTypeAtLocation(e).flags & (ts.TypeFlags.NumberLike | ts.TypeFlags.Any)) !== 0 && !ts.isStringLiteral(e);
// méthodes de classe : un appel x.m() sur une valeur sans type, où m est la méthode d'une seule classe
// des modules (RNG.int, World.groundAt…), est un appel de méthode (x:m() en Luau)
const classOf = new Map();
for (const m of MODULES) {
  const w = (n) => {
    if (ts.isClassDeclaration(n) && n.name) for (const mm of n.members) if (ts.isMethodDeclaration(mm) && mm.name && ts.isIdentifier(mm.name)) {
      const k = mm.name.text; classOf.set(k, classOf.has(k) && classOf.get(k).name !== n.name.text ? null : { name: n.name.text, mod: m });
    }
    ts.forEachChild(n, w);
  };
  w(program.getSourceFile(join(root, 'src', m + '.js')));
}
const casts = {}, truthy = {}, lazyOr = {};
const FALSY_PRIM = ts.TypeFlags.NumberLike | ts.TypeFlags.StringLike | ts.TypeFlags.BigIntLike | ts.TypeFlags.Any | ts.TypeFlags.Unknown;
const needsTruthy = (t) => (t.isUnion() ? t.types.some(needsTruthy) : (t.flags & FALSY_PRIM) !== 0);
for (const m of MODULES) {
  const sf = program.getSourceFile(join(root, 'src', m + '.js'));
  const set = (marks[m] = new Set());
  casts[m] = new Map();
  const castWalk = (n) => {
    if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && isAny(n.expression.expression) && classOf.get(n.expression.name.text)) {
      const c = classOf.get(n.expression.name.text);
      casts[m].set(n.expression.expression.pos + ':' + n.expression.expression.end, `import('./${c.mod}.js').${c.name}`);
    }
    ts.forEachChild(n, castWalk);
  };
  castWalk(sf);
  // vérité JS : 0, "", NaN sont faux en JS mais vrais en Luau
  truthy[m] = new Set(); lazyOr[m] = new Map();
  const seenCond = new Set();
  const cond = (e) => {
    while (ts.isParenthesizedExpression(e)) e = e.expression;
    seenCond.add(e);
    if (ts.isBinaryExpression(e) && (e.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken || e.operatorToken.kind === ts.SyntaxKind.BarBarToken)) { cond(e.left); cond(e.right); return; }
    if (ts.isPrefixUnaryExpression(e) && e.operator === ts.SyntaxKind.ExclamationToken) return;
    if (needsTruthy(checker.getTypeAtLocation(e))) truthy[m].add(e.pos + ':' + e.end);
  };
  const tw = (n) => {
    if ((ts.isIfStatement(n) || ts.isWhileStatement(n) || ts.isDoStatement(n)) && n.expression) cond(n.expression);
    if (ts.isForStatement(n) && n.condition) cond(n.condition);
    if (ts.isConditionalExpression(n)) cond(n.condition);
    if (ts.isPrefixUnaryExpression(n) && n.operator === ts.SyntaxKind.ExclamationToken) cond(n.operand);
    if (ts.isBinaryExpression(n) && !seenCond.has(n) && (n.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken || n.operatorToken.kind === ts.SyntaxKind.BarBarToken)) {
      const lt = checker.getTypeAtLocation(n.left);
      if (!(lt.flags & ts.TypeFlags.Any) && needsTruthy(lt)) lazyOr[m].set(n.pos + ':' + n.end, n.operatorToken.kind === ts.SyntaxKind.BarBarToken ? 'or' : 'and');
    }
    ts.forEachChild(n, tw);
  };
  tw(sf);
  nums[m] = new Set();
  const walk = (n) => {
    if (ts.isPropertyAccessExpression(n) && (n.name.text === 'length' || ARRAY_METHODS.has(n.name.text)) && isAny(n.expression)) set.add(n.expression.pos + ':' + n.expression.end);
    if (ts.isElementAccessExpression(n) && !ts.isStringLiteral(n.argumentExpression)) {
      const ot = checker.getTypeAtLocation(n.expression), at = checker.getTypeAtLocation(n.argumentExpression);
      const objAny = (ot.flags & ts.TypeFlags.Any) !== 0, argAny = (at.flags & ts.TypeFlags.Any) !== 0;
      if (objAny && (at.flags & ts.TypeFlags.NumberLike)) set.add(n.expression.pos + ':' + n.expression.end);
      // tableau indexé par une valeur sans type : on la déclare nombre pour garder le décalage d'indice
      else if (argAny && (checker.isArrayType(ot) || checker.isTupleType(ot))) nums[m].add(n.argumentExpression.pos + ':' + n.argumentExpression.end);
      // objet et indice sans type : un indice nommé .i / .hex désigne un numéro d'hexagone (tableau)
      else if (argAny && objAny && ts.isPropertyAccessExpression(n.argumentExpression) && INDEX_NAMES.has(n.argumentExpression.name.text)) {
        set.add(n.expression.pos + ':' + n.expression.end);
        nums[m].add(n.argumentExpression.pos + ':' + n.argumentExpression.end);
      } else if (argAny && objAny) ambiguous.push(`${m}:${sf.getLineAndCharacterOfPosition(n.pos).line + 1} ${n.getText(sf).slice(0, 60)}`);
    }
    ts.forEachChild(n, walk);
  };
  walk(sf);
}
let curMarks = new Set(), curNums = new Set(), curCasts = new Map(), curTruthy = new Set(), curLazy = new Map();
if (process.env.JS2LUAU_DEBUG) console.log('vérité :', MODULES.map((m) => m + ' ' + truthy[m].size + '/' + lazyOr[m].size).join(', '));
if (ambiguous.length) console.warn('attention, accès indexés sans type (traduits comme des tables) :\n  ' + ambiguous.join('\n  '));

const printer = ts.createPrinter();
for (const m of MODULES) {
  curMarks = marks[m];
  curNums = nums[m];
  curCasts = casts[m];
  curTruthy = truthy[m];
  curLazy = lazyOr[m];
  const src = readFileSync(join(root, 'src', m + '.js'), 'utf8');
  const sf = ts.createSourceFile(m + '.js', src, ts.ScriptTarget.ESNext, true, ts.ScriptKind.JS);
  const res = ts.transform(sf, [transformer]);
  writeFileSync(join(tmp, 'in', m + '.js'), printer.printFile(res.transformed[0]));
}
const fns = ['bor', 'band', 'bxor', 'bnot', 'shl', 'shr', 'ushr', 'imul', 'hypot', 'sign', 'trunc', 'clz32', 'fround', 'log2', 'log10', 'cbrt'];
writeFileSync(join(tmp, 'bit.d.ts'), `declare const __bit: { ${fns.map((n) => `${n}(this: void, ...a: any[]): number;`).join(' ')} isFinite(this: void, x: any): boolean; isInteger(this: void, x: any): boolean; isNaN(this: void, x: any): boolean; f32(this: void, n: number): number[]; zeros(this: void, n: number): number[]; obj<T>(this: void, t: T, keys: string[]): T; keys(this: void, t: any): string[]; truthy(this: void, x: any): boolean; };\n`);
writeFileSync(join(tmp, 'tsconfig.json'), JSON.stringify({
  compilerOptions: { target: 'ESNext', lib: ['ESNext'], module: 'ESNext', moduleResolution: 'bundler', allowJs: true, checkJs: true, verbatimModuleSyntax: true, strict: false, noEmitOnError: false, outDir: 'out', rootDir: 'in', types: [] },
  include: ['in/**/*.js', 'bit.d.ts'],
  tstl: { luaTarget: 'Luau', noImplicitSelf: true, noHeader: true, luaLibImport: 'require', luaPlugins: [{ name: join(here, 'tstl-luau-fix.cjs') }] },
}));
let log = '';
try { execFileSync(join(here, 'node_modules', '.bin', 'tstl'), ['-p', join(tmp, 'tsconfig.json')], { cwd: tmp, stdio: 'pipe' }); }
catch (e) { log = (e.stdout || '').toString() + (e.stderr || '').toString(); }
// on tolère seulement les erreurs connues sans effet (fonctions d'affichage du web qui ne servent pas ici)
const errs = log.split('\n').filter((l) => /error TSTL/.test(l) && !/RegularExpression/.test(l));
if (errs.length) { console.error('erreurs de traduction :\n' + errs.join('\n')); process.exit(1); }

// on ne remplace que les fichiers traduits : d'autres outils écrivent aussi dans Gen (models, assetIds)
mkdirSync(out, { recursive: true });
for (const f of readdirSync(out)) if (f.endsWith('.luau') && !['models.luau', 'assetIds.luau'].includes(f)) rmSync(join(out, f));
const head = '--!nocheck\n--!nolint\n--!native\n-- Généré par roblox/tools/js2luau.mjs depuis src/%s.js : ne pas modifier à la main.\n';
for (const file of readdirSync(join(tmp, 'out'))) {
  let lua = readFileSync(join(tmp, 'out', file), 'utf8');
  lua = lua.replace(/require\("([\w.]+)"\)/g, (_, p) => `require("./${p.replace(/\./g, '/')}")`);
  const name = file.replace(/\.lua$/, '');
  // conversion nombre → texte à la manière de JS (-0 donne "0", 3.0 donne "3"), ex. clés `${q},${r}`
  if (name === 'lualib_bundle') lua = '--!nocheck\n--!nolint\n' + lua;
  if (name !== 'lualib_bundle') lua = lua.replace(/\btostring\(/g, '__bit.str(');
  // three.js n'existe pas ici : les objets d'affichage créés au chargement (ex. un Euler de vehicles.js)
  // deviennent des coquilles vides, pour que les modules se chargent ; leurs fonctions d'affichage ne servent pas
  const stub = /\bTHREE\./.test(lua) ? 'local THREE = setmetatable({}, { __index = function(t, k) local c = { prototype = {} } c.prototype.__index = c.prototype c.prototype.____constructor = function() end rawset(t, k, c) return c end })\n' : '';
  if (name !== 'lualib_bundle') lua = head.replace('%s', name) + 'local __bit = require("./jsbit")\n' + stub + lua;
  else lua = '-- Bibliothèque d\'exécution de TypeScriptToLua (licence MIT), générée.\n' + lua;
  writeFileSync(join(out, name + '.luau'), lua);
}
writeFileSync(join(out, 'jsbit.luau'), readFileSync(join(here, 'jsbit.luau'), 'utf8'));
rmSync(tmp, { recursive: true, force: true });
console.log('modules traduits :', readdirSync(out).join(', '));

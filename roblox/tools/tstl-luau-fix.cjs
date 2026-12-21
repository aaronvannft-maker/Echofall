// Plugin TypeScriptToLua : corrige deux défauts de la cible Luau pour les expressions `a ? b : c`.
// 1. L'expression `if a then b else c` est imprimée sans parenthèses : dans `x + (k ? 1 : 2) + y`,
//    le `+ y` passait dans la branche else. On l'entoure toujours de parenthèses.
// 2. Les effets d'une branche (ex. `t[i++]`) étaient sortis avant l'expression, donc exécutés même si
//    la branche n'était pas choisie. Dans ce cas on passe par un vrai `if` et une variable temporaire.
const ts = require('typescript');
const lua = require('typescript-to-lua/dist/LuaAST');
const { transformInPrecedingStatementScope } = require('typescript-to-lua/dist/transformation/utils/preceding-statements');

module.exports = {
  visitors: {
    [ts.SyntaxKind.ConditionalExpression]: (expression, context) => {
      const condition = transformInPrecedingStatementScope(context, () => context.transformExpression(expression.condition));
      const whenTrue = transformInPrecedingStatementScope(context, () => context.transformExpression(expression.whenTrue));
      const whenFalse = transformInPrecedingStatementScope(context, () => context.transformExpression(expression.whenFalse));
      context.addPrecedingStatements(condition.precedingStatements);
      if (whenTrue.precedingStatements.length || whenFalse.precedingStatements.length) {
        const tmp = context.createTempNameForNode(expression.condition);
        context.addPrecedingStatements([
          lua.createVariableDeclarationStatement(tmp, undefined, expression.condition),
          lua.createIfStatement(
            condition.result,
            lua.createBlock([...whenTrue.precedingStatements, lua.createAssignmentStatement(lua.cloneIdentifier(tmp), whenTrue.result)]),
            lua.createBlock([...whenFalse.precedingStatements, lua.createAssignmentStatement(lua.cloneIdentifier(tmp), whenFalse.result)]),
            expression,
          ),
        ]);
        return lua.cloneIdentifier(tmp);
      }
      return lua.createParenthesizedExpression(lua.createConditionalExpression(condition.result, whenTrue.result, whenFalse.result, expression), expression);
    },
  },
};

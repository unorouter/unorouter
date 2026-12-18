// Project rules oxlint has no built-in for.
export default {
  meta: { name: "unorouter" },
  rules: {
    // SQLocal's transactionMutex deadlocks every later DB call if a statement inside the transaction throws.
    "no-sqlocal-transaction": {
      create(context) {
        return {
          CallExpression(node) {
            const callee = node.callee;
            if (
              callee.type === "MemberExpression" &&
              callee.property?.name === "transaction" &&
              /sql|local/i.test(callee.object?.name ?? "")
            ) {
              context.report({
                node,
                message:
                  "No sql.transaction() in client SQLocal code (transactionMutex deadlock). See CLAUDE.md rules.",
              });
            }
          },
        };
      },
    },
  },
};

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
    // Plain fetch on a caller chosen URL reaches the internal network, safe-fetch checks the target first.
    "no-unguarded-fetch": {
      create(context) {
        const filename = context.filename ?? context.getFilename();
        if (filename.endsWith("lib/config/safe-fetch.ts")) return {};
        const text = context.sourceCode.text;
        if (/^\s*(\/\/[^\n]*\n\s*)*["']use client["']/.test(text)) return {};
        const constantOrigin = (arg) => {
          if (arg.type === "Literal" && typeof arg.value === "string")
            return true;
          if (arg.type === "TemplateLiteral") {
            const head = arg.quasis[0]?.value.cooked ?? "";
            return /^(https:\/\/[^/${}]+\/|\/)/.test(head);
          }
          return false;
        };
        const escaped = (start) => {
          const lineStart = text.lastIndexOf("\n", start - 1) + 1;
          let lineEnd = text.indexOf("\n", start);
          if (lineEnd === -1) lineEnd = text.length;
          const prevStart = text.lastIndexOf("\n", lineStart - 2) + 1;
          const lines = text.slice(lineStart > 0 ? prevStart : 0, lineEnd);
          return /\/\/\s*fetch-ok:\s*\S/.test(lines);
        };
        return {
          CallExpression(node) {
            if (
              node.callee.type !== "Identifier" ||
              node.callee.name !== "fetch"
            )
              return;
            const arg = node.arguments[0];
            if (arg && constantOrigin(arg)) return;
            if (escaped(node.range?.[0] ?? node.start)) return;
            context.report({
              node,
              message:
                "fetch() on a non constant URL in server code. Use safe-fetch (src/lib/config/safe-fetch.ts) or mark a fixed internal target with // fetch-ok: <reason>.",
            });
          },
        };
      },
    },
  },
};

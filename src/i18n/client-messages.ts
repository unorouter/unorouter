import scopes from "@/i18n/client-scopes.generated.json";
import { rec } from "@/lib/utils/base";

type Messages = Record<string, unknown>;

/** "all" is for the signed in app, whose client tree is too dynamic to scan. */
export type ClientMessageScope = keyof typeof scopes | "all";

const CLIENT_STRIPPED_NAMESPACES = [
  "TERMS",
  "PRIVACY",
  "REFUND",
  "AUP",
  "IMPRESSUM",
  "WELL_KNOWN",
] as const;

const CLIENT_DOCS_KEPT = [
  "SETUP",
  "SETUP_GUIDE",
  "CC_SWITCH",
  "GENERATE_API_KEY",
  "GENERATE_API_KEY_DESC",
  "COPY_LINK",
  "LINK_COPIED",
  "OS",
] as const;

const CLIENT_DOCS_GUIDE_LEAVES = [
  "BADGE",
  "TITLE",
  "SUBTITLE",
  "CTA_SIGNUP",
  "CTA_DASHBOARD",
] as const;

const CLIENT_DOCS_CHAT_KEPT = ["COMMON", "INDEX"] as const;

const CLIENT_DOCS_PLATFORM_KEPT = ["COMMON", "INDEX"] as const;

function pruneDocsNamespace(
  source: unknown,
  keptSubtrees: readonly string[],
): Messages {
  const pruned: Messages = {};
  if (typeof source !== "object" || source === null) return pruned;
  const docs: Record<string, unknown> = { ...source };
  for (const key of keptSubtrees) {
    if (docs[key] !== undefined) pruned[key] = docs[key];
  }
  for (const [key, value] of Object.entries(docs)) {
    if (pruned[key] !== undefined) continue;
    const guide = rec(value);
    if (!guide || typeof guide.TITLE !== "string") continue;
    const leaves: Messages = {};
    for (const leaf of CLIENT_DOCS_GUIDE_LEAVES) {
      if (guide[leaf] !== undefined) leaves[leaf] = guide[leaf];
    }
    pruned[key] = leaves;
  }
  return pruned;
}

function pruneAppMessages(messages: Messages): Messages {
  const prunedDocs = pruneDocsNamespace(messages.DOCS, CLIENT_DOCS_KEPT);
  const prunedDocsChat = pruneDocsNamespace(
    messages.DOCS_CHAT,
    CLIENT_DOCS_CHAT_KEPT,
  );
  const prunedDocsPlatform = pruneDocsNamespace(
    messages.DOCS_PLATFORM,
    CLIENT_DOCS_PLATFORM_KEPT,
  );

  const pruned: Messages = {
    ...messages,
    DOCS: prunedDocs,
    DOCS_CHAT: prunedDocsChat,
    DOCS_PLATFORM: prunedDocsPlatform,
  };
  for (const ns of CLIENT_STRIPPED_NAMESPACES) {
    delete pruned[ns];
  }
  const blog = rec(messages.BLOG);
  if (blog)
    pruned.BLOG = Object.fromEntries(
      Object.entries(blog).filter((entry) => entry[0] !== "POSTS"),
    );
  // WEBMCP_TOOLS resolves these in a client effect, so stripping all of
  // WELL_KNOWN (4096 bytes) threw MISSING_MESSAGE; keeping the two leaves costs 1114.
  const mcp = rec(rec(messages.WELL_KNOWN)?.MCP);
  if (mcp)
    pruned.WELL_KNOWN = { MCP: { TOOLS: mcp.TOOLS, RESULTS: mcp.RESULTS } };
  return pruned;
}

function pickInto(
  target: Messages,
  source: Messages,
  path: string[],
  prefix: string | null,
) {
  const [head, ...rest] = path;
  if (head === undefined) {
    for (const [key, value] of Object.entries(source)) {
      if (prefix === null || key.startsWith(prefix)) target[key] = value;
    }
    return;
  }
  const value = source[head];
  if (value === undefined) return;
  if (rest.length === 0 && prefix === null) {
    target[head] = value;
    return;
  }
  const child = rec(value);
  if (!child) return;
  const next: Messages = { ...rec(target[head]) };
  pickInto(next, child, rest, prefix);
  target[head] = next;
}

/** A selector is a key path (its whole subtree) or a path ending in `*`, a
 * prefix of the last segment's name. */
export function pickMessages(
  messages: Messages,
  selectors: readonly string[],
): Messages {
  const picked: Messages = {};
  for (const selector of selectors) {
    const partial = selector.endsWith("*");
    const segments = (partial ? selector.slice(0, -1) : selector).split(".");
    const prefix = partial ? (segments.pop() ?? "") : null;
    pickInto(picked, messages, segments, prefix);
  }
  return picked;
}

const cache = new Map<string, Messages>();

// Dev keeps every message, so a key added since the last scan renders instead
// of throwing. `bun run build` rescans before every production build.
export function clientMessages(
  messages: Messages,
  locale: string,
  scope: ClientMessageScope,
): Messages {
  if (process.env.NODE_ENV !== "production") return messages;
  const id = `${locale}|${scope}`;
  const hit = cache.get(id);
  if (hit) return hit;
  const picked =
    scope === "all"
      ? pruneAppMessages(messages)
      : pickMessages(messages, scopes[scope]);
  cache.set(id, picked);
  return picked;
}

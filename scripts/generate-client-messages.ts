#!/usr/bin/env bun
import { log } from "console";
import {
  existsSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "fs";
import { dirname, join, relative, resolve } from "path";
import { transform } from "sucrase";

// Static scan of every module a route scope can load in the browser. Each
// literal that starts with a message namespace keeps that key. A literal that
// names a whole subtree is a runtime prefix, so it keeps only the leaves some
// `${prefix}.LEAF` in the same scope joins it with.

const root = resolve(import.meta.dirname, "..");
const src = join(root, "src");
const localeDir = join(src, "app/[locale]");
const outFile = join(src, "i18n/client-scopes.generated.json");

type Tree = { [key: string]: unknown };
const isTree = (value: unknown): value is Tree =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const en: unknown = JSON.parse(
  readFileSync(join(root, "public/i18n/en.json"), "utf8"),
);
if (!isTree(en)) throw new Error("en.json is not an object");
const namespaces = new Set(Object.keys(en));

const IMPORT = /(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)["']([^"']+)["']/g;

type Usage = { keys: Set<string>; suffixes: Set<string> };
type ModuleInfo = {
  imports: string[];
  client: boolean;
  all: Usage;
  // Server modules translate with their own full messages, so only what they
  // hand to client components (anything not passed straight to t()) counts.
  handedOn: Usage;
};

const SUFFIXES = ["", ".ts", ".tsx", "/index.ts", "/index.tsx"];

function resolveImport(spec: string, from: string): string | null {
  let base: string;
  if (spec.startsWith("@/")) base = join(src, spec.slice(2));
  else if (spec.startsWith(".")) base = join(dirname(from), spec);
  else return null;
  for (const suffix of SUFFIXES) {
    const file = base + suffix;
    if (/\.tsx?$/.test(file) && existsSync(file) && statSync(file).isFile())
      return file;
  }
  return null;
}

const T_CALL = /(\bt(?:\.rich|\.markup|\.has)?\(\s*)?/.source;
// A quoted dotted path, ended by its closing quote or by `${` (then the last
// segment is only a name prefix).
const KEY_LITERAL = new RegExp(
  `${T_CALL}["'\`]([A-Z][A-Z0-9_]*(?:\\.[A-Z0-9_-]*)*)(\\$\\{|["'\`])`,
  "g",
);
const TEMPLATE = new RegExp(`${T_CALL}\`((?:[^\`\\\\]|\\\\.)*)\``, "g");
const DOT_STRING = /(\bt\(\s*[\w.]+\s*\+\s*)?["'](\.[A-Z][A-Z0-9_-]*)["']/g;
// `${prefix}.LEAF`, `${prefix}.LEAF_${n}` or `${prefix}.${leaf}` (any leaf).
const JOIN = /(?:\}|^)\.([A-Z][A-Z0-9_]*)?(\$\{)?/g;
const KEY_CAST = /^\s*as\s+(?:TranslationKey|Parameters<typeof t)/;

// Doc and blog registries list every key of every guide and post, but client
// code (nav, search, docs tabs) reads only a page's title leaves. The bodies
// render on the server. A page is a subtree below namespace level with a TITLE.
const REGISTRIES = new Set(
  [
    "i18n/registry.ts",
    "components/pages/docs/setup-guides.ts",
    "components/pages/docs/doc-registry.ts",
    "components/pages/docs/chat/chat-docs.ts",
    "components/pages/docs/platform/platform-docs.ts",
  ].map((file) => join(src, file)),
);
const PAGE_LEAVES = ["TITLE", "SUBTITLE", "BADGE"];

const isPage = (value: unknown): value is Tree =>
  isTree(value) && typeof value.TITLE === "string";

// `DOCS_CHAT.${name}` expands over every child the prefix matches.
function registryKeys(path: string, partial: boolean): string[] {
  const dot = path.lastIndexOf(".");
  const parent = partial ? path.slice(0, dot) : path;
  const node = lookup(parent);
  const candidates = !partial
    ? [path]
    : isTree(node)
      ? Object.keys(node)
          .filter((child) => child.startsWith(path.slice(dot + 1)))
          .map((child) => `${parent}.${child}`)
      : [];
  return candidates.flatMap((key) => {
    const segments = key.split(".");
    const value = lookup(key);
    if (value === undefined) return [];
    if (segments.length > 1 && isPage(value))
      return PAGE_LEAVES.filter((leaf) => leaf in value).map(
        (leaf) => `${key}.${leaf}`,
      );
    const insidePage = segments
      .slice(2)
      .some((_, i) => isPage(lookup(segments.slice(0, i + 2).join("."))));
    return insidePage && !PAGE_LEAVES.includes(segments.at(-1) ?? "")
      ? []
      : [key];
  });
}

const modules = new Map<string, ModuleInfo>();

function emptyUsage(): Usage {
  return { keys: new Set(), suffixes: new Set() };
}

function moduleInfo(file: string): ModuleInfo {
  const cached = modules.get(file);
  if (cached) return cached;
  const source = readFileSync(file, "utf8");
  // Stripping types also drops type-only imports from the module graph.
  const code = transform(source, {
    transforms: file.endsWith(".tsx") ? ["typescript", "jsx"] : ["typescript"],
    jsxRuntime: "preserve",
    disableESTransforms: true,
  }).code;
  const imports = [...code.matchAll(IMPORT)]
    .map((match) => resolveImport(match[1], file))
    .filter((entry) => entry !== null);
  const all = emptyUsage();
  const handedOn = emptyUsage();
  const add = (kind: keyof Usage, value: string, translated: boolean) => {
    all[kind].add(value);
    if (!translated) handedOn[kind].add(value);
  };

  for (const match of code.matchAll(KEY_LITERAL)) {
    const path = match[2];
    if (!namespaces.has(path.split(".")[0])) continue;
    const partial = match[3] === "${";
    if (REGISTRIES.has(file)) {
      for (const key of registryKeys(path, partial))
        add("keys", key, Boolean(match[1]));
      continue;
    }
    add("keys", partial ? `${path}*` : path, Boolean(match[1]));
  }
  // Only the source keeps the cast that tells a key from a filename.
  const castTemplates = new Set(
    [...source.matchAll(TEMPLATE)]
      .filter((m) => KEY_CAST.test(source.slice((m.index ?? 0) + m[0].length)))
      .map((m) => m[2]),
  );
  const joins = [
    // A cast key builder in a server module feeds that module's own t().
    ...[...code.matchAll(TEMPLATE)].map((m) => ({
      body: m[2],
      translated: Boolean(m[1]) || castTemplates.has(m[2]),
      key: Boolean(m[1]) || castTemplates.has(m[2]),
    })),
    ...[...code.matchAll(DOT_STRING)].map((m) => ({
      body: m[2],
      translated: Boolean(m[1]),
      key: true,
    })),
  ];
  for (const entry of joins) {
    for (const match of entry.body.matchAll(JOIN)) {
      if (!match[1] && !entry.key) continue;
      const leaf = match[1] ?? "";
      const suffix = match[2] || !match[1] ? `${leaf}*` : leaf;
      add("suffixes", suffix, entry.translated);
    }
  }

  const info: ModuleInfo = {
    imports,
    client: /^\s*["']use client["']/.test(code),
    all,
    handedOn,
  };
  modules.set(file, info);
  return info;
}

function lookup(path: string): unknown {
  let node: unknown = en;
  for (const segment of path.split(".")) {
    if (!isTree(node)) return undefined;
    node = node[segment];
  }
  return node;
}

function scopeKeys(entries: string[]): string[] {
  const visited = new Set<string>();
  const usage = emptyUsage();
  const stack = entries.map((file) => ({ file, client: false }));
  while (stack.length > 0) {
    const current = stack.pop();
    if (!current) break;
    const info = moduleInfo(current.file);
    const client = current.client || info.client;
    const id = `${current.file}|${client}`;
    if (visited.has(id)) continue;
    visited.add(id);
    // A server .ts module feeds server t() calls. Only JSX hands a key on.
    const used = client
      ? info.all
      : current.file.endsWith(".tsx")
        ? info.handedOn
        : emptyUsage();
    for (const key of used.keys) usage.keys.add(key);
    for (const suffix of used.suffixes) usage.suffixes.add(suffix);
    for (const file of info.imports) stack.push({ file, client });
  }

  const anyLeaf = usage.suffixes.has("*");
  const keys = new Set<string>();
  for (const key of usage.keys) {
    const node = key.endsWith("*") ? undefined : lookup(key);
    if (anyLeaf || !isTree(node)) {
      keys.add(key);
      continue;
    }
    for (const suffix of usage.suffixes) {
      const name = suffix.endsWith("*") ? suffix.slice(0, -1) : suffix;
      const matches = Object.keys(node).some((child) =>
        suffix.endsWith("*") ? child.startsWith(name) : child === name,
      );
      if (matches) keys.add(`${key}.${suffix}`);
    }
  }
  return minimize([...keys]);
}

function covers(selector: string, key: string) {
  if (selector.endsWith("*")) return key.startsWith(selector.slice(0, -1));
  return key === selector || key.startsWith(`${selector}.`);
}

function minimize(keys: string[]) {
  const sorted = keys.toSorted();
  return sorted.filter(
    (key) => !sorted.some((other) => other !== key && covers(other, key)),
  );
}

const ROUTE_FILES =
  /(?:^|\/)(?:page|layout|error|not-found|template|loading|default)\.tsx$/;

function routeFiles(dir: string) {
  return readdirSync(dir, { recursive: true, encoding: "utf8" })
    .filter((file) => ROUTE_FILES.test(file))
    .map((file) => join(dir, file));
}

// A route file that renders <LanguageProvider scope="<its own dir>"> opens a
// scope. The scope owns every route below it that no deeper scope claims.
const SCOPE_MARK = /<LanguageProvider\s+scope="([^"]+)"/;

const claims = new Map<string, string>();
for (const file of routeFiles(localeDir)) {
  const scope = readFileSync(file, "utf8").match(SCOPE_MARK)?.[1];
  if (scope === undefined) continue;
  const dir = relative(localeDir, dirname(file));
  if (scope !== "all" && scope !== dir)
    throw new Error(`${relative(root, file)} must use scope="${dir}"`);
  claims.set(dir, scope);
}

function owner(file: string) {
  let dir = relative(localeDir, dirname(file));
  while (dir !== "." && dir !== "") {
    if (claims.has(dir)) return dir;
    dir = dirname(dir);
  }
  return "root";
}

const routes = new Map<string, string[]>([["root", []]]);
for (const file of routeFiles(localeDir)) {
  const scope = owner(file);
  routes.set(scope, [...(routes.get(scope) ?? []), file]);
}

const result: Record<string, string[]> = {};
for (const [scope, entries] of [...routes].toSorted()) {
  if (claims.get(scope) === "all") continue;
  const keys = scopeKeys(entries);
  result[scope] = keys;
  log(
    `client-messages: ${scope} ${keys.length} keys, ${entries.length} routes`,
  );
}

const output = `${JSON.stringify(result, null, 2)}\n`;
if (!existsSync(outFile) || readFileSync(outFile, "utf8") !== output) {
  writeFileSync(outFile, output);
  log(`client-messages: wrote ${relative(root, outFile)}`);
}

import {
  parseLorebook,
  serializeLorebook,
  type CCv3CharacterBook,
  type CCv3LorebookEntry,
  type LorebookFormat,
} from "@character-foundry/character-foundry/lorebook";

export type ParsedLorebook = {
  name: string;
  description?: string;
  scanDepth?: number;
  tokenBudget?: number;
  recursiveScanning?: boolean;
  entries: Array<{
    comment?: string;
    keys: string[];
    secondaryKeys?: string[];
    content: string;
    constant: boolean;
    selective: boolean;
    priority: number;
    enabled: boolean;
    orderIndex: number;
  }>;
};

// The parser invents these when a file carries no name of its own.
const PLACEHOLDER_NAMES = new Set([
  "Lorebook",
  "Imported Lorebook",
  "Risu Lorebook",
  "Unknown Lorebook",
  "Wyvern Lorebook",
]);

function nameField(obj: unknown): string {
  if (!obj || typeof obj !== "object" || !("name" in obj)) return "";
  return typeof obj.name === "string" ? obj.name.trim() : "";
}

export function parseLorebookJson(
  raw: unknown,
  fallbackName = "Imported lorebook",
): ParsedLorebook | null {
  if (!raw || typeof raw !== "object") return null;

  let parsed;
  try {
    parsed = parseLorebook(new TextEncoder().encode(JSON.stringify(raw)));
  } catch {
    return null;
  }

  if (!parsed.book.entries || parsed.book.entries.length === 0) return null;

  const entries: ParsedLorebook["entries"] = [];
  parsed.book.entries.forEach((e: CCv3LorebookEntry, i: number) => {
    if (!e.content) return;
    const keys = e.keys ?? [];
    if (keys.length === 0 && !e.constant) return;

    entries.push({
      comment:
        typeof e.comment === "string" && e.comment ? e.comment : undefined,
      keys,
      secondaryKeys:
        Array.isArray(e.secondary_keys) && e.secondary_keys.length > 0
          ? e.secondary_keys
          : undefined,
      content: e.content,
      constant: e.constant ?? false,
      selective: e.selective ?? false,
      priority: e.priority ?? 100,
      enabled: e.enabled,
      orderIndex: typeof e.insertion_order === "number" ? e.insertion_order : i,
    });
  });

  if (entries.length === 0) return null;

  return {
    // SillyTavern keeps a card book's title only in originalData.
    name:
      nameField(raw) ||
      ("originalData" in raw ? nameField(raw.originalData) : "") ||
      (PLACEHOLDER_NAMES.has(nameField(parsed.book))
        ? ""
        : nameField(parsed.book)) ||
      fallbackName,
    description: parsed.book.description,
    scanDepth: parsed.book.scan_depth,
    tokenBudget: parsed.book.token_budget,
    recursiveScanning: parsed.book.recursive_scanning,
    entries,
  };
}

const BOOK_PREFIX = /^\[([^\]\n]{1,120})\]\s*/;

// Lumiverse exports several books as one, tagging each entry "[Book] title".
export function splitMergedLorebook(book: ParsedLorebook): ParsedLorebook[] {
  const merged =
    /^Merged Lorebook\b/i.test(book.name) ||
    /^Merged from:/i.test(book.description ?? "");
  if (!merged) return [book];
  const tagged = book.entries.filter((e) => BOOK_PREFIX.test(e.comment ?? ""));
  if (tagged.length < book.entries.length * 0.9) return [book];
  const books = new Map<string, ParsedLorebook["entries"]>();
  for (const e of book.entries) {
    const m = BOOK_PREFIX.exec(e.comment ?? "");
    const name = m?.[1]?.trim() || book.name;
    const rest = m ? (e.comment ?? "").slice(m[0].length).trim() : e.comment;
    books.set(name, [
      ...(books.get(name) ?? []),
      { ...e, comment: rest || undefined },
    ]);
  }
  if (books.size < 2) return [book];
  return [...books].map(([name, entries]) => ({
    ...book,
    name,
    description: undefined,
    entries,
  }));
}

export function serializeLorebookForExport(
  book: {
    name: string;
    description: string | null;
    scanDepth: number | null;
    tokenBudget: number | null;
    recursiveScanning: boolean | null;
  },
  entries: Array<{
    comment: string | null;
    keys: string[];
    secondaryKeys: string[] | null;
    content: string;
    constant: boolean | null;
    selective: boolean | null;
    priority: number | null;
    enabled: boolean | null;
    orderIndex: number | null;
  }>,
  format: LorebookFormat = "sillytavern",
): string {
  const ccv3Entries: CCv3LorebookEntry[] = entries.map((e, i) => ({
    keys: e.keys,
    content: e.content,
    comment: e.comment ?? undefined,
    enabled: e.enabled ?? true,
    insertion_order: e.orderIndex ?? i,
    secondary_keys: e.secondaryKeys ?? undefined,
    constant: e.constant ?? false,
    selective: e.selective ?? false,
    priority: e.priority ?? 100,
  }));

  const ccv3Book: CCv3CharacterBook = {
    name: book.name,
    description: book.description ?? undefined,
    scan_depth: book.scanDepth ?? undefined,
    token_budget: book.tokenBudget ?? undefined,
    recursive_scanning: book.recursiveScanning ?? undefined,
    entries: ccv3Entries,
  };

  return serializeLorebook(ccv3Book, format, undefined, true);
}

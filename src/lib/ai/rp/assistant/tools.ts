"use client";

import { dynamicTool, jsonSchema, type ToolSet } from "ai";
import { t } from "elysia";
import type { TSchema } from "@sinclair/typebox";
import { Value } from "@sinclair/typebox/value";
import { asc, eq } from "drizzle-orm";
import {
  characterStore,
  lorebookEntryStore,
  lorebookStore,
  presetStore,
} from "@/lib/db/client/data/rp/rp";
import {
  conversationStore,
  readLocalConversationBindings,
} from "@/lib/db/client/data/chat/chat";
import { requireLocalDb } from "@/lib/db/client/data/table-store";
import { lorebookEntries } from "@/lib/db/schema/shared";
import { samplingPresetBody } from "@/lib/validation/rp";
import { parseTriggerScripts } from "@/lib/ai/chat/triggers/vm";
import { jsonArray, rec, uid } from "@/lib/utils/base";
import { dayjs } from "@/lib/utils/format/date";

export type AssistantChange = {
  tool: string;
  target: string;
  before: Record<string, unknown>;
  after: Record<string, unknown>;
};

export type AssistantItem =
  | { kind: "user"; text: string }
  | { kind: "assistant"; text: string }
  | {
      kind: "change";
      id: number;
      change: AssistantChange;
      status: "pending" | "applied" | "rejected";
    };

export type AssistantToolContext = {
  hideNames: boolean;
  approve: (change: AssistantChange) => Promise<boolean>;
  onWrite: (kind: "character" | "preset" | "lorebook", id: string) => void;
};

type AssistantTool = {
  name: string;
  description: string;
  input: TSchema;
  execute: (input: unknown, ctx: AssistantToolContext) => Promise<unknown>;
};

const ENTRY_PREVIEW = 300;
const ENTRY_PAGE = 100;

const CHARACTER_FIELDS = [
  "name",
  "description",
  "personality",
  "scenario",
  "firstMessage",
  "alternateGreetings",
  "exampleMessages",
  "systemPrompt",
  "postHistoryInstructions",
  "tags",
  "triggers",
  "regexScripts",
] as const;

const REGEX_MODES = ["editinput", "editoutput", "editprocess", "editdisplay"];

const regexScript = t.Object({
  comment: t.Optional(t.String()),
  in: t.String({ minLength: 1 }),
  out: t.String(),
  type: t.Union(REGEX_MODES.map((m) => t.Literal(m))),
  flag: t.Optional(t.String()),
  ableFlag: t.Optional(t.Boolean()),
});

const characterPatch = t.Partial(
  t.Object({
    name: t.String({ minLength: 1, maxLength: 200 }),
    description: t.String(),
    personality: t.String(),
    scenario: t.String(),
    firstMessage: t.String(),
    alternateGreetings: t.Array(t.String()),
    exampleMessages: t.String(),
    systemPrompt: t.String(),
    postHistoryInstructions: t.String(),
    tags: t.Array(t.String()),
    triggers: t.Array(t.Record(t.String(), t.Unknown())),
    regexScripts: t.Array(regexScript),
  }),
);

const presetPatch = t.Partial(
  t.Composite([
    t.Omit(samplingPresetBody, ["isDefault", "regexScripts", "triggers"]),
    t.Object({
      regexScripts: t.Array(regexScript),
      triggers: t.Array(t.Record(t.String(), t.Unknown())),
    }),
  ]),
);

// Shared by characters and presets: both hold regex and trigger script lists.
function badScripts(patch: Record<string, unknown>) {
  const regexErr = badRegex(patch.regexScripts);
  if (regexErr) return regexErr;
  if (
    patch.triggers !== undefined &&
    parseTriggerScripts(patch.triggers).length !==
      jsonArray(patch.triggers).length
  )
    return "every trigger needs a valid type (start, input, output, display, request, manual) and an effect array";
  return null;
}

const entryFields = t.Object({
  comment: t.Optional(t.String()),
  keys: t.Optional(t.Array(t.String())),
  secondaryKeys: t.Optional(t.Array(t.String())),
  content: t.Optional(t.String()),
  constant: t.Optional(t.Boolean()),
  selective: t.Optional(t.Boolean()),
  enabled: t.Optional(t.Boolean()),
  priority: t.Optional(t.Integer()),
  orderIndex: t.Optional(t.Integer()),
  matchWholeWords: t.Optional(t.Boolean()),
  injectionRole: t.Optional(
    t.Union([t.Literal("system"), t.Literal("user"), t.Literal("assistant")]),
  ),
});

function badRegex(scripts: unknown) {
  for (const raw of jsonArray(scripts)) {
    const s = rec(raw);
    const flags = s?.ableFlag && typeof s.flag === "string" ? s.flag : "g";
    try {
      new RegExp(
        String(s?.in),
        flags.replace(/<[^>]*>/g, "").replace(/[^dgimsuvy]/g, ""),
      );
    } catch (e) {
      return `regex "${String(s?.in)}" does not compile: ${e instanceof Error ? e.message : String(e)}`;
    }
  }
  return null;
}

function check<T extends TSchema>(schema: T, value: unknown) {
  if (Value.Check(schema, value)) return null;
  const first = Value.Errors(schema, value).First();
  return first ? `${first.path || "input"}: ${first.message}` : "invalid input";
}

function pick(row: Record<string, unknown>, keys: string[]) {
  const out: Record<string, unknown> = {};
  for (const k of keys) out[k] = row[k] ?? null;
  return out;
}

function stripMeta(row: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) {
    if (k === "createdAt" || k === "updatedAt" || k.endsWith("MediaId"))
      continue;
    out[k] = v;
  }
  return out;
}

const idInput = t.Object({ id: t.String() });

async function presetForChat(convId: string | null) {
  const conv = convId ? await conversationStore.get(convId) : null;
  if (conv?.presetId) return presetStore.get(conv.presetId);
  const all = (await presetStore.list()) ?? [];
  return all.find((p) => p.isDefault) ?? null;
}

// Like Risu's auxiliary model: the preset's utility model when one is set.
export async function assistantUtilityModel(convId: string | null) {
  const preset = await presetForChat(convId);
  return preset?.utilityModel
    ? { model: preset.utilityModel, group: preset.utilityGroup ?? null }
    : null;
}

type ItemKind = "character" | "preset" | "lorebook";

const LIST_CAP = 50;

async function listNames(kind: ItemKind) {
  const store =
    kind === "character"
      ? characterStore
      : kind === "preset"
        ? presetStore
        : lorebookStore;
  const rows = (await store.list()) ?? [];
  return rows.map((r) => ({ id: r.id, name: r.name }));
}

async function namesOf<T extends { id: string; name: string }>(
  ids: string[],
  get: (id: string) => Promise<T | null>,
) {
  const rows = await Promise.all(ids.map(get));
  return rows.flatMap((r) => (r ? [{ id: r.id, name: r.name }] : []));
}

// Sent with every turn so a typical change needs no lookup call: free models
// allow about one request a minute.
export async function assistantSnapshot(
  convId: string | null,
  model: string,
  hideNames: boolean,
) {
  const preset = await presetForChat(convId);
  const bindings = convId ? await readLocalConversationBindings(convId) : null;
  const capped = async (kind: ItemKind) => {
    const all = await listNames(kind);
    return all.length > LIST_CAP
      ? { first: all.slice(0, LIST_CAP), total: all.length }
      : all;
  };
  const snapshot = {
    openChat: convId
      ? {
          model,
          preset: preset ? { id: preset.id, name: preset.name } : null,
          characters: await namesOf(
            (bindings?.conversationCharacters ?? []).map((c) => c.characterId),
            characterStore.get,
          ),
          lorebooks: await namesOf(
            (bindings?.conversationLorebooks ?? []).map((l) => l.lorebookId),
            lorebookStore.get,
          ),
        }
      : null,
    defaultPreset:
      preset && !convId ? { id: preset.id, name: preset.name } : null,
    presets: await capped("preset"),
    characters: await capped("character"),
    lorebooks: await capped("lorebook"),
  };
  return hideNames ? dropNames(snapshot) : snapshot;
}

// Names of cards, books and presets are often explicit, and a model that sees
// them may refuse even a settings-only task.
function dropNames(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(dropNames);
  const obj = rec(value);
  if (!obj) return value;
  return Object.fromEntries(
    Object.entries(obj)
      .filter(([k]) => k !== "name")
      .map(([k, v]) => [k, dropNames(v)]),
  );
}

const TOOLS: AssistantTool[] = [
  {
    name: "list_items",
    description:
      "List all of the user's characters, presets or lorebooks (id and name). Only needed when the snapshot says a list was cut.",
    input: t.Object({
      kind: t.Union([
        t.Literal("character"),
        t.Literal("preset"),
        t.Literal("lorebook"),
      ]),
    }),
    execute: async (input, ctx) => {
      const kind = rec(input)?.kind;
      const rows = await listNames(
        kind === "character" || kind === "preset" ? kind : "lorebook",
      );
      return ctx.hideNames ? dropNames(rows) : rows;
    },
  },
  {
    name: "get_character",
    description:
      "Read a character card, including its regex scripts and trigger scripts.",
    input: idInput,
    execute: async (input) => {
      const row = await characterStore.get(String(rec(input)?.id));
      return row ? stripMeta(row) : { error: "character not found" };
    },
  },
  {
    name: "get_preset",
    description:
      "Read a preset: sampling settings, prompts, prefill and flags.",
    input: idInput,
    execute: async (input) => {
      const row = await presetStore.get(String(rec(input)?.id));
      return row ? stripMeta(row) : { error: "preset not found" };
    },
  },
  {
    name: "get_lorebook",
    description: `Read a lorebook and its entries. Entry content is cut to ${ENTRY_PREVIEW} characters; use get_lorebook_entry for the full text. Returns ${ENTRY_PAGE} entries per call, pass offset for more, or search to filter by key, comment or content.`,
    input: t.Object({
      id: t.String(),
      offset: t.Optional(t.Integer({ minimum: 0 })),
      search: t.Optional(t.String()),
    }),
    execute: async (input) => {
      const args = rec(input);
      const id = String(args?.id);
      const book = await lorebookStore.get(id);
      if (!book) return { error: "lorebook not found" };
      const local = await requireLocalDb();
      const rows = await local.db
        .select()
        .from(lorebookEntries)
        .where(eq(lorebookEntries.lorebookId, id))
        .orderBy(asc(lorebookEntries.orderIndex));
      const needle =
        typeof args?.search === "string" ? args.search.toLowerCase() : "";
      const hits = needle
        ? rows.filter((r) =>
            [r.comment ?? "", r.content, ...r.keys].some((s) =>
              s.toLowerCase().includes(needle),
            ),
          )
        : rows;
      const offset = typeof args?.offset === "number" ? args.offset : 0;
      return {
        ...stripMeta(book),
        totalEntries: rows.length,
        matched: hits.length,
        offset,
        entries: hits.slice(offset, offset + ENTRY_PAGE).map((r) => ({
          id: r.id,
          comment: r.comment,
          keys: r.keys,
          constant: r.constant,
          enabled: r.enabled,
          content:
            r.content.length > ENTRY_PREVIEW
              ? `${r.content.slice(0, ENTRY_PREVIEW)}...`
              : r.content,
        })),
      };
    },
  },
  {
    name: "get_lorebook_entry",
    description: "Read one lorebook entry in full.",
    input: idInput,
    execute: async (input) => {
      const row = await lorebookEntryStore.get(String(rec(input)?.id));
      return row ? stripMeta(row) : { error: "entry not found" };
    },
  },
  {
    name: "update_character",
    description:
      "Change fields of a character. Only the fields in patch change. regexScripts and triggers replace the whole list, so send every script that should remain. The user approves the change before it is saved.",
    input: t.Object({ id: t.String(), patch: characterPatch }),
    execute: async (input, ctx) => {
      const args = rec(input);
      const id = String(args?.id);
      const patch = rec(args?.patch) ?? {};
      const err = check(characterPatch, patch);
      if (err) return { error: err };
      const scriptErr = badScripts(patch);
      if (scriptErr) return { error: scriptErr };
      const row = await characterStore.get(id);
      if (!row) return { error: "character not found" };
      const keys = Object.keys(patch).filter((k) =>
        CHARACTER_FIELDS.some((f) => f === k),
      );
      if (keys.length === 0) return { error: "patch changes nothing" };
      const ok = await ctx.approve({
        tool: "update_character",
        target: row.name,
        before: pick(row, keys),
        after: pick(patch, keys),
      });
      if (!ok) return { saved: false, reason: "the user rejected this change" };
      await characterStore.update(id, {
        ...pick(patch, keys),
        updatedAt: dayjs().toDate(),
      });
      ctx.onWrite("character", id);
      return { saved: true };
    },
  },
  {
    name: "update_preset",
    description:
      "Change fields of an existing preset, including its regexScripts and triggers, which apply in every chat using it. Only the fields in patch change, and a script list replaces the whole list. The user approves the change before it is saved.",
    input: t.Object({ id: t.String(), patch: presetPatch }),
    execute: async (input, ctx) => {
      const args = rec(input);
      const id = String(args?.id);
      const patch = rec(args?.patch) ?? {};
      const err = check(presetPatch, patch) ?? badScripts(patch);
      if (err) return { error: err };
      const row = await presetStore.get(id);
      if (!row) return { error: "preset not found" };
      const keys = Object.keys(patch);
      if (keys.length === 0) return { error: "patch changes nothing" };
      const ok = await ctx.approve({
        tool: "update_preset",
        target: row.name,
        before: pick(row, keys),
        after: pick(patch, keys),
      });
      if (!ok) return { saved: false, reason: "the user rejected this change" };
      await presetStore.update(id, { ...patch, updatedAt: dayjs().toDate() });
      ctx.onWrite("preset", id);
      return { saved: true };
    },
  },
  {
    name: "create_preset",
    description:
      "Create a new preset, optionally as a copy of an existing one (basedOnId) with patch applied on top. Prefer this over overwriting when the user asks for a preset tuned for a model. The user approves it before it is saved.",
    input: t.Object({
      name: t.String({ minLength: 1, maxLength: 200 }),
      basedOnId: t.Optional(t.String()),
      patch: t.Optional(presetPatch),
    }),
    execute: async (input, ctx) => {
      const args = rec(input);
      const patch = rec(args?.patch) ?? {};
      const err = check(presetPatch, patch) ?? badScripts(patch);
      if (err) return { error: err };
      const base =
        typeof args?.basedOnId === "string"
          ? await presetStore.get(args.basedOnId)
          : null;
      if (typeof args?.basedOnId === "string" && !base)
        return { error: "base preset not found" };
      const name = String(args?.name);
      const ok = await ctx.approve({
        tool: "create_preset",
        target: name,
        before: base ? { basedOn: base.name } : {},
        after: { name, ...patch },
      });
      if (!ok) return { saved: false, reason: "the user rejected this preset" };
      const id = uid();
      const now = dayjs().toDate();
      await presetStore.upsert({
        ...(base ? stripMeta(base) : {}),
        ...patch,
        id,
        name,
        isDefault: false,
        isFavorite: false,
        createdAt: now,
        updatedAt: now,
      });
      ctx.onWrite("preset", id);
      return { saved: true, id };
    },
  },
  {
    name: "upsert_lorebook_entry",
    description:
      "Add a lorebook entry (omit entryId) or change one (pass entryId; only the given fields change). The user approves it before it is saved.",
    input: t.Object({
      lorebookId: t.String(),
      entryId: t.Optional(t.String()),
      fields: entryFields,
    }),
    execute: async (input, ctx) => {
      const args = rec(input);
      const lorebookId = String(args?.lorebookId);
      const fields = rec(args?.fields) ?? {};
      const err = check(entryFields, fields);
      if (err) return { error: err };
      const book = await lorebookStore.get(lorebookId);
      if (!book) return { error: "lorebook not found" };
      const entryId = typeof args?.entryId === "string" ? args.entryId : null;
      const existing = entryId ? await lorebookEntryStore.get(entryId) : null;
      if (entryId && existing?.lorebookId !== lorebookId)
        return { error: "entry not found in this lorebook" };
      const keys = Object.keys(fields);
      const ok = await ctx.approve({
        tool: existing ? "update_lorebook_entry" : "add_lorebook_entry",
        target: book.name,
        before: existing ? pick(existing, keys) : {},
        after: fields,
      });
      if (!ok) return { saved: false, reason: "the user rejected this entry" };
      const now = dayjs().toDate();
      const id = existing?.id ?? uid();
      if (existing) {
        await lorebookEntryStore.update(id, { ...fields, updatedAt: now });
      } else {
        await lorebookEntryStore.upsert({
          keys: [],
          content: "",
          ...fields,
          id,
          lorebookId,
          createdAt: now,
          updatedAt: now,
        });
      }
      ctx.onWrite("lorebook", lorebookId);
      return { saved: true, id };
    },
  },
  {
    name: "delete_lorebook_entry",
    description: "Delete one lorebook entry. The user approves it first.",
    input: idInput,
    execute: async (input, ctx) => {
      const id = String(rec(input)?.id);
      const row = await lorebookEntryStore.get(id);
      if (!row) return { error: "entry not found" };
      const book = await lorebookStore.get(row.lorebookId);
      const ok = await ctx.approve({
        tool: "delete_lorebook_entry",
        target: book?.name ?? row.lorebookId,
        before: pick(row, ["comment", "keys", "content"]),
        after: {},
      });
      if (!ok) return { saved: false, reason: "the user rejected the delete" };
      await lorebookEntryStore.drop(id);
      ctx.onWrite("lorebook", row.lorebookId);
      return { deleted: true };
    },
  },
];

export function buildAssistantTools(ctx: AssistantToolContext): ToolSet {
  const set: ToolSet = {};
  for (const tool of TOOLS) {
    set[tool.name] = dynamicTool({
      description: tool.description,
      inputSchema: jsonSchema(tool.input),
      execute: (input) => tool.execute(input, ctx),
    });
  }
  return set;
}

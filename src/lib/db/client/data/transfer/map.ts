import { isStringArray, rec, recArr, uid } from "@/lib/utils/base";
import type {
  LocalAnyRow,
  NativeImport,
  OrpgExtension,
  OrpgImport,
  StMessage,
  StMetadata,
} from "@/lib/types";
import { ORPG_EXTENSION_KEY } from "@/lib/config/constants";
import { dayjs } from "@/lib/utils/format/date";
import { isMessageItemType, type MessageItemType } from "@/lib/validation/chat";
import type { InferInsertModel } from "drizzle-orm";
import {
  conversationCharacters,
  conversationLorebooks,
  media,
  messageItems as messageItemsTable,
  requestLogs as requestLogsTable,
} from "@/lib/db/schema/shared";

export type MappedImport = {
  convId: string;
  persona: LocalAnyRow | null;
  preset: LocalAnyRow | null;
  characters: Array<LocalAnyRow>;
  lorebooks: Array<{
    lorebook: LocalAnyRow;
    entries: Array<LocalAnyRow>;
  }>;
  bundle: {
    conversation: { id: string; title: string | null };
    settings: Record<string, unknown> & { convId: string };
    conversationCharacters: Array<
      InferInsertModel<typeof conversationCharacters>
    >;
    conversationLorebooks: Array<
      InferInsertModel<typeof conversationLorebooks>
    >;
    messages: Array<LocalAnyRow>;
    messageItems: Array<InferInsertModel<typeof messageItemsTable>>;
    media: Array<InferInsertModel<typeof media>>;
    requestLogs: Array<InferInsertModel<typeof requestLogsTable>>;
  };
};

const str = (v: unknown): string | null => (typeof v === "string" ? v : null);
const num = (v: unknown): number | null => (typeof v === "number" ? v : null);
const bool = (v: unknown): boolean | null =>
  typeof v === "boolean" ? v : null;
const date = (v: unknown): Date | null => {
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? null : v;
  if (typeof v !== "string" && typeof v !== "number") return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
};
const strArr = (v: unknown): string[] | null => (isStringArray(v) ? v : null);
// A file carries dates as text, which the timestamp columns refuse.
const stamps = (row: LocalAnyRow) => ({
  createdAt: date(row.createdAt) ?? undefined,
  updatedAt: date(row.updatedAt) ?? undefined,
});

function buildIdMap(
  items: ReadonlyArray<{ id?: unknown }> | undefined,
): Map<string, string> {
  const map = new Map<string, string>();
  for (const it of items ?? []) {
    if (typeof it.id === "string") map.set(it.id, uid());
  }
  return map;
}

export function mapNativeImport(native: NativeImport): MappedImport {
  const convId = uid();
  const charIdMap = buildIdMap(native.characters);
  const lbIdMap = buildIdMap(native.lorebooks);
  const personaIdMap = buildIdMap(native.persona ? [native.persona] : []);
  const presetIdMap = buildIdMap(native.preset ? [native.preset] : []);
  const msgIdMap = buildIdMap(native.messages);

  // Spread the exported row, override only what must change. Re-listing columns
  // silently drops every field the list forgets.
  const persona = native.persona
    ? {
        ...native.persona,
        ...stamps(native.persona),
        id: personaIdMap.get(native.persona.id)!,
        name: str(native.persona.name) ?? "",
        avatarMediaId: null,
        isDefault: false,
        isFavorite: false,
      }
    : null;

  const preset = native.preset
    ? {
        ...native.preset,
        ...stamps(native.preset),
        id: presetIdMap.get(native.preset.id)!,
        name: str(native.preset.name) ?? "",
        isDefault: false,
        isFavorite: false,
      }
    : null;

  const characters = (native.characters ?? []).map((c) => ({
    ...c,
    ...stamps(c),
    id: charIdMap.get(c.id)!,
    name: str(c.name) ?? "",
    isFavorite: false,
  }));

  const lorebooks = (native.lorebooks ?? []).map((l) => {
    const newLbId = lbIdMap.get(l.id)!;
    return {
      lorebook: {
        ...l,
        ...stamps(l),
        id: newLbId,
        name: str(l.name) ?? "",
        scanDepth: num(l.scanDepth) ?? 4,
        tokenBudget: num(l.tokenBudget) ?? 1500,
        recursiveScanning: bool(l.recursiveScanning) ?? false,
        isFavorite: false,
      },
      entries: (native.lorebookEntries ?? [])
        .filter((e) => e.lorebookId === l.id)
        .map((e) => ({
          ...e,
          id: uid(),
          lorebookId: newLbId,
          keys: strArr(e.keys) ?? [],
          content: str(e.content) ?? "",
          constant: bool(e.constant) ?? false,
          selective: bool(e.selective) ?? false,
          priority: num(e.priority) ?? 100,
          enabled: bool(e.enabled) ?? true,
          orderIndex: num(e.orderIndex) ?? 0,
        })),
    };
  });

  const conversationCharacters = (native.bindings?.characters ?? [])
    .map((b) => {
      const newCharId = charIdMap.get(str(b.characterId) ?? "");
      if (!newCharId) return null;
      return {
        ...b,
        createdAt: date(b.createdAt) ?? undefined,
        convId,
        characterId: newCharId,
        orderIndex: num(b.orderIndex) ?? 0,
        isActive: bool(b.isActive) ?? true,
        overrides: b.overrides ?? null,
      };
    })
    .filter((b) => b != null);

  const conversationLorebooks = (native.bindings?.lorebooks ?? [])
    .map((b) => {
      const newLbId = lbIdMap.get(str(b.lorebookId) ?? "");
      if (!newLbId) return null;
      return {
        convId,
        lorebookId: newLbId,
        orderIndex: num(b.orderIndex) ?? 0,
      };
    })
    .filter((b) => b != null);

  // The column default is second-granularity: without distinct per-row values a
  // whole import shares one timestamp and readLocalMessages orders by it.
  const baseTime = new Date();
  const messages = (native.messages ?? []).map((m, i) => {
    const oldParent = str(m.parentId);
    const oldChar = str(m.characterId);
    const createdAt =
      date(m.createdAt) ?? dayjs(baseTime).add(i, "ms").toDate();
    return {
      ...m,
      id: msgIdMap.get(m.id)!,
      convId,
      parentId: oldParent ? (msgIdMap.get(oldParent) ?? null) : null,
      characterId: oldChar ? (charIdMap.get(oldChar) ?? null) : null,
      personaId: personaIdMap.get(str(m.personaId) ?? "") ?? null,
      role: str(m.role) ?? "user",
      branchIndex: num(m.branchIndex) ?? 0,
      isActiveBranch: bool(m.isActiveBranch) ?? true,
      isEdited: bool(m.isEdited) ?? false,
      createdAt,
      updatedAt: date(m.updatedAt) ?? createdAt,
    };
  });

  const messageItems = (native.items ?? []).flatMap((it) => {
    const messageId = msgIdMap.get(str(it.messageId) ?? "");
    const type = str(it.type) ?? "text";
    const data = rec(it.data);
    if (!messageId || !data || !isMessageItemType(type)) return [];
    return [
      {
        id: uid(),
        messageId,
        sequenceIndex: num(it.sequenceIndex) ?? 0,
        outputIndex: num(it.outputIndex),
        type,
        data,
        createdAt: date(it.createdAt) ?? undefined,
      },
    ];
  });

  const s = native.settings;
  return {
    convId,
    persona,
    preset,
    characters,
    lorebooks,
    bundle: {
      conversation: { id: convId, title: native.conversation?.title ?? null },
      // Media and sidebar groups are not part of the export, so their ids reset.
      settings: {
        ...s,
        convId,
        defaultModel: str(s?.defaultModel) ?? "",
        personaId: persona ? persona.id : null,
        personaIds: null,
        presetId: preset ? preset.id : null,
        imageRefIds: null,
        groupId: null,
      },
      conversationCharacters,
      conversationLorebooks,
      messages,
      messageItems,
      media: [],
      requestLogs: [],
    },
  };
}

function orpgItemType(orpgType: string): MessageItemType | null {
  if (orpgType === "message") return "text";
  return isMessageItemType(orpgType) ? orpgType : null;
}

function orpgTextPayload(content: unknown): { text: string } {
  if (typeof content === "string") return { text: content };
  if (Array.isArray(content)) {
    const part = recArr(content).find(
      (p) => p.type === "output_text" || p.type === "input_text",
    );
    return { text: part ? String(part.text ?? "") : "" };
  }
  return { text: "" };
}

// Everything the format has no field for travels in our extension block, so the
// file is turned into a native export and takes that import's path.
export function mapOrpgImport(data: OrpgImport): MappedImport {
  const ext: OrpgExtension = data[ORPG_EXTENSION_KEY] ?? {};
  const orpgCharacters = Object.entries(data.characters ?? {});
  const orpgItems = data.items ?? {};
  const settings = rec(ext.conversationSettings);
  const lorebooks = ext.lorebooks ?? [];

  const messages: NonNullable<NativeImport["messages"]> = [];
  const items: NonNullable<NativeImport["items"]> = [];
  for (const [id, m] of Object.entries(data.messages ?? {})) {
    const meta = rec(m.metadata);
    messages.push({
      id,
      parentId: m.parentMessageId,
      characterId: m.characterId,
      role: m.type,
      model: str(meta?.variantSlug),
      playgroundId: str(meta?.playgroundId),
      cost: meta?.cost != null ? Number(meta.cost) : null,
      durationMs: num(meta?.duration),
      tokensPerSecond: num(meta?.tokensPerSecond),
      isEdited: m.isEdited,
      createdAt: m.createdAt,
      updatedAt: m.updatedAt,
    });
    let seq = 0;
    for (const ref of recArr(m.items)) {
      const itemData = rec(orpgItems[str(ref.id) ?? ""]?.data);
      if (!itemData) continue;
      const type = orpgItemType(str(ref.type) ?? str(itemData.type) ?? "text");
      if (!type) continue;
      let payload: Record<string, unknown> = itemData;
      if (type === "text") {
        payload = orpgTextPayload(itemData.content);
      } else if (type === "reasoning") {
        const reasoningText = recArr(itemData.content).find(
          (p) => p.type === "reasoning_text",
        );
        payload = { text: str(reasoningText?.text) ?? "" };
      }
      items.push({
        id: str(ref.id) ?? "",
        messageId: id,
        sequenceIndex: seq++,
        outputIndex: ref.outputIndex,
        type,
        data: payload,
      });
    }
  }

  return mapNativeImport({
    conversation: { title: data.title ?? null },
    settings: {
      ...settings,
      defaultModel:
        str(settings?.defaultModel) ??
        str(orpgCharacters[0]?.[1].model) ??
        "openrouter/auto",
    },
    characters: orpgCharacters.map(([id, c]) => ({
      id,
      name: str(c.name) ?? "Imported character",
      description: str(c.description),
    })),
    persona: ext.persona,
    preset: ext.preset,
    lorebooks,
    lorebookEntries: ext.lorebookEntries,
    messages,
    items,
    bindings: {
      characters:
        ext.bindings?.characters ??
        orpgCharacters.map(([id]) => ({ characterId: id })),
      lorebooks:
        ext.bindings?.lorebooks ?? lorebooks.map((l) => ({ lorebookId: l.id })),
    },
  });
}

function parseStDate(raw: string | undefined): Date | null {
  if (!raw) return null;
  const d = dayjs(/^\d+$/.test(raw) ? Number(raw) : raw);
  return d.isValid() ? d.toDate() : null;
}

type StParsed = { metadata: StMetadata | null; messages: StMessage[] };

export function parseStJsonl(text: string): StParsed {
  const lines = text
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  let metadata: StMetadata | null = null;
  try {
    metadata = JSON.parse(lines[0] ?? "");
  } catch {
    metadata = null;
  }

  const messageLines = metadata?.user_name ? lines.slice(1) : lines;
  const messages: StMessage[] = [];
  for (const ln of messageLines) {
    try {
      const parsed: StMessage = JSON.parse(ln);
      if (typeof parsed.mes === "string") messages.push(parsed);
    } catch {}
  }
  return { metadata, messages };
}

export function mapStImport(parsed: StParsed, baseTime: Date): MappedImport {
  const convId = uid();
  const title =
    parsed.metadata?.character_name && parsed.metadata?.user_name
      ? `${parsed.metadata.character_name} (imported)`
      : "Imported chat";

  const messages: Array<LocalAnyRow> = [];
  const messageItems: Array<InferInsertModel<typeof messageItemsTable>> = [];
  let prevId: string | null = null;
  for (let i = 0; i < parsed.messages.length; i++) {
    const m = parsed.messages[i];
    const role = m.is_user ? "user" : m.is_system ? "system" : "assistant";
    const messageId = uid();
    const createdAt =
      parseStDate(m.send_date) ?? dayjs(baseTime).add(i, "ms").toDate();

    messages.push({
      id: messageId,
      convId,
      parentId: prevId,
      role,
      model: m.extra?.model ?? null,
      outputTokens: m.extra?.token_count ?? null,
      createdAt,
      updatedAt: createdAt,
    });

    let seq = 0;
    if (m.extra?.reasoning) {
      messageItems.push({
        id: uid(),
        messageId,
        sequenceIndex: seq++,
        outputIndex: null,
        type: "reasoning",
        data: { text: m.extra.reasoning },
      });
    }
    if (m.mes) {
      messageItems.push({
        id: uid(),
        messageId,
        sequenceIndex: seq++,
        outputIndex: null,
        type: "text",
        data: { text: m.mes },
      });
    }
    prevId = messageId;
  }

  return {
    convId,
    persona: null,
    preset: null,
    characters: [],
    lorebooks: [],
    bundle: {
      conversation: { id: convId, title },
      settings: { convId, defaultModel: "" },
      conversationCharacters: [],
      conversationLorebooks: [],
      messages,
      messageItems,
      media: [],
      requestLogs: [],
    },
  };
}

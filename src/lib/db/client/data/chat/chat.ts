"use client";

import { logChatDebug } from "@/lib/utils/chat-debug-log";
import { isDescendant } from "@/lib/db/client/data/chat/group-tree";
import { dayjs } from "@/lib/utils/format/date";
import {
  characters,
  chatGroups,
  conversationCharacters,
  conversationLorebooks,
  conversations,
  lorebooks,
  media,
  messageItems,
  messages,
  requestLogs,
} from "@/lib/db/schema/shared";
import {
  parseRegexScripts,
  type RegexScript,
} from "@/lib/ai/chat/regex-scripts";
import {
  itemsToParts,
  joinItemsToMessages,
  walkActiveBranch,
} from "@/lib/ai/chat/messages";
import { parseTriggerScripts } from "@/lib/ai/chat/triggers/vm";
import type { TriggerScript } from "@/lib/ai/chat/triggers/types";
import {
  CONVERSATION_SETTINGS_KEYS,
  projectConversationSettings,
} from "@/lib/db/conversation-settings";
import { and, asc, desc, eq, getTableColumns, inArray, sql } from "drizzle-orm";
import type { InferInsertModel } from "drizzle-orm";
import { getLocalDb } from "@/lib/db/client/client";
import { readLocalRequestLogsForConv } from "@/lib/db/client/data/chat/request-log";
import {
  characterStore,
  readLocalLorebookBundle,
  personaStore,
  presetStore,
} from "@/lib/db/client/data/rp/rp";
import {
  makeTableStore,
  mergeChildRows,
  replaceChildRows,
  requireLocalDb,
} from "@/lib/db/client/data/table-store";

import type {
  LocalAnyRow as AnyRow,
  LocalChildRow as ChildRow,
  LocalRowInput,
} from "@/lib/types";

export const conversationStore = makeTableStore(
  conversations,
  conversations.id,
);
export const messageStore = makeTableStore(messages, messages.id);
const messageItemStore = makeTableStore(messageItems, messageItems.id);

export const readLocalConversations = async () => {
  const local = await getLocalDb();
  if (!local) return [];
  return local.db
    .select({
      id: conversations.id,
      title: conversations.title,
      defaultModel: conversations.defaultModel,
      totalInputTokens: conversations.totalInputTokens,
      totalOutputTokens: conversations.totalOutputTokens,
      totalCost: conversations.totalCost,
      groupId: conversations.groupId,
      createdAt: conversations.createdAt,
      updatedAt: conversations.updatedAt,
    })
    .from(conversations)
    .orderBy(desc(conversations.updatedAt));
};

export const chatGroupStore = makeTableStore(chatGroups, chatGroups.id);

export const readLocalChatGroups = async () => {
  const local = await getLocalDb();
  if (!local) return [];
  return local.db
    .select()
    .from(chatGroups)
    .orderBy(asc(chatGroups.orderIndex), asc(chatGroups.createdAt));
};

// Chats and subgroups move up one level, so deleting a top-level group
// ungroups them.
export const deleteLocalChatGroup = async (groupId: string) => {
  const local = await requireLocalDb();
  const parentId = (await chatGroupStore.get(groupId))?.parentId ?? null;
  await local.db
    .update(conversations)
    .set({ groupId: parentId })
    .where(eq(conversations.groupId, groupId));
  await local.db
    .update(chatGroups)
    .set({ parentId })
    .where(eq(chatGroups.parentId, groupId));
  await chatGroupStore.drop(groupId);
};

export const setChatGroupParent = async (
  groupId: string,
  parentId: string | null,
) => {
  if (parentId) {
    const groups = await readLocalChatGroups();
    if (parentId === groupId || isDescendant(groups, groupId, parentId))
      throw new Error("ERRORS.GROUP_CYCLE");
  }
  await chatGroupStore.update(groupId, { parentId });
};

export const readLocalConversationSettings = async (convId: string) => {
  const conv = await conversationStore.get(convId);
  return conv ? projectConversationSettings(conv) : null;
};

export async function readLocalMessages(convId: string) {
  const local = await getLocalDb();
  if (!local) return null;
  return local.db
    .select()
    .from(messages)
    .where(eq(messages.convId, convId))
    .orderBy(messages.createdAt);
}

export async function readJoinedMessages(convId: string) {
  const [msgs, items] = await Promise.all([
    readLocalMessages(convId),
    readLocalMessageItems(convId),
  ]);
  // Two concurrent appends of one turn stored every part twice (2026-10-24).
  const seen = new Set<string>();
  const unique = (items ?? []).filter((it) => {
    const key = `${it.messageId}:${it.sequenceIndex}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return joinItemsToMessages(msgs ?? [], unique);
}

export async function readActiveBranchParts(convId: string) {
  const joined = await readJoinedMessages(convId);
  return walkActiveBranch(joined).path.map((m) => ({
    id: m.id,
    role: m.role,
    parts: itemsToParts(m.items),
  }));
}

// The visible conversation as plain text: active branch only, and only the
// parts a reader sees. Reasoning, tool calls and media are left out, since the
// point is to paste the conversation somewhere, not to reproduce the request.
export async function readActiveBranchTranscript(
  convId: string,
): Promise<string> {
  const branch = await readActiveBranchParts(convId);
  return branch
    .map((m) => {
      const text = m.parts
        .flatMap((p) => (p.type === "text" ? [p.text] : []))
        .join("\n\n")
        .trim();
      return text
        ? `${m.role === "user" ? "User" : "Assistant"}:\n${text}`
        : "";
    })
    .filter(Boolean)
    .join("\n\n");
}

export async function readConvHistoryForSend(convId: string) {
  const joined = await readJoinedMessages(convId);
  const path = walkActiveBranch(joined).path;
  return {
    tipVars: path.at(-1)?.branchVars ?? null,
    branch: path.map((m) => ({
      id: m.id,
      role: m.role,
      characterId: m.characterId,
      ...(m.personaId ? { metadata: { personaId: m.personaId } } : {}),
      parts: itemsToParts(m.items),
    })),
    allIds: new Set(joined.map((m) => m.id)),
    activeCount: joined.filter((m) => m.isActiveBranch !== false).length,
    times: Object.fromEntries(
      joined.map((m) => [m.id, dayjs(m.createdAt).valueOf()]),
    ),
  };
}

export async function readLocalMessageMetaForConv(convId: string) {
  const local = await getLocalDb();
  if (!local) return [];
  return local.db
    .select({
      id: messages.id,
      convId: messages.convId,
      parentId: messages.parentId,
      role: messages.role,
      model: messages.model,
      branchIndex: messages.branchIndex,
      isActiveBranch: messages.isActiveBranch,
      createdAt: messages.createdAt,
    })
    .from(messages)
    .where(eq(messages.convId, convId))
    .orderBy(messages.createdAt);
}

export async function readLocalConversationBindings(convId: string) {
  const local = await getLocalDb();
  if (!local) return null;
  const [chars, lbs] = await Promise.all([
    local.db
      .select()
      .from(conversationCharacters)
      .where(eq(conversationCharacters.convId, convId)),
    local.db
      .select()
      .from(conversationLorebooks)
      .where(eq(conversationLorebooks.convId, convId)),
  ]);
  return { conversationCharacters: chars, conversationLorebooks: lbs };
}

export async function readPrimaryCharacter(convId: string) {
  const local = await getLocalDb();
  if (!local) return null;
  const rows = await local.db
    .select(getTableColumns(characters))
    .from(conversationCharacters)
    .innerJoin(
      characters,
      eq(characters.id, conversationCharacters.characterId),
    )
    .where(eq(conversationCharacters.convId, convId))
    .orderBy(asc(conversationCharacters.orderIndex))
    .limit(1);
  return rows[0] ?? null;
}

async function readConvPreset(convId: string) {
  const conv = await conversationStore.get(convId);
  return conv?.presetId ? presetStore.get(conv.presetId) : null;
}

export const readConvPresetFor = (convId: string | null) =>
  convId ? readConvPreset(convId) : Promise.resolve(null);

export async function readConvRegexScripts(
  convId: string,
): Promise<RegexScript[]> {
  const [preset, ch] = await Promise.all([
    readConvPreset(convId),
    readPrimaryCharacter(convId),
  ]);
  return [
    ...parseRegexScripts(preset?.regexScripts),
    ...parseRegexScripts(ch?.regexScripts),
  ];
}

export async function readConvTriggers(
  convId: string,
): Promise<TriggerScript[]> {
  const [preset, ch] = await Promise.all([
    readConvPreset(convId),
    readPrimaryCharacter(convId),
  ]);
  return [
    ...parseTriggerScripts(preset?.triggers),
    ...parseTriggerScripts(ch?.triggers),
  ];
}

async function readLocalMessageItems(convId: string) {
  const local = await getLocalDb();
  if (!local) return null;
  return local.db
    .select(getTableColumns(messageItems))
    .from(messageItems)
    .innerJoin(messages, eq(messages.id, messageItems.messageId))
    .where(eq(messages.convId, convId))
    .orderBy(asc(messageItems.sequenceIndex));
}

export async function readLocalItemsForMessage(messageId: string) {
  const local = await requireLocalDb();
  return local.db
    .select()
    .from(messageItems)
    .where(eq(messageItems.messageId, messageId))
    .orderBy(asc(messageItems.sequenceIndex));
}

async function readLocalConversationMedia(convId: string) {
  const local = await getLocalDb();
  if (!local) return null;
  return local.db.select().from(media).where(eq(media.convId, convId));
}

export async function readLocalConversationBundle(convId: string) {
  const conv = await conversationStore.get(convId);
  if (!conv) return null;
  const settings = projectConversationSettings(conv);
  const [bindings, msgs, items, mediaRows, reqLogRows] = await Promise.all([
    readLocalConversationBindings(convId),
    readLocalMessages(convId),
    readLocalMessageItems(convId),
    readLocalConversationMedia(convId),
    readLocalRequestLogsForConv(convId),
  ]);

  const characterIds = (bindings?.conversationCharacters ?? []).map(
    (b) => b.characterId,
  );
  const lorebookIds = (bindings?.conversationLorebooks ?? []).map(
    (b) => b.lorebookId,
  );
  const [characterRows, lorebookRows, persona, preset] = await Promise.all([
    Promise.all(characterIds.map((id) => characterStore.get(id))),
    Promise.all(lorebookIds.map((id) => readLocalLorebookBundle(id))),
    settings.personaId ? personaStore.get(settings.personaId) : null,
    settings.presetId ? presetStore.get(settings.presetId) : null,
  ]);
  const characters = characterRows.filter((c) => c != null);
  const lorebooks = lorebookRows.filter((l) => l != null);

  return {
    conversation: conv,
    settings,
    conversationCharacters: bindings?.conversationCharacters ?? [],
    conversationLorebooks: bindings?.conversationLorebooks ?? [],
    messages: msgs ?? [],
    messageItems: items ?? [],
    media: mediaRows ?? [],
    requestLogs: reqLogRows ?? [],
    characters,
    personas: persona ? [persona] : [],
    lorebooks,
    presets: preset ? [preset] : [],
  };
}

export async function bumpLocalConversationTotals(
  convId: string,
  delta: { inputTokens: number; outputTokens: number; cost: number },
): Promise<void> {
  const local = await requireLocalDb();
  await local.db
    .update(conversations)
    .set({
      totalInputTokens: sql`${conversations.totalInputTokens} + ${delta.inputTokens}`,
      totalOutputTokens: sql`${conversations.totalOutputTokens} + ${delta.outputTokens}`,
      totalCost: sql`${conversations.totalCost} + ${delta.cost}`,
    })
    .where(eq(conversations.id, convId));
}

export const updateLocalMessage = (
  id: string,
  patch: Partial<typeof messages.$inferInsert>,
) => messageStore.update(id, patch);

export const upsertLocalMessage = (
  row: LocalRowInput & { id: string; convId: string },
) => messageStore.upsert(row);

const deleteLocalMessage = (msgId: string) => messageStore.drop(msgId);

export const upsertLocalMessageItem = (
  row: LocalRowInput & { id: string; messageId: string },
) => messageItemStore.upsert(row);

export const upsertLocalConversationSettings = (
  row: LocalRowInput & { convId: string },
) => {
  const next: LocalRowInput & { id: string } = { ...row, id: row.convId };
  delete next.convId;
  return conversationStore.upsert(next);
};

export const updateLocalConversationSettings = (
  row: LocalRowInput & { convId: string },
) => {
  const patch: Record<string, unknown> = { ...row };
  delete patch.convId;
  return conversationStore.update(row.convId, patch);
};

export async function deleteLocalMessagesForConv(convId: string) {
  const local = await requireLocalDb();
  await local.db.delete(messages).where(eq(messages.convId, convId));
}

export const bumpLocalConvUpdatedAt = (convId: string) =>
  conversationStore.update(convId, { updatedAt: dayjs().toDate() });

export async function setLocalActiveBranch(convId: string, msgId: string) {
  const msgs = (await readLocalMessages(convId)) ?? [];
  const target = msgs.find((m) => m.id === msgId);
  // An unknown id must be a no-op: falling through resolves parentId to null and
  // deactivates EVERY root row, greeting siblings included.
  if (!target) {
    logChatDebug("branch.switch_unknown_id", { convId, msgId });
    return;
  }
  const parentId = target.parentId ?? null;
  logChatDebug("branch.switch", {
    convId,
    msgId,
    siblings: msgs.filter((m) => (m.parentId ?? null) === parentId).length,
  });
  const now = dayjs().toDate();
  for (const m of msgs) {
    if ((m.parentId ?? null) === parentId) {
      await messageStore.update(m.id, {
        isActiveBranch: m.id === msgId,
        updatedAt: now,
      });
    }
  }
  if (parentId === null && target.role === "assistant") {
    await updateLocalConversationSettings({
      convId,
      firstMsgIndex: (target.branchIndex ?? 0) - 1,
    });
  }
  await bumpLocalConvUpdatedAt(convId);
}

export async function spliceDeleteLocalMessage(convId: string, msgId: string) {
  const msgs = (await readLocalMessages(convId)) ?? [];
  const target = msgs.find((m) => m.id === msgId);
  const newParentId = target?.parentId ?? null;
  const now = dayjs().toDate();
  const allChildren = msgs.filter((m) => m.parentId === msgId);

  // Re-parenting every child would turn the swipes under it into new siblings,
  // and sibling count IS the branch count (2 children -> 4 branches). So only
  // the active branch is spliced up; the other swipes go with their subtrees.
  const keep = allChildren.find((m) => m.isActiveBranch) ?? allChildren.at(-1);
  const doomed = new Set<string>(
    allChildren.filter((m) => m !== keep).map((m) => m.id),
  );
  for (let grew = doomed.size > 0; grew;) {
    grew = false;
    for (const m of msgs) {
      if (!doomed.has(m.id) && m.parentId && doomed.has(m.parentId)) {
        doomed.add(m.id);
        grew = true;
      }
    }
  }
  if (doomed.size > 0)
    logChatDebug("delete.drop_swipes", { msgId, removed: doomed.size });
  for (const id of doomed) await deleteLocalMessage(id);
  if (keep) {
    await messageStore.update(keep.id, {
      parentId: newParentId,
      updatedAt: now,
    });
  }
  await deleteLocalMessage(msgId);
  // Otherwise every remaining sibling stays inactive and the thread ends above them.
  if (target?.isActiveBranch) {
    const siblings = msgs
      .filter(
        (m) =>
          m.id !== msgId &&
          m.role === target.role &&
          (m.parentId ?? null) === newParentId,
      )
      .sort((a, b) => a.branchIndex - b.branchIndex);
    const next =
      keep ??
      siblings.filter((m) => m.branchIndex < target.branchIndex).at(-1) ??
      siblings[0];
    if (next) await setLocalActiveBranch(convId, next.id);
  }
  await bumpLocalConvUpdatedAt(convId);
}

export async function replaceLocalMessageItems(
  messageId: string,
  items: Array<InferInsertModel<typeof messageItems> & { id: string }>,
) {
  const local = await requireLocalDb();
  await replaceChildRows(
    local.db,
    messageItems,
    messageItems.messageId,
    messageId,
    items,
    (it) => ({ ...it, messageId }),
  );
}

export async function replaceLocalConversationBindings(
  convId: string,
  bindings: {
    conversationCharacters?: Array<{
      characterId: string;
      orderIndex?: number;
      isActive?: boolean;
      overrides?: unknown;
    }>;
    conversationLorebooks?: Array<{
      lorebookId: string;
      orderIndex?: number;
      isActive?: boolean;
    }>;
  },
) {
  const local = await requireLocalDb();
  if (bindings.conversationCharacters) {
    // The sticky loadout cookie outlives its entities, and binding a missing
    // character id trips the FK constraint and kills chat creation.
    const wantedCharIds = bindings.conversationCharacters.map(
      (row) => row.characterId,
    );
    const knownChars = wantedCharIds.length
      ? await local.db
          .select({ id: characters.id })
          .from(characters)
          .where(inArray(characters.id, wantedCharIds))
      : [];
    const knownCharIds = new Set(knownChars.map((row) => row.id));
    await replaceChildRows(
      local.db,
      conversationCharacters,
      conversationCharacters.convId,
      convId,
      bindings.conversationCharacters.filter((row) =>
        knownCharIds.has(row.characterId),
      ),
      (row, i) => ({
        convId,
        characterId: row.characterId,
        orderIndex: row.orderIndex ?? i,
        isActive: row.isActive ?? true,
        overrides: row.overrides ?? null,
      }),
    );
  }
  if (bindings.conversationLorebooks) {
    const wantedLbIds = bindings.conversationLorebooks.map(
      (row) => row.lorebookId,
    );
    const knownLbs = wantedLbIds.length
      ? await local.db
          .select({ id: lorebooks.id })
          .from(lorebooks)
          .where(inArray(lorebooks.id, wantedLbIds))
      : [];
    const knownLbIds = new Set(knownLbs.map((row) => row.id));
    // A rewrite that names only ids keeps each lorebook's in-chat switch.
    const wasActive = new Map(
      (
        await local.db
          .select({
            id: conversationLorebooks.lorebookId,
            isActive: conversationLorebooks.isActive,
          })
          .from(conversationLorebooks)
          .where(eq(conversationLorebooks.convId, convId))
      ).map((row) => [row.id, row.isActive]),
    );
    await replaceChildRows(
      local.db,
      conversationLorebooks,
      conversationLorebooks.convId,
      convId,
      bindings.conversationLorebooks.filter((row) =>
        knownLbIds.has(row.lorebookId),
      ),
      (row, i) => ({
        convId,
        lorebookId: row.lorebookId,
        orderIndex: row.orderIndex ?? i,
        isActive: row.isActive ?? wasActive.get(row.lorebookId) ?? true,
      }),
    );
  }
}

export async function setLocalLorebookActive(
  convId: string,
  lorebookId: string,
  isActive: boolean,
) {
  const local = await requireLocalDb();
  await local.db
    .update(conversationLorebooks)
    .set({ isActive })
    .where(
      and(
        eq(conversationLorebooks.convId, convId),
        eq(conversationLorebooks.lorebookId, lorebookId),
      ),
    );
}

type BundleStamp = Date | number | string | null | undefined;

export async function upsertLocalConversationBundle(bundle: {
  conversation: AnyRow & { updatedAt?: BundleStamp };
  settings: ChildRow | null;
  conversationCharacters: Array<
    InferInsertModel<typeof conversationCharacters>
  >;
  conversationLorebooks: Array<InferInsertModel<typeof conversationLorebooks>>;
  messages: Array<AnyRow & { updatedAt?: BundleStamp }>;
  messageItems: Array<InferInsertModel<typeof messageItems>>;
  media: Array<InferInsertModel<typeof media>>;
  requestLogs: Array<InferInsertModel<typeof requestLogs>>;
}): Promise<void> {
  const local = await requireLocalDb();
  const convRow = bundle.settings
    ? {
        ...bundle.conversation,
        ...Object.fromEntries(
          CONVERSATION_SETTINGS_KEYS.filter((k) => k in bundle.settings!).map(
            (k) => [k, bundle.settings![k]],
          ),
        ),
      }
    : bundle.conversation;
  await conversationStore.upsert(convRow);

  const convId = bundle.conversation.id;
  await mergeChildRows(
    local.db,
    conversationCharacters,
    [conversationCharacters.convId, conversationCharacters.characterId],
    bundle.conversationCharacters,
    (row) => row,
  );
  await mergeChildRows(
    local.db,
    conversationLorebooks,
    [conversationLorebooks.convId, conversationLorebooks.lorebookId],
    bundle.conversationLorebooks,
    (row) => row,
  );

  const existingMessages = await local.db
    .select({ id: messages.id, updatedAt: messages.updatedAt })
    .from(messages)
    .where(eq(messages.convId, convId));
  const localMsgUpdatedAt = new Map<string, number>(
    existingMessages.map((m) => [
      m.id,
      m.updatedAt ? new Date(m.updatedAt).getTime() : 0,
    ]),
  );
  const remoteMsgIds = new Set<string>();
  const replacedMsgIds: string[] = [];
  for (const m of bundle.messages) {
    remoteMsgIds.add(m.id);
    const local = localMsgUpdatedAt.get(m.id);
    const remote = m.updatedAt ? new Date(m.updatedAt).getTime() : 0;
    if (local !== undefined && local >= remote) continue;
    await messageStore.upsert(m);
    replacedMsgIds.push(m.id);
  }

  if (replacedMsgIds.length > 0) {
    await local.db
      .delete(messageItems)
      .where(inArray(messageItems.messageId, replacedMsgIds));
  }
  const replacedSet = new Set(replacedMsgIds);
  for (const it of bundle.messageItems) {
    if (!replacedSet.has(it.messageId)) continue;
    await local.db.insert(messageItems).values(it);
  }

  const remoteConvStamp = bundle.conversation.updatedAt
    ? new Date(bundle.conversation.updatedAt).getTime()
    : 0;
  const staleMsgIds = existingMessages
    .filter(
      (m) =>
        !remoteMsgIds.has(m.id) &&
        (localMsgUpdatedAt.get(m.id) ?? 0) <= remoteConvStamp,
    )
    .map((m) => m.id);
  if (staleMsgIds.length > 0) {
    await local.db.delete(messages).where(inArray(messages.id, staleMsgIds));
  }

  const remoteCharIds = new Set(
    bundle.conversationCharacters.map((c) => c.characterId),
  );
  const remoteLbIds = new Set(
    bundle.conversationLorebooks.map((l) => l.lorebookId),
  );
  const localBindings = await readLocalConversationBindings(convId);
  for (const c of localBindings?.conversationCharacters ?? []) {
    const created = c.createdAt ? new Date(c.createdAt).getTime() : 0;
    if (!remoteCharIds.has(c.characterId) && created <= remoteConvStamp) {
      await local.db
        .delete(conversationCharacters)
        .where(
          and(
            eq(conversationCharacters.convId, convId),
            eq(conversationCharacters.characterId, c.characterId),
          ),
        );
    }
  }
  for (const l of localBindings?.conversationLorebooks ?? []) {
    const created = l.createdAt ? new Date(l.createdAt).getTime() : 0;
    if (!remoteLbIds.has(l.lorebookId) && created <= remoteConvStamp) {
      await local.db
        .delete(conversationLorebooks)
        .where(
          and(
            eq(conversationLorebooks.convId, convId),
            eq(conversationLorebooks.lorebookId, l.lorebookId),
          ),
        );
    }
  }

  await mergeChildRows(local.db, media, media.id, bundle.media, (row) => row);

  for (const log of bundle.requestLogs) {
    await local.db
      .insert(requestLogs)
      .values(log)
      .onConflictDoUpdate({ target: requestLogs.msgId, set: log });
  }
}

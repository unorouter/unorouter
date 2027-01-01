"use client";

import {
  cardCharacters,
  cardLorebooks,
  cards,
  characters,
  conversationCharacters,
  conversationLorebooks,
  lorebookEntries,
  lorebooks,
  media,
  personas,
  samplingPresets,
} from "@/lib/db/schema/shared";
import { jsPlugins } from "@/lib/db/schema/client";
import { and, asc, desc, eq, inArray, notInArray } from "drizzle-orm";
import { getLocalDb, noteLocalDbRowsDeleted } from "@/lib/db/client/client";
import { logChatDebug } from "@/lib/utils/chat-debug-log";
import {
  makeTableStore,
  requireLocalDb,
  replaceChildRows,
} from "@/lib/db/client/data/table-store";
import type { LocalAnyRow as AnyRow, LocalRowInput } from "@/lib/types";
import { isStringArray, isOneOf, uid } from "@/lib/utils/base";
import { LOREBOOK_INJECTION_ROLES } from "@/lib/validation/rp";

const isInjectionRole = isOneOf(LOREBOOK_INJECTION_ROLES);

export const characterStore = makeTableStore(characters, characters.id, {
  defaultOrderBy: [desc(characters.isFavorite), desc(characters.updatedAt)],
});
export const personaStore = makeTableStore(personas, personas.id, {
  defaultOrderBy: [desc(personas.isFavorite), desc(personas.updatedAt)],
});
export const lorebookStore = makeTableStore(lorebooks, lorebooks.id, {
  defaultOrderBy: [desc(lorebooks.isFavorite), desc(lorebooks.updatedAt)],
});
export const presetStore = makeTableStore(samplingPresets, samplingPresets.id, {
  defaultOrderBy: [
    desc(samplingPresets.isFavorite),
    desc(samplingPresets.updatedAt),
  ],
});
export const cardStore = makeTableStore(cards, cards.id, {
  defaultOrderBy: [desc(cards.isFavorite), desc(cards.updatedAt)],
});

export const lorebookEntryStore = makeTableStore(
  lorebookEntries,
  lorebookEntries.id,
  {
    defaultOrderBy: asc(lorebookEntries.orderIndex),
  },
);

export async function readLocalCards() {
  const local = await getLocalDb();
  if (!local) return [];
  const [rows, chars, lbs, personas, characters, lorebooks] = await Promise.all(
    [
      cardStore.list(),
      local.db.select().from(cardCharacters),
      local.db.select().from(cardLorebooks),
      personaStore.list(),
      characterStore.list(),
      lorebookStore.list(),
    ],
  );
  const nameOf = <T extends { id: string; name: string }>(
    list: T[] | null | undefined,
    id: string | null,
  ) => (id ? (list ?? []).find((x) => x.id === id)?.name : undefined);
  return (rows ?? []).map((card) => ({
    ...card,
    personaName: nameOf(personas, card.personaId) ?? null,
    characterNames: chars
      .filter((c) => c.cardId === card.id)
      .map((c) => nameOf(characters, c.characterId))
      .filter((n): n is string => !!n),
    lorebookNames: lbs
      .filter((l) => l.cardId === card.id)
      .map((l) => nameOf(lorebooks, l.lorebookId))
      .filter((n): n is string => !!n),
  }));
}

export async function readLocalLorebook(id: string) {
  const local = await getLocalDb();
  if (!local) return null;
  const [lbRows, entries] = await Promise.all([
    local.db.select().from(lorebooks).where(eq(lorebooks.id, id)).limit(1),
    local.db
      .select()
      .from(lorebookEntries)
      .where(eq(lorebookEntries.lorebookId, id)),
  ]);
  if (!lbRows[0]) return null;
  return { ...lbRows[0], entries };
}

const entryKey = (e: { keys?: string[] | null; content: string }) =>
  JSON.stringify([e.content.trim(), [...(e.keys ?? [])].sort()]);

// Characters that share a lorebook link the copy already here instead of each
// importing their own.
export async function findLocalLorebookCopy(
  name: string,
  entries: { keys?: string[] | null; content: string }[],
): Promise<string | null> {
  const want = entries.map(entryKey).sort().join("\n");
  for (const book of (await lorebookStore.list()) ?? []) {
    if (book.name !== name) continue;
    const existing = await readLocalLorebook(book.id);
    if (existing?.entries.map(entryKey).sort().join("\n") === want)
      return book.id;
  }
  return null;
}

export async function readLocalLorebookBundle(id: string) {
  const lb = await readLocalLorebook(id);
  if (!lb) return null;
  const { entries, ...lorebook } = lb;
  return { lorebook, entries };
}

export async function readLocalCard(id: string) {
  const local = await getLocalDb();
  if (!local) return null;
  const [rows, chars, lbs] = await Promise.all([
    local.db.select().from(cards).where(eq(cards.id, id)).limit(1),
    local.db.select().from(cardCharacters).where(eq(cardCharacters.cardId, id)),
    local.db.select().from(cardLorebooks).where(eq(cardLorebooks.cardId, id)),
  ]);
  if (!rows[0]) return null;
  return { ...rows[0], cardCharacters: chars, cardLorebooks: lbs };
}
export const updateLocalCharacter = (
  id: string,
  patch: Partial<typeof characters.$inferInsert>,
) => characterStore.update(id, patch);

const favoriteStores = {
  character: characterStore,
  persona: personaStore,
  lorebook: lorebookStore,
  preset: presetStore,
  card: cardStore,
};

export type RpFavoriteKind = keyof typeof favoriteStores;

export const setLocalFavorite = (
  kind: RpFavoriteKind,
  id: string,
  isFavorite: boolean,
) => favoriteStores[kind].update(id, { isFavorite });

export const upsertLocalLorebookEntry = (
  row: LocalRowInput & { id: string; lorebookId: string },
) => lorebookEntryStore.upsert(row);
export async function upsertLocalLorebookBundle(bundle: {
  lorebook: AnyRow;
  entries: AnyRow[];
}) {
  const local = await requireLocalDb();
  await lorebookStore.upsert(bundle.lorebook);
  await replaceChildRows(
    local.db,
    lorebookEntries,
    lorebookEntries.lorebookId,
    bundle.lorebook.id,
    bundle.entries,
    (row) => ({
      id: row.id,
      // Forced: an imported entry can carry a foreign lorebook_id.
      lorebookId: bundle.lorebook.id,
      comment: typeof row.comment === "string" ? row.comment : null,
      keys: isStringArray(row.keys) ? row.keys : [],
      secondaryKeys: isStringArray(row.secondaryKeys)
        ? row.secondaryKeys
        : null,
      content: typeof row.content === "string" ? row.content : "",
      constant: row.constant === true,
      selective: row.selective === true,
      priority: typeof row.priority === "number" ? row.priority : 100,
      enabled: row.enabled !== false,
      orderIndex: typeof row.orderIndex === "number" ? row.orderIndex : 0,
      matchWholeWords: row.matchWholeWords === true,
      injectionRole: isInjectionRole(row.injectionRole)
        ? row.injectionRole
        : "system",
      chance: typeof row.chance === "number" ? row.chance : null,
    }),
  );
}

export async function insertLorebook(book: {
  name: string;
  description?: string | null;
  scanDepth?: number | null;
  tokenBudget?: number;
  recursiveScanning?: boolean;
  entries: LocalRowInput[];
}) {
  const id = uid();
  await upsertLocalLorebookBundle({
    lorebook: {
      id,
      name: book.name,
      description: book.description ?? null,
      scanDepth: book.scanDepth ?? 4,
      tokenBudget: book.tokenBudget ?? 1500,
      recursiveScanning: book.recursiveScanning ?? false,
    },
    entries: book.entries.map((e) => ({ ...e, id: uid() })),
  });
  return id;
}

// An identical lorebook already saved is linked instead of copied again.
export async function reuseOrInsertLorebook(
  book: Parameters<typeof insertLorebook>[0] & {
    entries: Parameters<typeof findLocalLorebookCopy>[1];
  },
) {
  const copy = await findLocalLorebookCopy(book.name, book.entries);
  return copy
    ? { id: copy, reused: true }
    : { id: await insertLorebook(book), reused: false };
}

export async function upsertLocalCardBundle(bundle: {
  card: AnyRow;
  cardCharacters: Array<{
    cardId: string;
    characterId: string;
    orderIndex?: number;
  }>;
  cardLorebooks: Array<{
    cardId: string;
    lorebookId: string;
    orderIndex?: number;
  }>;
}) {
  const local = await requireLocalDb();
  await cardStore.upsert(bundle.card);
  await replaceChildRows(
    local.db,
    cardCharacters,
    cardCharacters.cardId,
    bundle.card.id,
    bundle.cardCharacters,
    (row) => ({
      cardId: bundle.card.id,
      characterId: row.characterId,
      orderIndex: row.orderIndex ?? 0,
    }),
  );
  await replaceChildRows(
    local.db,
    cardLorebooks,
    cardLorebooks.cardId,
    bundle.card.id,
    bundle.cardLorebooks,
    (row) => ({
      cardId: bundle.card.id,
      lorebookId: row.lorebookId,
      orderIndex: row.orderIndex ?? 0,
    }),
  );
}

// Cards holding only these characters go with them, then those cards'
// lorebooks no other card or other character's chat uses, the scripts
// imported with them, and every image nothing left points at. Chats stay.
export async function dropCharactersWithRelated(ids: string[]) {
  const { db } = await requireLocalDb();
  const cardIds = [
    ...new Set(
      (
        await db
          .select({ cardId: cardCharacters.cardId })
          .from(cardCharacters)
          .where(inArray(cardCharacters.characterId, ids))
      ).map((r) => r.cardId),
    ),
  ];
  const sharedCards = new Set(
    (
      await db
        .select({ cardId: cardCharacters.cardId })
        .from(cardCharacters)
        .where(
          and(
            inArray(cardCharacters.cardId, cardIds),
            notInArray(cardCharacters.characterId, ids),
          ),
        )
    ).map((r) => r.cardId),
  );
  const doomedCards = cardIds.filter((id) => !sharedCards.has(id));
  const bookIds = [
    ...new Set(
      (
        await db
          .select({ id: cardLorebooks.lorebookId })
          .from(cardLorebooks)
          .where(inArray(cardLorebooks.cardId, doomedCards))
      ).map((r) => r.id),
    ),
  ];
  const ownChats = db
    .select({ convId: conversationCharacters.convId })
    .from(conversationCharacters)
    .where(inArray(conversationCharacters.characterId, ids));
  const keptBooks = new Set(
    [
      ...(await db
        .select({ id: cardLorebooks.lorebookId })
        .from(cardLorebooks)
        .where(
          and(
            inArray(cardLorebooks.lorebookId, bookIds),
            notInArray(cardLorebooks.cardId, doomedCards),
          ),
        )),
      ...(await db
        .select({ id: conversationLorebooks.lorebookId })
        .from(conversationLorebooks)
        .where(
          and(
            inArray(conversationLorebooks.lorebookId, bookIds),
            notInArray(conversationLorebooks.convId, ownChats),
          ),
        )),
    ].map((r) => r.id),
  );
  const doomedBooks = bookIds.filter((id) => !keptBooks.has(id));

  const charMedia = (c: {
    avatarMediaId: string | null;
    backgroundMediaId: string | null;
    assets: { mediaId: string }[] | null;
  }) => [
    c.avatarMediaId,
    c.backgroundMediaId,
    ...(c.assets ?? []).map((a) => a.mediaId),
  ];
  const mediaCols = {
    id: characters.id,
    avatarMediaId: characters.avatarMediaId,
    backgroundMediaId: characters.backgroundMediaId,
    assets: characters.assets,
  };
  const allChars = await db.select(mediaCols).from(characters);
  const books = await db
    .select({ id: lorebooks.id, avatarMediaId: lorebooks.avatarMediaId })
    .from(lorebooks);
  const personaMedia = await db
    .select({ avatarMediaId: personas.avatarMediaId })
    .from(personas);
  const dropped = new Set(ids);
  const droppedBooks = new Set(doomedBooks);
  const candidates = [
    ...allChars.filter((c) => dropped.has(c.id)).flatMap(charMedia),
    ...books.filter((b) => droppedBooks.has(b.id)).map((b) => b.avatarMediaId),
  ];
  const stillUsed = new Set([
    ...allChars.filter((c) => !dropped.has(c.id)).flatMap(charMedia),
    ...books.filter((b) => !droppedBooks.has(b.id)).map((b) => b.avatarMediaId),
    ...personaMedia.map((p) => p.avatarMediaId),
  ]);
  const doomedMedia = [
    ...new Set(
      candidates.filter((id): id is string => !!id && !stillUsed.has(id)),
    ),
  ];

  logChatDebug("db.delete.characters", {
    characters: ids.length,
    lorebooks: doomedBooks.length,
    cards: doomedCards.length,
  });
  await db.delete(cards).where(inArray(cards.id, doomedCards));
  await db.delete(lorebooks).where(inArray(lorebooks.id, doomedBooks));
  await db.delete(jsPlugins).where(inArray(jsPlugins.characterId, ids));
  await db.delete(characters).where(inArray(characters.id, ids));
  await db.delete(media).where(inArray(media.id, doomedMedia));
  await noteLocalDbRowsDeleted();
}

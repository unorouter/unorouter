"use client";

import { upsertLocalMedia } from "@/lib/db/client/data/media/media";
import { jsPluginStore } from "@/lib/db/client/data/rp/js-plugins";
import {
  characterStore,
  dropCharactersWithRelated,
  findLocalLorebookCopy,
  insertLorebook,
  upsertLocalCardBundle,
  updateLocalCharacter,
} from "@/lib/db/client/data/rp/rp";
import { queryKeys } from "@/lib/react-query/keys";
import { base64ToUint8, rec, uid, uint8ToBase64 } from "@/lib/utils/base";
import { msg } from "@/lib/config/constants";
import { regexScriptsFromCardData } from "@/lib/ai/chat/regex-scripts";
import type { ImportedResult } from "@/lib/validation/uno-import";
import { runUrlImport } from "./use-url-import";
import { useApiMutation } from "@/lib/react-query/hooks";
import { dayjs } from "@/lib/utils/format/date";
import { makeRpEntity } from "./factory";
import type { CharacterRow } from "@/lib/db/schema/rows";
import { toast } from "sonner";
import { useTranslations } from "next-intl";

const characters = makeRpEntity<
  CharacterRow,
  Record<string, unknown>,
  Record<string, unknown>
>({
  listKey: queryKeys.characters,
  itemKey: queryKeys.character,
  store: characterStore,
});

export const useCharactersQuery = characters.useList;
export const useCharacterQuery = characters.useItem;
export const useCreateCharacterMutation = characters.useCreate;
export const useUpdateCharacterMutation = characters.useUpdate;
export const useDeleteCharacterMutation = characters.useDelete;
export const useDeleteCharactersMutation = characters.useDeleteMany;
export const useDuplicateCharacterMutation = characters.useDuplicate;

export const useDeleteCharactersWithRelatedMutation = () =>
  useApiMutation({
    mutationFn: async (ids: string[]) => {
      await dropCharactersWithRelated(ids);
      return { ids };
    },
    invalidates: [
      queryKeys.characters(),
      queryKeys.cards(),
      queryKeys.lorebooks(),
      queryKeys.jsPlugins(),
    ],
    onSuccess: (_data, ids, qc) => {
      for (const id of ids)
        qc.removeQueries({ queryKey: queryKeys.character(id) });
    },
  });

async function saveMedia(
  mimeType: string,
  dataBase64: string,
  sizeBytes = base64ToUint8(dataBase64).byteLength,
): Promise<string> {
  const id = uid();
  await upsertLocalMedia({ id, convId: null, mimeType, sizeBytes, dataBase64 });
  return id;
}

// An identical lorebook already saved is linked instead of copied again.
async function reuseOrInsertLorebook(
  book: Parameters<typeof insertLorebook>[0] & {
    entries: Parameters<typeof findLocalLorebookCopy>[1];
  },
) {
  const copy = await findLocalLorebookCopy(book.name, book.entries);
  return copy
    ? { id: copy, reused: true }
    : { id: await insertLorebook(book), reused: false };
}

async function persistCharacterSetupFromFile(
  file: File,
  lorebookIds: string[] = [],
) {
  const { card, imageBytes, imageMime, namedAssets } =
    await import("@/lib/ai/rp/character-card").then((m) =>
      m.parseCharacterCardFile(file),
    );

  const now = dayjs().toDate();
  const characterId = uid();
  const regexScripts = regexScriptsFromCardData(card.raw.data);
  const ext = rec(rec(card.raw.data)?.extensions);
  const tavernHelper = !!(ext?.tavern_helper || ext?.TavernHelper_scripts);
  const risuTriggers = rec(ext?.risuai)?.triggerscript;

  const avatarMediaId =
    imageBytes && imageMime
      ? await saveMedia(
          imageMime,
          uint8ToBase64(imageBytes),
          imageBytes.byteLength,
        )
      : null;

  const assets: { name: string; mediaId: string }[] = [];
  for (const asset of namedAssets) {
    const mediaId = await saveMedia(
      asset.mime,
      uint8ToBase64(asset.bytes),
      asset.bytes.byteLength,
    );
    assets.push({ name: asset.name, mediaId });
  }

  await characterStore.upsert({
    id: characterId,
    name: card.name,
    avatarMediaId,
    description: card.description ?? null,
    personality: card.personality ?? null,
    scenario: card.scenario ?? null,
    firstMessage: card.firstMessage ?? null,
    alternateGreetings: card.alternateGreetings ?? null,
    exampleMessages: card.exampleMessages ?? null,
    systemPrompt: card.systemPrompt ?? null,
    postHistoryInstructions: card.postHistoryInstructions ?? null,
    defaultReasoningEffort: null,
    tags: card.tags ?? null,
    regexScripts: regexScripts.length > 0 ? regexScripts : null,
    triggers: Array.isArray(risuTriggers) ? risuTriggers : null,
    alwaysActive: true,
    matchWholeWords: false,
    assets: assets.length > 0 ? assets : null,
    createdAt: now,
    updatedAt: now,
  });

  let lorebookId: string | null = null;
  let reusedLorebooks = 0;
  try {
    const characterBook = rec(card.raw.data)?.character_book;
    if (characterBook) {
      const parsed = await import("@/lib/ai/rp/lorebook-import").then((m) =>
        m.parseLorebookJson(characterBook, `${card.name} lorebook`),
      );
      if (parsed && parsed.entries.length > 0) {
        const book = await reuseOrInsertLorebook(parsed);
        lorebookId = book.id;
        if (book.reused) reusedLorebooks++;
      }
    }
  } catch {
    lorebookId = null;
  }

  const cardId = uid();
  await upsertLocalCardBundle({
    card: {
      id: cardId,
      name: card.name,
      description: card.description ?? null,
      personaId: null,
      createdAt: now,
      updatedAt: now,
    },
    cardCharacters: [{ cardId, characterId, orderIndex: 0 }],
    cardLorebooks: [...(lorebookId ? [lorebookId] : []), ...lorebookIds].map(
      (id, orderIndex) => ({ cardId, lorebookId: id, orderIndex }),
    ),
  });

  return { characterId, lorebookId, cardId, reusedLorebooks, tavernHelper };
}

const IMPORT_INVALIDATES = [
  queryKeys.characters(),
  queryKeys.jsPlugins(),
  queryKeys.lorebooks(),
  queryKeys.cards(),
];

function importToasts(
  t: ReturnType<typeof useTranslations<never>>,
  res: { tavernHelper: boolean; reusedLorebooks: number },
) {
  if (res.tavernHelper) {
    toast.warning(t("RP.CHARACTERS_IMPORT_TAVERN_HELPER"), {
      duration: 15_000,
    });
  }
  if (res.reusedLorebooks > 0) {
    toast.info(
      t("RP.CHARACTERS_IMPORT_LOREBOOK_REUSED", {
        count: res.reusedLorebooks,
      }),
    );
  }
}

export function useImportCharacterCardMutation() {
  const t = useTranslations();
  return useApiMutation({
    mutationFn: (file: File) => persistCharacterSetupFromFile(file),
    invalidates: IMPORT_INVALIDATES,
    onSuccess: (res) => importToasts(t, res),
  });
}

export function useImportCharacterFromUrlMutation() {
  const t = useTranslations();
  return useApiMutation({
    mutationFn: (input: string) => runUrlImport(input, persistImportedCards),
    invalidates: IMPORT_INVALIDATES,
    onSuccess: (res) => {
      if (res.withoutDefinition.length > 0) {
        toast.warning(
          t("RP.CHARACTERS_IMPORT_NO_DEFINITION", {
            names: res.withoutDefinition.join(", "),
          }),
          { duration: 15_000 },
        );
      }
      importToasts(t, res);
      if (res.privateScripts.length > 0) {
        toast.warning(
          `${t("ERRORS.CARD_IMPORT_SCRIPTS_PRIVATE")}: ${res.privateScripts.join(", ")}`,
          { duration: 15_000 },
        );
      }
      if (res.privateBooks.length > 0) {
        toast.warning(
          `${t("ERRORS.CARD_IMPORT_LOREBOOK_PRIVATE")}: ${res.privateBooks.join(", ")}`,
          { duration: 15_000 },
        );
      }
    },
  });
}

// One URL can carry many characters (a reference document holds 29), so this
// takes the whole list and keeps every card in it. A source with nothing
// card-shaped in it is the only failure: a mixed result whose other items
// belong to lorebooks or presets is not this hook's problem.
async function persistImportedCards(results: ImportedResult[]) {
  const cards = results.filter((r) => "card" in r);
  if (cards.length === 0) {
    throw new Error(msg("ERRORS.CARD_IMPORT_FETCH_FAILED"));
  }
  const withoutDefinition: string[] = [];
  const privateBooks: string[] = [];
  const privateScripts: string[] = [];
  let reusedLorebooks = 0;
  let tavernHelper = false;
  for (const card of cards) {
    const saved = await persistImportedCard(card);
    reusedLorebooks += saved.reusedLorebooks;
    tavernHelper ||= saved.tavernHelper;
    const data = card.card.data;
    // A hidden definition arrives as a name, a greeting and a picture.
    const blank = [
      "description",
      "personality",
      "scenario",
      "mes_example",
    ].every((k) => typeof data[k] !== "string" || data[k].trim() === "");
    if (blank) withoutDefinition.push(String(data.name ?? ""));
    if ("skipped" in card) {
      privateBooks.push(...card.skipped.map((sk) => sk.title));
    }
    if ("skippedScripts" in card && card.skippedScripts) {
      privateScripts.push(...card.skippedScripts);
    }
  }
  return {
    withoutDefinition,
    privateBooks,
    privateScripts,
    reusedLorebooks,
    tavernHelper,
  };
}

async function persistImportedCard(result: ImportedResult) {
  if (!("card" in result)) {
    throw new Error(msg("ERRORS.CARD_IMPORT_FETCH_FAILED"));
  }
  const rich = result.kind === "rich-character" ? result : null;

  // A Date, not an ISO string: the timestamp columns are timestamp_ms, so
  // drizzle calls .getTime() on whatever it is given and a string throws.
  const now = dayjs().toDate();
  const lorebookIds: string[] = [];
  let reusedLorebooks = 0;
  for (const book of result.lorebooks ?? []) {
    if (book.entries.length === 0) continue;
    const saved = await reuseOrInsertLorebook(book);
    lorebookIds.push(saved.id);
    if (saved.reused) reusedLorebooks++;
  }

  const json = JSON.stringify(result.card);
  const file = new File([json], "card.json", { type: "application/json" });
  const setup = await persistCharacterSetupFromFile(file, lorebookIds);

  const patch: Partial<CharacterRow> = {};
  if (result.avatar) {
    patch.avatarMediaId = await saveMedia(
      result.avatar.mimeType,
      result.avatar.base64,
    );
  }
  const assets: { name: string; mediaId: string }[] = [];
  for (const asset of rich?.assets ?? []) {
    const mediaId = await saveMedia(asset.mimeType, asset.base64);
    assets.push({ name: asset.name, mediaId });
  }
  if (assets.length > 0) patch.assets = assets;
  if (rich?.regexScripts) patch.regexScripts = rich.regexScripts;
  if (rich?.triggers) patch.triggers = rich.triggers;
  if (Object.keys(patch).length > 0) {
    await updateLocalCharacter(setup.characterId, {
      ...patch,
      updatedAt: dayjs().toDate(),
    });
  }
  for (const plugin of ("plugins" in result && result.plugins) || []) {
    await jsPluginStore.upsert({
      id: uid(),
      name: plugin.name,
      script: plugin.script,
      kind: plugin.kind ?? "janitor",
      enabled: true,
      characterId: setup.characterId,
      createdAt: now,
      updatedAt: now,
    });
  }
  return {
    ...setup,
    reusedLorebooks: setup.reusedLorebooks + reusedLorebooks,
  };
}

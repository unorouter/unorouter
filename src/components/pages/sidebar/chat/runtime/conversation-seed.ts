"use client";

import {
  replaceLocalConversationBindings,
  updateLocalConversationSettings,
  conversationStore,
  upsertLocalMessage,
  upsertLocalMessageItem,
} from "@/lib/db/client/data/chat/chat";
import {
  characterStore,
  readLocalLorebook,
  personaStore,
  presetStore,
} from "@/lib/db/client/data/rp/rp";
import { resolveGreetingSource } from "@/lib/ai/chat/greeting-source";
import { expandMacros } from "@/lib/ai/chat/macros";
import { loadoutId } from "@/lib/ai/rp/default-entity";
import type { LorebookRow } from "@/lib/db/schema/rows";
import { DEFAULT_AUTHOR_NOTE_DEPTH } from "@/lib/config/constants";
import { logChatDebug } from "@/lib/utils/chat-debug-log";
import { uid } from "@/lib/utils/base";
import type { ChatUIMessage } from "@/lib/types";
import type { PricingCatalogData } from "@/openapi";
import { invalidateAndBroadcast } from "@/lib/react-query/cross-tab-invalidate";
import { queryKeys } from "@/lib/react-query/keys";
import { pickBestDeal } from "@/lib/ai/chat/best-deal";
import {
  CHAT_STORE_KEY,
  chatStoreStorage,
  chatDefaultsAtom,
  chatGroupAtom,
  chatLoadoutAtom,
  bestDealAtom,
  chatModelAtom,
  chatStore,
  chatWebSearchAtom,
  setLiveMessages,
  greetingIndexAtom,
  greetingSeedAtom,
  INITIAL_CHAT_STATE,
} from "@/store/chat-store";
import type { QueryClient } from "@tanstack/react-query";
import { dayjs } from "@/lib/utils/format/date";

type SeedArgs = {
  convId: string;
  queryClient: QueryClient;
  /** Pre-translated: this module runs outside React. */
  noModelsError: string;
};

// The send wrapper and thread initialize both seed, unordered; send MUST await it.
const seeding = new Map<string, Promise<void>>();

export function seedConversation(args: SeedArgs): Promise<void> {
  const existing = seeding.get(args.convId);
  if (existing) return existing;
  const work = seed(args);
  seeding.set(args.convId, work);
  work.catch(() => seeding.delete(args.convId));
  return work;
}

async function seed(args: SeedArgs): Promise<void> {
  const id = args.convId;
  const queryClient = args.queryClient;

  const pricing = queryClient.getQueryData<PricingCatalogData>(
    queryKeys.pricingCatalog(),
  );
  const bestDeal = chatStore.get(bestDealAtom);
  const dealPick = bestDeal.enabled
    ? pickBestDeal(pricing?.models, bestDeal.pool)
    : null;
  if (dealPick) chatStore.set(chatModelAtom, dealPick.model_name);
  let model = chatStore.get(chatModelAtom);
  if (!model) model = pricing?.first_free_model ?? null;
  if (!model) throw new Error(args.noModelsError);

  const now = dayjs().toDate();

  // Cookie directly, not just the atom: the atom hydrates after mount, so a new chat
  // created in that window seeds null over the user's defaults.
  const cookieState = chatStoreStorage.getItem(
    CHAT_STORE_KEY,
    INITIAL_CHAT_STATE,
  );
  const defaults = {
    ...(cookieState.defaults ?? {}),
    ...chatStore.get(chatDefaultsAtom),
  };
  const picked = chatStore.get(chatLoadoutAtom);
  const loadout = {
    ...picked,
    presetId: loadoutId(picked.presetId, await presetStore.list()),
    personaId: loadoutId(picked.personaId, await personaStore.list()),
  };
  const hasPreset = !!loadout.presetId;
  const seedField = <K extends keyof typeof defaults>(key: K) =>
    hasPreset ? null : (defaults[key] ?? null);
  const boundPreset = loadout.presetId
    ? await presetStore.get(loadout.presetId)
    : null;
  const seedMaxTokens =
    boundPreset?.maxTokens != null ? null : (defaults.maxTokens ?? null);
  await conversationStore.upsert({
    id,
    title: null,
    totalInputTokens: 0,
    totalOutputTokens: 0,
    totalCost: 0,
    createdAt: now,
    updatedAt: now,
    defaultModel: model,
    personaId: loadout.personaId ?? null,
    presetId: loadout.presetId ?? null,
    systemPromptOverride: null,
    authorNote: null,
    authorNoteDepth: DEFAULT_AUTHOR_NOTE_DEPTH,
    chatMemory: seedField("chatMemory"),
    reasoningEffort: defaults.reasoningEffort ?? null,
    // The composer globe is what the user sees on a new chat; seeding from the
    // defaults instead switched it off again on the first send.
    webSearchEnabled: chatStore.get(chatWebSearchAtom),
    webSearchEngine: defaults.webSearchEngine ?? "auto",
    webSearchContextSize: defaults.webSearchContextSize ?? "medium",
    temperature: seedField("temperature"),
    topP: seedField("topP"),
    topK: seedField("topK"),
    minP: seedField("minP"),
    topA: seedField("topA"),
    frequencyPenalty: seedField("frequencyPenalty"),
    presencePenalty: seedField("presencePenalty"),
    repetitionPenalty: seedField("repetitionPenalty"),
    maxTokens: seedMaxTokens,
    extraBody: seedField("extraBody"),
    streamingEnabled: seedField("streamingEnabled"),
    autoScrollStream:
      boundPreset?.autoScrollStream ?? defaults.autoScrollStream ?? null,
    showReasoning: seedField("showReasoning"),
    memoryEnabled: seedField("memoryEnabled"),
    imageEnabled: seedField("imageEnabled"),
    voiceEnabled: defaults.voiceEnabled ?? null,
    voicePresetId: loadout.voicePresetId ?? defaults.voicePresetId ?? null,
    utilityModel: seedField("utilityModel"),
    titleModel: seedField("titleModel"),
    titlePrompt: seedField("titlePrompt"),
    promptInstruction: seedField("promptInstruction"),
    imageModel: seedField("imageModel"),
    imagePreview: seedField("imagePreview"),
    useCharAvatarRef: seedField("useCharAvatarRef"),
    group: chatStore.get(chatGroupAtom),
  });

  logChatDebug("conv.initialized", {
    convId: id,
    model,
    presetId: loadout.presetId ?? null,
    boundPresetFound: !!boundPreset,
    personaId: loadout.personaId ?? null,
    characterCount: loadout.characterIds.length,
    lorebookCount: loadout.lorebookIds.length,
    temperature: seedField("temperature"),
    maxTokens: seedMaxTokens,
    chatMemory: seedField("chatMemory"),
    defaultsPresent: Object.entries(defaults)
      .filter(([, v]) => v != null)
      .map(([k]) => k),
  });

  if (loadout.characterIds.length > 0 || loadout.lorebookIds.length > 0) {
    await replaceLocalConversationBindings(id, {
      conversationCharacters: loadout.characterIds.map((cid, i) => ({
        characterId: cid,
        orderIndex: i,
      })),
      conversationLorebooks: loadout.lorebookIds.map((lid, i) => ({
        lorebookId: lid,
        orderIndex: i,
      })),
    });
  }

  const character = loadout.characterIds[0]
    ? await characterStore.get(loadout.characterIds[0])
    : null;
  const persona = loadout.personaId
    ? await personaStore.get(loadout.personaId)
    : null;
  const greetingBooks: LorebookRow[] = [];
  if (!character?.firstMessage) {
    for (const lid of loadout.lorebookIds) {
      const book = await readLocalLorebook(lid);
      if (book?.greeting?.trim()) {
        greetingBooks.push(book);
        break;
      }
    }
  }
  const source = resolveGreetingSource({
    character: character ?? null,
    lorebooks: greetingBooks,
    persona: persona ?? null,
  });
  if (source) {
    const greetings = source.greetings;
    const greetingSeed = chatStore.get(greetingSeedAtom);
    const opened = Math.min(
      chatStore.get(greetingIndexAtom),
      greetings.length - 1,
    );
    let seededGreeting: { id: string; text: string } | null = null;
    for (let i = 0; i < greetings.length; i++) {
      const msgId = uid();
      const vars: Record<string, string> = {};
      const expandedGreeting = expandMacros(greetings[i], {
        ...source.scope,
        vars,
        seed: greetingSeed,
      });
      await upsertLocalMessage({
        id: msgId,
        convId: id,
        parentId: null,
        characterId: source.characterId,
        role: "assistant",
        model: null,
        branchIndex: i,
        isActiveBranch: i === opened,
        branchVars: Object.keys(vars).length ? JSON.stringify(vars) : null,
        isEdited: false,
        createdAt: now,
        updatedAt: now,
      });
      await upsertLocalMessageItem({
        id: uid(),
        messageId: msgId,
        sequenceIndex: 0,
        type: "text",
        data: { text: expandedGreeting },
      });
      if (i === opened) {
        seededGreeting = { id: msgId, text: expandedGreeting };
      }
    }
    if (opened > 0) {
      await updateLocalConversationSettings({
        convId: id,
        firstMsgIndex: opened - 1,
        updatedAt: now,
      });
    }
    chatStore.set(greetingIndexAtom, 0);
    chatStore.set(greetingSeedAtom, uid());
    if (seededGreeting) {
      const greetingMessage: ChatUIMessage = {
        id: seededGreeting.id,
        role: "assistant",
        parts: [{ type: "text", text: seededGreeting.text }],
      };
      setLiveMessages(
        (msgs) =>
          msgs.some((m) => m.id === seededGreeting.id)
            ? msgs
            : [greetingMessage, ...msgs],
        id,
      );
    }
    invalidateAndBroadcast(queryClient, [queryKeys.chatMessages(id)]);
  }

  invalidateAndBroadcast(queryClient, [queryKeys.conversations()]);
}

"use client";

import { groupOrder } from "@/lib/ai/chat/group-order";
import { collectRecentUserTexts } from "@/lib/ai/chat/pipeline/transforms";
import { keyHits } from "@/lib/ai/chat/prompt/lorebook";
import { LORE_LIMITS_SINCE } from "@/lib/config/constants";
import {
  messageStore,
  readConvHistoryForSend,
  readLocalConversationBindings,
  readLocalConversationSettings,
  readLocalMessages,
} from "@/lib/db/client/data/chat/chat";
import { characterStore } from "@/lib/db/client/data/rp/rp";
import type { CharacterRow } from "@/lib/db/schema/rows";
import { rec, recArr } from "@/lib/utils/base";

function sendArgText(arg: unknown): string {
  if (typeof arg === "string") return arg;
  const o = rec(arg);
  if (o) {
    if (typeof o.text === "string") return o.text;
    return recArr(o.parts)
      .filter((p) => p.type === "text" && typeof p.text === "string")
      .map((p) => p.text)
      .join(" ");
  }
  return "";
}

const ACTIVATION_SCAN_DEPTH = 4;

type Activation = Pick<
  CharacterRow,
  "alwaysActive" | "turnTriggers" | "matchWholeWords"
>;

function isActivated(ch: Activation | null, recent: string): boolean {
  const triggers = ch?.turnTriggers ?? [];
  if (!ch || ch.alwaysActive || triggers.length === 0) return true;
  return triggers.some((k) => keyHits(k, recent, ch.matchWholeWords));
}

async function readActiveBindings(convId: string) {
  const bindings = await readLocalConversationBindings(convId);
  return (bindings?.conversationCharacters ?? []).filter(
    (b) => b.isActive !== false,
  );
}

// A refreshed group reply stays with the character who wrote it.
export async function readReplySpeaker(
  convId: string,
  messageId: string,
): Promise<string | null> {
  const active = await readActiveBindings(convId);
  if (active.length <= 1) return null;
  const speaker = (await messageStore.get(messageId))?.characterId;
  return active.some((b) => b.characterId === speaker)
    ? (speaker ?? null)
    : null;
}

export async function computeSpeakingOrder(
  convId: string,
  sendArg: unknown,
): Promise<string[]> {
  const settings = await readLocalConversationSettings(convId);
  const active = await readActiveBindings(convId);
  if (active.length <= 1) return [];

  const text = sendArgText(sendArg);
  const gated = !!settings && settings.createdAt.getTime() >= LORE_LIMITS_SINCE;
  const recent = gated
    ? [
        text,
        ...collectRecentUserTexts(
          (await readConvHistoryForSend(convId)).branch,
          ACTIVATION_SCAN_DEPTH - 1,
        ),
      ].join("\n")
    : "";

  const cast = await Promise.all(
    active.map(async (b) => {
      const ch = await characterStore.get(b.characterId);
      return {
        id: b.characterId,
        name: ch?.name ?? "",
        talkness: typeof b.talkness === "number" ? b.talkness : null,
        orderIndex: b.orderIndex ?? 0,
        activated: !gated || isActivated(ch, recent),
      };
    }),
  );
  const activated = cast.filter((m) => m.activated);
  const members = activated.length > 0 ? activated : cast.slice(0, 1);
  const rows = await readLocalMessages(convId);
  const lastSpeakerId =
    rows?.findLast((m) => m.role === "assistant" && m.characterId)
      ?.characterId ?? null;
  return groupOrder(members, text, {
    orderByOrder: settings?.groupOrderByOrder === true,
    lastSpeakerId,
  }).map((m) => m.id);
}

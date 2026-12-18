"use client";

import { voicePresets, voiceSettings } from "@/lib/db/schema/client";
import { makeTableStore } from "@/lib/db/client/data/table-store";
import { conversationStore } from "@/lib/db/client/data/chat/chat";
import type { VoiceSettingsRow } from "@/lib/db/schema/rows";
import type { LocalRowInput } from "@/lib/types";
import { asc } from "drizzle-orm";

const VOICE_SETTINGS_ID = "default";
const voiceStore = makeTableStore(voiceSettings, voiceSettings.id);

export const voicePresetStore = makeTableStore(voicePresets, voicePresets.id, {
  defaultOrderBy: asc(voicePresets.name),
});

export const readLocalVoiceSettings = () => voiceStore.get(VOICE_SETTINGS_ID);
export const upsertLocalVoiceSettings = (row: LocalRowInput) =>
  voiceStore.upsert({ ...row, id: VOICE_SETTINGS_ID });

const NOT_IN_PRESET = new Set(["id", "apiKey", "createdAt", "updatedAt"]);

export const toVoicePresetSettings = (row: Record<string, unknown>) =>
  Object.fromEntries(
    Object.entries(row).filter(([k]) => !NOT_IN_PRESET.has(k)),
  );

// A stored preset is trusted only where it matches the live row's shape, so an
// older preset missing a field keeps the current value.
function overlay(base: VoiceSettingsRow, preset: Record<string, unknown>) {
  const patch = Object.fromEntries(
    Object.entries(preset).filter(([k, v]) => {
      if (NOT_IN_PRESET.has(k) || !(k in base)) return false;
      const current = Object.entries(base).find(([key]) => key === k)?.[1];
      if (v === null) return current === null || typeof current === "string";
      if (current === null) return typeof v === "string";
      if (Array.isArray(current)) return Array.isArray(v);
      return typeof v === typeof current;
    }),
  );
  return { ...base, ...patch };
}

export async function readVoiceSettingsFor(convId: string | null) {
  const base = await readLocalVoiceSettings();
  if (!base || !convId) return base;
  const conv = await conversationStore.get(convId);
  const preset = conv?.voicePresetId
    ? await voicePresetStore.get(conv.voicePresetId)
    : null;
  return preset ? overlay(base, preset.settings) : base;
}

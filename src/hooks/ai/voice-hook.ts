"use client";

import { logChatDebug } from "@/lib/utils/chat-debug-log";

import { AUTO_GROUP, NONE_VALUE } from "@/lib/config/constants";

import {
  readLocalVoiceSettings,
  toVoicePresetSettings,
  upsertLocalVoiceSettings,
  voicePresetStore,
} from "@/lib/db/client/data/voice";
import { uid } from "@/lib/utils/base";
import { queryKeys } from "@/lib/react-query/keys";
import { useApiMutation } from "@/lib/react-query/hooks";
import { rec, recArr, stringItems } from "@/lib/utils/base";
import { dayjs } from "@/lib/utils/format/date";
import {
  shortVoiceId,
  type FishVoice,
  type FishVoiceLanguage,
  type VoiceSettingsForm,
} from "@/lib/validation/voice";
import { useQuery } from "@tanstack/react-query";

function voiceRowFromForm(form: VoiceSettingsForm) {
  return {
    ...form,
    apiKey: form.apiKey.trim().replace(/^Bearer\s+/i, ""),
    voiceId: form.voiceId || null,
    narratorVoiceId: form.narratorVoiceId || null,
    voiceName: form.voiceName.trim() || null,
    speakerPrompt: form.speakerPrompt.trim() || null,
    speakerModel:
      form.speakerModel && form.speakerModel !== NONE_VALUE
        ? form.speakerModel
        : null,
    speakerGroup:
      form.speakerGroup && form.speakerGroup !== AUTO_GROUP
        ? form.speakerGroup
        : null,
  };
}

export function useVoicePresetsQuery() {
  return useQuery({
    queryKey: queryKeys.voicePresets(),
    queryFn: async () => (await voicePresetStore.list()) ?? [],
  });
}

// id null creates a preset, otherwise it overwrites that one.
export function useSaveVoicePresetMutation() {
  return useApiMutation({
    mutationFn: async (args: {
      id: string | null;
      name: string;
      form: VoiceSettingsForm;
    }) => {
      const now = dayjs().toDate();
      const id = args.id ?? uid();
      await voicePresetStore.upsert({
        id,
        name: args.name.trim(),
        settings: toVoicePresetSettings(voiceRowFromForm(args.form)),
        updatedAt: now,
      });
      return { id };
    },
    invalidates: [queryKeys.voicePresets()],
    successKey: "CHAT.VOICE.PRESET_SAVED",
  });
}

export function useDeleteVoicePresetMutation() {
  return useApiMutation({
    mutationFn: (id: string) => voicePresetStore.drop(id),
    invalidates: [queryKeys.voicePresets()],
  });
}

export function useVoiceSettingsQuery() {
  return useQuery({
    queryKey: queryKeys.voiceSettings(),
    queryFn: async () => (await readLocalVoiceSettings()) ?? null,
  });
}

export function useSaveVoiceSettingsMutation() {
  return useApiMutation({
    mutationFn: async (form: VoiceSettingsForm) => {
      const before = await readLocalVoiceSettings().catch(() => null);
      logChatDebug("voice.settings.save", {
        speakers: form.speakers.length,
        storedSpeakers: before?.speakers?.length ?? null,
        defaultName: !!form.voiceName.trim(),
        voice: shortVoiceId(form.voiceId),
        storedVoice: shortVoiceId(before?.voiceId),
        narrator: shortVoiceId(form.narratorVoiceId),
        storedNarrator: shortVoiceId(before?.narratorVoiceId),
        model: form.model,
      });
      const now = dayjs().toDate();
      await upsertLocalVoiceSettings({
        ...voiceRowFromForm(form),
        createdAt: now,
        updatedAt: now,
      });
    },
    invalidates: [queryKeys.voiceSettings()],
    successKey: "CHAT.VOICE.SAVED",
  });
}

export function useFishVoicesQuery(
  query: string,
  lang: FishVoiceLanguage | "",
  apiKey: string,
) {
  return useQuery({
    queryKey: queryKeys.fishVoices(query, lang),
    enabled: apiKey.trim().length > 0,
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<FishVoice[]> => {
      const res = await fetch(
        `/api/ai/voice/fish/voices?${new URLSearchParams({ q: query, ...(lang && { lang }) })}`,
        { headers: { authorization: `Bearer ${apiKey.trim()}` } },
      );
      if (!res.ok) throw new Error(`Fish Audio ${res.status}`);
      return recArr(rec(await res.json())?.items).flatMap((m) =>
        typeof m._id === "string" && typeof m.title === "string"
          ? [
              {
                id: m._id,
                title: m.title,
                languages: stringItems(m.languages),
                tags: stringItems(m.tags),
              },
            ]
          : [],
      );
    },
  });
}

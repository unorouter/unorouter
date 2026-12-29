"use client";

import { useApiMutation } from "@/lib/react-query/hooks";
import { isRecord, safeJsonParse } from "@/lib/utils/base";
import { msg, NATIVE_VERSION, ORPG_VERSION } from "@/lib/config/constants";
import {
  bumpLocalConvUpdatedAt,
  readLocalConversationBindings,
  readLocalConversationSettings,
  replaceLocalConversationBindings,
  setLocalLorebookActive,
  updateLocalConversationSettings,
  upsertLocalConversationSettings,
} from "@/lib/db/client/data/chat/chat";
import {
  buildNativeExport,
  persistMappedImport,
  toOrpg,
} from "@/lib/db/client/data/transfer/native";
import { forkConversationFromMessage } from "@/lib/db/client/data/transfer/fork";
import {
  mapNativeImport,
  mapOrpgImport,
} from "@/lib/db/client/data/transfer/map";
import {
  importJanitorAiExport,
  importJanitorAiFile,
  looksLikeJanitorAiExport,
} from "@/lib/db/client/data/transfer/janitorai";
import {
  importSillyTavernChat,
  looksLikeSillyTavernChat,
} from "@/lib/db/client/data/transfer/sillytavern";
import { queryKeys } from "@/lib/react-query/keys";
import type {
  UpdateConversationBindingsBody,
  UpdateConversationSettingsBody,
} from "@/lib/validation/chat";
import type { ConversationExportFormat } from "@/lib/validation/rp";
import { useQuery } from "@tanstack/react-query";
import { dayjs } from "@/lib/utils/format/date";

export function useChatSettingsQuery(convId?: string) {
  return useQuery({
    queryKey: queryKeys.chatSettings(convId!),
    queryFn: async () => {
      if (!convId) return null;
      return (await readLocalConversationSettings(convId)) ?? null;
    },
    enabled: !!convId,
  });
}

export function useUpdateChatSettingsMutation() {
  return useApiMutation({
    mutationFn: async (args: {
      convId: string;
      body: UpdateConversationSettingsBody;
    }) => {
      const patch = {
        ...args.body,
        convId: args.convId,
        updatedAt: dayjs().toDate(),
      };
      if (await readLocalConversationSettings(args.convId))
        await updateLocalConversationSettings(patch);
      else
        await upsertLocalConversationSettings({ defaultModel: "", ...patch });
    },
    invalidates: (args) => [queryKeys.chatSettings(args.convId)],
  });
}

export function useChatBindingsQuery(convId?: string) {
  return useQuery({
    queryKey: queryKeys.chatBindings(convId!),
    queryFn: async () => {
      if (!convId) throw new Error("not-found");
      const local = await readLocalConversationBindings(convId);
      return {
        characters: local?.conversationCharacters ?? [],
        lorebooks: local?.conversationLorebooks ?? [],
      };
    },
    enabled: !!convId,
  });
}

export function useUpdateChatBindingsMutation() {
  return useApiMutation({
    mutationFn: async (args: {
      convId: string;
      body: UpdateConversationBindingsBody;
    }) => {
      await replaceLocalConversationBindings(args.convId, {
        conversationCharacters: args.body.characters ?? [],
        conversationLorebooks: (args.body.lorebookIds ?? []).map((lid) => ({
          lorebookId: lid,
        })),
      });
      await bumpLocalConvUpdatedAt(args.convId);
      return { id: args.convId };
    },
    invalidates: (args) => [queryKeys.chatBindings(args.convId)],
  });
}

export function useToggleChatLorebookMutation() {
  return useApiMutation({
    mutationFn: async (args: {
      convId: string;
      lorebookId: string;
      isActive: boolean;
    }) => {
      await setLocalLorebookActive(args.convId, args.lorebookId, args.isActive);
      return { id: args.convId };
    },
    invalidates: (args) => [queryKeys.chatBindings(args.convId)],
  });
}

const LARGE_IMPORT_BYTES = 100 * 1024 * 1024;

export function useImportConversationMutation() {
  return useApiMutation({
    mutationFn: async (file: File) => {
      // Only the JanitorAI bulk export gets this big, and reading it whole
      // crashes the tab.
      if (file.size > LARGE_IMPORT_BYTES) return importJanitorAiFile(file);
      const text = await file.text();

      if (looksLikeSillyTavernChat(text)) {
        return importSillyTavernChat(text);
      }

      const parsed = safeJsonParse<unknown>(text, null);
      if (!isRecord(parsed)) {
        throw new Error(msg("ERRORS.IMPORT_INVALID_JSON"));
      }

      // JanitorAI's community bulk exporter writes one file holding EVERY chat,
      // so this branch can create hundreds of conversations from a single
      // import. It carries no card or lorebook, only history.
      if (looksLikeJanitorAiExport(parsed)) {
        return importJanitorAiExport(parsed);
      }
      if (parsed.version === NATIVE_VERSION) {
        return persistMappedImport(mapNativeImport(parsed));
      }
      if (parsed.version === ORPG_VERSION) {
        return persistMappedImport(mapOrpgImport(parsed));
      }
      throw new Error(msg("ERRORS.IMPORT_UNSUPPORTED_VERSION"));
    },
    invalidates: [
      queryKeys.conversations(),
      queryKeys.characters(),
      queryKeys.personas(),
      queryKeys.lorebooks(),
      queryKeys.presets(),
    ],
  });
}

export function useExportConversation() {
  return useApiMutation({
    mutationFn: async (args: {
      convId: string;
      format: ConversationExportFormat;
    }) => {
      const native = await buildNativeExport(args.convId);
      return args.format === "orpg" ? toOrpg(native) : native;
    },
  });
}

export function useForkConversationMutation() {
  return useApiMutation({
    mutationFn: (args: { convId: string; messageId: string }) =>
      forkConversationFromMessage(args.convId, args.messageId),
    invalidates: [queryKeys.conversations()],
  });
}

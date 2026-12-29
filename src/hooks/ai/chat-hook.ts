"use client";

import { useApiMutation, useElysiaQuery } from "@/lib/react-query/hooks";

import { msg } from "@/lib/config/constants";
import { queryKeys } from "@/lib/react-query/keys";
import { rpc } from "@/lib/rpc";
import {
  clearLiveError,
  getThreadRuntime,
  reloadLiveThreadFromDb,
  setLiveMessages,
} from "@/store/chat-store";
import { handleElysia, uid, uint8ToBase64 } from "@/lib/utils/base";
import { upsertLocalMedia } from "@/lib/db/client/data/media/media";
import {
  pollCustomVideo,
  type CustomVideoApi,
} from "@/components/pages/sidebar/chat/runtime/transport/custom-video";
import {
  fetchProviderMedia,
  resolveCustomModel,
} from "@/components/pages/sidebar/chat/runtime/transport/provider-fetch";
import { dayjs } from "@/lib/utils/format/date";
import { logChatDebug } from "@/lib/utils/chat-debug-log";
import type { PersistMessageItem } from "@/lib/validation/chat";
import {
  deleteLocalChatGroup,
  conversationStore,
  bumpLocalConvUpdatedAt,
  deleteLocalMessagesForConv,
  readLocalChatGroups,
  readLocalConversationBundle,
  readLocalConversations,
  messageStore,
  setLocalActiveBranch,
  spliceDeleteLocalMessage,
  replaceLocalConversationBindings,
  replaceLocalMessageItems,
  setChatGroupParent,
  updateLocalConversationSettings,
  chatGroupStore,
  updateLocalMessage,
  upsertLocalMessage,
  upsertLocalMessageItem,
  readJoinedMessages,
} from "@/lib/db/client/data/chat/chat";
import {
  keepPreviousData,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import type { QueryClient } from "@tanstack/react-query";

type ConvIdArg = { id: string };
type UpdateConvBody = { title?: string | null; model?: string };
type EditMessageBody = { items: PersistMessageItem[] };

export function useConversationsQuery(keyword?: string) {
  return useQuery({
    queryKey: queryKeys.conversations(keyword),
    queryFn: async () => {
      const all = await readLocalConversations();
      const k = keyword?.toLowerCase();
      return k
        ? all.filter((c) => (c.title ?? "").toLowerCase().includes(k))
        : all;
    },
    placeholderData: keepPreviousData,
  });
}

export function useChatGroupsQuery() {
  return useQuery({
    queryKey: queryKeys.chatGroups(),
    queryFn: readLocalChatGroups,
  });
}

export function useCreateChatGroupMutation() {
  return useApiMutation({
    mutationFn: async (args: { name: string; parentId?: string }) => {
      const id = uid();
      await chatGroupStore.upsert({
        id,
        name: args.name.trim() || "New group",
        parentId: args.parentId ?? null,
      });
      return { id };
    },
    invalidates: () => [queryKeys.chatGroups()],
  });
}

export function useUpdateChatGroupMutation() {
  return useApiMutation({
    mutationFn: async (args: {
      id: string;
      patch: { name?: string; folded?: boolean };
    }) => {
      await chatGroupStore.update(args.id, args.patch);
      return { id: args.id };
    },
    invalidates: () => [queryKeys.chatGroups()],
  });
}

export function useDeleteChatGroupMutation() {
  return useApiMutation({
    mutationFn: async (args: { id: string }) => {
      await deleteLocalChatGroup(args.id);
      return { id: args.id };
    },
    invalidates: () => [queryKeys.chatGroups(), queryKeys.conversations()],
  });
}

export function useMoveChatGroupMutation() {
  return useApiMutation({
    mutationFn: async (args: { id: string; parentId: string | null }) => {
      await setChatGroupParent(args.id, args.parentId);
      return { id: args.id };
    },
    invalidates: () => [queryKeys.chatGroups()],
  });
}

export function useMoveConversationToGroupMutation() {
  return useApiMutation({
    mutationFn: async (args: { convId: string; groupId: string | null }) => {
      await conversationStore.update(args.convId, { groupId: args.groupId });
      return { id: args.convId };
    },
    invalidates: () => [queryKeys.conversations()],
  });
}

export function useConversationQuery(id?: string) {
  return useQuery({
    queryKey: queryKeys.chatMeta(id!),
    queryFn: async () => {
      if (id) {
        const local = await conversationStore.get(id);
        if (local) return local;
      }
      throw new Error("chat-not-found");
    },
    enabled: !!id,
    retry: false,
  });
}

export function useMessagesQuery(id?: string) {
  return useQuery({
    queryKey: queryKeys.chatMessages(id!),
    queryFn: () => (id ? readJoinedMessages(id) : []),
    enabled: !!id,
    placeholderData: keepPreviousData,
    retry: false,
  });
}

export function useUpdateConversationMutation() {
  return useApiMutation({
    mutationFn: async (args: ConvIdArg & { body: UpdateConvBody }) => {
      // UPDATE ... WHERE id, so a missing row is already a no-op.
      await updateLocalConversationSettings({
        convId: args.id,
        ...(args.body.title !== undefined && { title: args.body.title }),
        ...(args.body.model !== undefined && {
          defaultModel: args.body.model,
        }),
        updatedAt: dayjs().toDate(),
      });
      return { id: args.id, ...args.body };
    },
    invalidates: (args) =>
      args.body.title !== undefined
        ? [queryKeys.chatMeta(args.id), queryKeys.conversations()]
        : [queryKeys.chatMeta(args.id)],
  });
}

// The list key is a prefix of every search variant, so invalidating it covers
// them all. The per-conversation keys are not, and would otherwise serve a
// deleted chat's messages if its id came back.
function dropConversationCaches(qc: QueryClient, ids: readonly string[]) {
  for (const id of ids) {
    qc.removeQueries({ queryKey: queryKeys.chatMeta(id) });
    qc.removeQueries({ queryKey: queryKeys.chatMessages(id) });
    qc.removeQueries({ queryKey: queryKeys.chatSettings(id) });
    qc.removeQueries({ queryKey: queryKeys.chatBindings(id) });
    qc.removeQueries({ queryKey: queryKeys.requestLogList(id) });
  }
}

// Deleting the rows one at a time is the whole job: every child table hangs off
// conversations with ON DELETE CASCADE and the pragma is on, so a hand written
// multi table delete would only be a second place to forget one.
export function useDeleteConversationsMutation() {
  return useApiMutation({
    mutationFn: async (args: { ids: readonly string[] }) => {
      for (const id of args.ids) await conversationStore.drop(id);
      return { ids: args.ids };
    },
    invalidates: () => [queryKeys.conversations()],
    onSuccess: (data, _args, qc) => dropConversationCaches(qc, data.ids),
  });
}

export function useWebSearchStatusQuery(enabled: boolean) {
  return useElysiaQuery(
    queryKeys.webSearchStatus(),
    () => rpc.api.ai.chat["web-search"].status.get(),
    { enabled, staleTime: 5 * 60 * 1000 },
  );
}

export function useTaskStatusQuery(
  taskId: string,
  enabled = false,
  pollInterval: number | false = false,
) {
  return useElysiaQuery(
    queryKeys.taskStatus(taskId),
    () => rpc.api.ai.chat.task({ taskId }).get(),
    {
      enabled: enabled && !!taskId,
      retry: false,
      refetchInterval: (query) =>
        query.state.data?.status === "FAILURE" ? false : pollInterval,
      refetchIntervalInBackground: true,
    },
  );
}

export function useFinalizeTaskMutation() {
  return useApiMutation({
    mutationFn: async (args: {
      convId: string;
      msgId: string;
      taskId: string;
    }) => {
      const data = handleElysia(
        await rpc.api.ai.chat.task.finalize.post({ taskId: args.taskId }),
      );
      await replaceLocalMessageItems(args.msgId, [
        {
          id: uid(),
          messageId: args.msgId,
          sequenceIndex: 0,
          outputIndex: null,
          type: "text",
          data: {
            text: `![${data.kind === "image" ? "image" : "video"}](${data.url})`,
          },
        },
      ]);
      return data;
    },
    invalidates: (args) => [queryKeys.chatMessages(args.convId)],
  });
}

const CUSTOM_VIDEO_TERMINAL = new Set(["SUCCESS", "FAILURE"]);

// Polled from the browser against the user's own provider; the key never
// leaves the device, and a reload resumes from the persisted task item.
export function useCustomVideoStatusQuery(
  modelId: string,
  api: CustomVideoApi,
  taskId: string,
  enabled: boolean,
) {
  return useQuery({
    queryKey: queryKeys.customVideoStatus(taskId),
    queryFn: async ({ signal }) => {
      const custom = await resolveCustomModel(modelId);
      if (!custom) throw new Error(msg("ERRORS.CUSTOM_PROVIDER_MISSING"));
      return pollCustomVideo(custom.ctx, api, taskId, signal);
    },
    enabled: enabled && !!taskId,
    retry: 2,
    refetchInterval: (query) =>
      CUSTOM_VIDEO_TERMINAL.has(query.state.data?.status ?? "") ? false : 5000,
    refetchIntervalInBackground: true,
  });
}

// The provider's URL expires, so the file is copied into local media at once.
export function useFinalizeCustomVideoMutation() {
  return useApiMutation({
    mutationFn: async (args: {
      convId: string;
      msgId: string;
      modelId: string;
      url: string;
    }) => {
      const custom = await resolveCustomModel(args.modelId);
      if (!custom) throw new Error(msg("ERRORS.CUSTOM_PROVIDER_MISSING"));
      const blob = await fetchProviderMedia(custom.ctx, args.url);
      const bytes = new Uint8Array(await blob.arrayBuffer());
      const mediaId = uid();
      await upsertLocalMedia({
        id: mediaId,
        convId: args.convId,
        mimeType: blob.type.startsWith("video/") ? blob.type : "video/mp4",
        sizeBytes: bytes.length,
        dataBase64: uint8ToBase64(bytes),
      });
      const text = `{{inlay::${mediaId}}}`;
      await replaceLocalMessageItems(args.msgId, [
        {
          id: uid(),
          messageId: args.msgId,
          sequenceIndex: 0,
          outputIndex: null,
          type: "text",
          data: { text },
        },
      ]);
      return { text };
    },
    invalidates: (args) => [queryKeys.chatMessages(args.convId)],
  });
}

export function useEditMessageMutation() {
  return useApiMutation({
    mutationFn: async (args: {
      convId: string;
      msgId: string;
      body: EditMessageBody;
    }) => {
      const existing = await messageStore.get(args.msgId);
      logChatDebug("message.edit", {
        convId: args.convId,
        msgId: args.msgId,
        role: existing?.role ?? null,
        found: !!existing,
        items: args.body.items.length,
      });
      if (!existing) throw new Error(msg("ERRORS.MESSAGE_NOT_FOUND"));
      const itemsWithMsg = args.body.items.map((it, seq) => ({
        id: uid(),
        messageId: args.msgId,
        sequenceIndex: seq,
        outputIndex: null,
        type: it.type,
        data: it.data,
      }));
      await replaceLocalMessageItems(args.msgId, itemsWithMsg);
      const now = dayjs().toDate();
      await updateLocalMessage(args.msgId, { isEdited: true, updatedAt: now });
      await bumpLocalConvUpdatedAt(args.convId);
      return { items: itemsWithMsg };
    },
    invalidates: (args) => [queryKeys.chatMessages(args.convId)],
  });
}

export function useClearConversationMutation() {
  return useApiMutation({
    mutationFn: async (args: ConvIdArg) => {
      await deleteLocalMessagesForConv(args.id);
      await bumpLocalConvUpdatedAt(args.id);
      return { id: args.id };
    },
    invalidates: (args) => [queryKeys.chatMessages(args.id)],
    onSuccess: () => setLiveMessages(() => []),
  });
}

export function useDuplicateConversationMutation() {
  return useApiMutation({
    mutationFn: async (args: ConvIdArg) => {
      const srcId = args.id;
      const bundle = await readLocalConversationBundle(srcId);
      if (!bundle) throw new Error("not-found");
      const now = dayjs().toDate();
      const newId = uid();
      const idMap = new Map<string, string>();
      const newConv = {
        ...bundle.conversation,
        id: newId,
        createdAt: now,
        updatedAt: now,
      };
      await conversationStore.upsert(newConv);
      await replaceLocalConversationBindings(newId, {
        conversationCharacters: bundle.conversationCharacters.map((c) => ({
          characterId: c.characterId,
          orderIndex: c.orderIndex,
          isActive: c.isActive,
          overrides: c.overrides,
        })),
        conversationLorebooks: bundle.conversationLorebooks.map((l) => ({
          lorebookId: l.lorebookId,
          orderIndex: l.orderIndex,
          isActive: l.isActive,
        })),
      });
      for (const m of bundle.messages) {
        idMap.set(m.id, uid());
      }
      for (const m of bundle.messages) {
        await upsertLocalMessage({
          ...m,
          id: idMap.get(m.id)!,
          convId: newId,
          parentId: m.parentId ? (idMap.get(m.parentId) ?? null) : null,
        });
      }
      for (const it of bundle.messageItems) {
        const newMsgId = idMap.get(it.messageId);
        if (!newMsgId) continue;
        await upsertLocalMessageItem({
          ...it,
          id: uid(),
          messageId: newMsgId,
        });
      }
      return newConv;
    },
    invalidates: () => [queryKeys.conversations()],
  });
}

export function useSetActiveBranchMutation() {
  return useApiMutation({
    mutationFn: async (args: { convId: string; msgId: string }) => {
      // assistant-ui mints its own ids for optimistic and streaming messages.
      // Those are not rows, so persisting one silently loses the swipe; wait
      // for the real row to exist rather than writing a no-op.
      if (!(await messageStore.get(args.msgId))) return { id: args.msgId };
      await setLocalActiveBranch(args.convId, args.msgId);
      return { id: args.msgId };
    },
    invalidates: (args) => [queryKeys.chatMessages(args.convId)],
  });
}

export function useDeleteMessageMutation() {
  const qc = useQueryClient();
  return useApiMutation({
    mutationFn: async (args: { convId: string; msgId: string }) => {
      logChatDebug("message.delete", {
        convId: args.convId,
        msgId: args.msgId,
      });
      getThreadRuntime()?.deleteMessage(args.msgId);
      // Prune the live array BEFORE the await: the splice can throw and leave a deleted message on screen and in request history.
      setLiveMessages((msgs) => msgs.filter((m) => m.id !== args.msgId));
      clearLiveError();
      qc.removeQueries({ queryKey: queryKeys.chatMessages(args.convId) });
      try {
        await spliceDeleteLocalMessage(args.convId, args.msgId);
      } catch (e) {
        logChatDebug("message.delete.error", {
          msgId: args.msgId,
          error: String(e).slice(0, 200),
        });
        throw e;
      }
      try {
        await reloadLiveThreadFromDb(args.convId);
      } catch (e) {
        logChatDebug("thread.reload_failed", {
          error: String(e).slice(0, 200),
        });
      }
      return { id: args.msgId };
    },
    invalidates: (args) => [queryKeys.chatMessages(args.convId)],
  });
}

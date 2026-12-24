"use client";
/* eslint-disable react-hooks/refs -- assistant-ui calls runtimeHook per render;
   transport/adapter built once in refs, latest-value refs feed async callbacks. */

import { textOf } from "@/lib/ai/chat/pipeline/transforms";
import { maybeAutoContinue } from "@/components/pages/sidebar/chat/runtime/auto-continue";
import {
  createChatHistoryAdapter,
  type PersistTurn,
} from "@/components/pages/sidebar/chat/runtime/chat-history-adapter";
import { makeRoutingTransport } from "@/components/pages/sidebar/chat/runtime/transport/routing-chat-transport";
import { createLocalAttachmentAdapter } from "@/components/pages/sidebar/chat/runtime/chat-utils";
import {
  computeSpeakingOrder,
  readReplySpeaker,
} from "@/components/pages/sidebar/chat/runtime/group-rotation";
import { seedConversation } from "@/components/pages/sidebar/chat/runtime/conversation-seed";
import { createThreadListAdapter } from "@/components/pages/sidebar/chat/runtime/thread-list-adapter";
import { ImagePromptDialogHost } from "@/components/pages/sidebar/chat/illustrator/prompt-dialog";
import {
  useConvIdSync,
  useSettingsSync,
} from "@/components/pages/sidebar/chat/runtime/use-thread-sync";
import { useResolvedChatModel } from "@/components/pages/sidebar/chat/runtime/use-resolved-chat-model";
import { useJsPluginLoader } from "@/hooks/ai/use-js-plugin-loader";
import { usePendingDrainScheduler } from "@/hooks/ai/use-pending-drain-scheduler";
import { useRoomBroadcast } from "@/components/pages/room/use-room-broadcast";
import { acquireLock, releaseLock } from "@/lib/db/client/outbox/resource-lock";
import type { ChatUIMessage } from "@/lib/types";
import { captureFailedRequest, logChatDebug } from "@/lib/utils/chat-debug-log";
import { gatewayCodeMessage, CONSENT_REQUIRED } from "@/lib/api/own-purpose";
import { isTranslationKey, msg } from "@/lib/config/constants";
import { rec, uid } from "@/lib/utils/base";
import { queryKeys } from "@/lib/react-query/keys";
import { extractErrorDetail, handleError } from "@/lib/utils/client";
import {
  assistantRuntimeAtom,
  chatModelAtom,
  chatStore,
  consentDemandedModelsAtom,
  convIdAtom,
  freshConvId,
  lastStreamErrorAtom,
  registerLiveThread,
  rotatingGroupTurnAtom,
  speakingCharacterIdAtom,
} from "@/store/chat-store";
import { useChat } from "@ai-sdk/react";
import {
  AssistantRuntimeProvider,
  useAuiState,
  useRemoteThreadListRuntime,
} from "@assistant-ui/react";
import { useAISDKRuntime } from "@assistant-ui/react-ai-sdk";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { toast } from "sonner";

// One notice per model and parameter set per page load; the gateway repeats the header on every reply.
const announcedDroppedParams = new Set<string>();

function useHistoryAdapter(getConvId: () => string | null) {
  const queryClient = useQueryClient();
  const persistRef = useRef<PersistTurn | null>(null);
  const adapterRef = useRef(
    createChatHistoryAdapter(queryClient, getConvId, (persist) => {
      persistRef.current = persist;
    }),
  );
  return { adapter: adapterRef.current, persistRef };
}

// Registered PER CONVERSATION so a result computed for one chat cannot be
// applied to whichever thread is mounted when it lands.
function useLiveOpsBridge(
  chat: ReturnType<typeof useChat<ChatUIMessage>>,
  convId: string | null,
  sendFollowUp: () => Promise<void>,
) {
  const clearErrorRef = useRef(chat.clearError);
  clearErrorRef.current = chat.clearError;
  const setMessagesRef = useRef(chat.setMessages);
  setMessagesRef.current = chat.setMessages;
  const sendFollowUpRef = useRef(sendFollowUp);
  sendFollowUpRef.current = sendFollowUp;
  useEffect(() => {
    if (!convId) return;
    const ops = {
      setMessages: (updater: (msgs: ChatUIMessage[]) => ChatUIMessage[]) =>
        setMessagesRef.current(updater),
      clearError: () => clearErrorRef.current(),
      sendFollowUp: () => void sendFollowUpRef.current(),
    };
    return registerLiveThread(convId, ops);
  }, [convId]);
}

function ChatRuntimeHook() {
  const threadId = useAuiState((s) => s.threadListItem.id);
  const remoteId = useAuiState((s) => s.threadListItem.remoteId);
  const isMain = useAuiState((s) => s.threads.mainThreadId === threadId);
  const t = useTranslations();
  const queryClient = useQueryClient();

  useConvIdSync(remoteId, isMain);
  useResolvedChatModel(remoteId, isMain);
  useSettingsSync(remoteId, isMain);
  const remoteIdRef = useRef<string | null>(remoteId ?? null);
  remoteIdRef.current = remoteId ?? null;
  const getConvId = () => remoteIdRef.current ?? chatStore.get(convIdAtom);
  useEffect(() => {
    logChatDebug("thread.active", {
      threadId,
      remoteId,
      isMain,
      convIdAtom: chatStore.get(convIdAtom),
    });
  }, [threadId, remoteId, isMain]);
  const history = useHistoryAdapter(getConvId);
  const historyAdapter = history.adapter;
  // Persisted as the request leaves so a run that never settles (tab discarded
  // mid-stream) keeps what the user typed; the outgoing request is the first
  // point the message has its final id.
  const persistUserTurn = async (messages: ChatUIMessage[]) => {
    const persist = history.persistRef.current;
    const last = messages.at(-1);
    if (!persist || last?.role !== "user") return;
    try {
      await persist(last, messages.at(-2)?.id ?? null);
    } catch (e) {
      logChatDebug("history.user_turn_persist_error", {
        error: String(e).slice(0, 200),
      });
      toast.error(t("ERRORS.MESSAGE_NOT_SAVED"), { duration: Infinity });
    }
  };
  const transportRef = useRef<ReturnType<typeof makeRoutingTransport> | null>(
    null,
  );
  if (transportRef.current === null) {
    transportRef.current = makeRoutingTransport(getConvId, (messages) => {
      void persistUserTurn(messages);
    });
  }
  const transport = transportRef.current;

  const streamLockKeyRef = useRef<string | null>(null);
  const rotatingRef = useRef(false);
  const releaseStreamLock = () => {
    if (rotatingRef.current) return;
    const key = streamLockKeyRef.current;
    if (!key) return;
    streamLockKeyRef.current = null;
    releaseLock(key);
  };

  const chat = useChat<ChatUIMessage>({
    id: threadId,
    transport,
    onData: (part) => {
      if (part.type === "data-alert") {
        const a = rec(part.data);
        if (typeof a?.text !== "string" || !a.text) return;
        const text =
          isTranslationKey(a.text) && t.has(a.text) ? t(a.text) : a.text;
        if (a.kind === "error") toast.error(text);
        else toast.info(text);
      }
    },
    onError: (e) => {
      releaseStreamLock();
      const detail = extractErrorDetail(e);
      logChatDebug("stream.error", {
        threadId,
        remoteId,
        online: navigator.onLine,
        status: detail.status ?? null,
        code: detail.code ?? null,
        requestId: detail.requestId ?? null,
        message: detail.message,
        error: String(e).slice(0, 4000),
      });
      if (!navigator.onLine) {
        toast.info(t("CHAT.QUEUED_OFFLINE"));
        return;
      }
      captureFailedRequest({
        status: detail.status,
        code: detail.code,
        requestId: detail.requestId,
        message: detail.message,
      });
      const mapped =
        gatewayCodeMessage(detail.code) ??
        (detail.message === msg("OWN_PURPOSE.OBJECTED_ERROR")
          ? detail.message
          : null);
      if (detail.code === CONSENT_REQUIRED) {
        const model = chatStore.get(chatModelAtom);
        if (model)
          chatStore.set(consentDemandedModelsAtom, (prev) =>
            prev.includes(model) ? prev : [...prev, model],
          );
        void queryClient.invalidateQueries({
          queryKey: queryKeys.providerConsents(),
        });
      }
      chatStore.set(lastStreamErrorAtom, {
        message: mapped ? t(mapped) : detail.message,
        at: Date.now(),
        code: detail.code,
        param: detail.param,
        status: detail.status,
        requestId: detail.requestId,
      });
      // Refused before the first chunk, the turn has no reply row to carry the
      // error, so it would live only in memory and vanish on reload.
      const lastMessage = messagesRef.current.at(-1);
      const persist = history.persistRef.current;
      if (persist && lastMessage?.role === "user") {
        const reply: ChatUIMessage = {
          id: uid(),
          role: "assistant",
          parts: [],
        };
        void persist(reply, lastMessage.id).catch((err: unknown) =>
          logChatDebug("history.error_turn_persist_error", {
            error: String(err).slice(0, 200),
          }),
        );
      }
      if (mapped) toast.error(t(mapped));
      else handleError(e, t);
    },
    onFinish: ({ message }) => {
      releaseStreamLock();
      const parts = message.parts;
      const partText = (p: (typeof parts)[number]) =>
        "text" in p ? p.text : "";
      const reasoningParts = parts.filter((p) => p.type === "reasoning").length;
      const speakerTagHits = parts
        .filter((p) => p.type === "text")
        .flatMap(
          (p) => partText(p).match(/\[[^\]\n]{1,40}\]\s*:/g) ?? [],
        ).length;
      const visibleText = textOf(parts);
      const leakedThinkTags = (visibleText.match(/<\/?think(?:ing)?>/gi) ?? [])
        .length;
      logChatDebug("stream.finish", {
        threadId,
        remoteId,
        messageId: message.id,
        reasoningParts,
        multiReasoning: reasoningParts > 1,
        speakerTagHits,
        leakedThinkTags,
        reasoningMissing: reasoningParts === 0 && leakedThinkTags === 0,
        parts: parts.map((p) => ({
          type: p.type,
          chars: partText(p).length,
        })),
      });
      if (message.metadata?.droppedParams) {
        const key = `${chatStore.get(chatModelAtom) ?? ""}|${message.metadata.droppedParams}`;
        if (!announcedDroppedParams.has(key)) {
          announcedDroppedParams.add(key);
          toast.info(
            t("RP.DROPPED_PARAMS", { params: message.metadata.droppedParams }),
          );
        }
      }
      if (message.metadata?.truncatedBeforeText) {
        toast.warning(t("CHAT.TRUNCATED_BEFORE_TEXT"));
      }
      void maybeAutoContinue(chat, remoteId ?? null, message);
    },
  });

  // useChat stops a chat it owns on unmount, which ends a reply still streaming.
  const messagesRef = useRef(chat.messages);
  messagesRef.current = chat.messages;
  const statusRef = useRef(chat.status);
  statusRef.current = chat.status;
  useEffect(
    () => () =>
      logChatDebug("thread.unmount", {
        threadId,
        remoteId: remoteIdRef.current,
        status: statusRef.current,
      }),
    [threadId],
  );

  const wrappedChat: typeof chat = {
    ...chat,
    sendMessage: async (...args: Parameters<typeof chat.sendMessage>) => {
      const hasText = args[0] != null;
      if (hasText && !remoteId) {
        // Seed BEFORE useChat snapshots its state, so the greeting rows exist
        // when the request history is captured.
        try {
          await seedConversation({
            convId: freshConvId(threadId),
            queryClient,
            noModelsError: t("ERRORS.NO_TEXT_MODELS"),
          });
        } catch (e) {
          handleError(e, t);
          return;
        }
      }
      const convId = chatStore.get(convIdAtom);
      logChatDebug("send.start", {
        threadId,
        remoteId,
        resolvedConvId: getConvId(),
        convIdAtom: convId,
        hasText,
      });
      if (convId) {
        const lockKey = `conv:${convId}`;
        if (!(await acquireLock(lockKey))) {
          toast.warning(t("CHAT.GENERATION_LOCKED_OTHER_TAB"));
          return;
        }
        streamLockKeyRef.current = lockKey;
      }
      if (hasText && convId) {
        const order = await computeSpeakingOrder(convId, args[0]);
        if (order.length > 1) {
          rotatingRef.current = true;
          chatStore.set(rotatingGroupTurnAtom, true);
          try {
            for (let i = 0; i < order.length; i++) {
              chatStore.set(speakingCharacterIdAtom, order[i]);
              if (i === 0) await chat.sendMessage(...args);
              else await chat.sendMessage();
            }
          } finally {
            chatStore.set(speakingCharacterIdAtom, null);
            chatStore.set(rotatingGroupTurnAtom, false);
            rotatingRef.current = false;
            releaseStreamLock();
          }
          return;
        }
        if (order.length === 1) {
          chatStore.set(speakingCharacterIdAtom, order[0]);
          try {
            return await chat.sendMessage(...args);
          } finally {
            chatStore.set(speakingCharacterIdAtom, null);
          }
        }
      }
      chatStore.set(speakingCharacterIdAtom, null);
      return chat.sendMessage(...args);
    },
    regenerate: async (...args: Parameters<typeof chat.regenerate>) => {
      // assistant-ui cut the thread back to this reply just before, which
      // chat.messages does not show until the next render.
      let last: ChatUIMessage | undefined;
      chat.setMessages((msgs) => {
        last = msgs.at(-1);
        return msgs;
      });
      const convId = getConvId();
      const replaced = last;
      const speaker =
        convId && replaced?.role === "assistant"
          ? await readReplySpeaker(convId, replaced.id)
          : null;
      chatStore.set(speakingCharacterIdAtom, speaker);
      try {
        return await chat.regenerate(...args);
      } finally {
        chatStore.set(speakingCharacterIdAtom, null);
      }
    },
  };

  useLiveOpsBridge(chat, remoteId ?? null, () => wrappedChat.sendMessage());
  useRoomBroadcast(
    chat.messages,
    chat.status === "submitted" || chat.status === "streaming",
    // A hidden draft has no id of its own and must not borrow the open chat's.
    () => remoteId ?? (isMain ? chatStore.get(convIdAtom) : null),
  );

  return useAISDKRuntime(wrappedChat, {
    // assistant-ui otherwise folds a run of assistant messages into ONE bubble.
    joinStrategy: "none",
    adapters: {
      attachments: createLocalAttachmentAdapter(),
      history: historyAdapter,
    },
  });
}

export function ChatRuntimeProvider(props: { children: React.ReactNode }) {
  const params = useParams<{ convId?: string }>();
  const queryClient = useQueryClient();
  const t = useTranslations();
  usePendingDrainScheduler();
  useJsPluginLoader();
  const adapterRef = useRef(createThreadListAdapter(queryClient, t));

  const runtime = useRemoteThreadListRuntime({
    runtimeHook: ChatRuntimeHook,
    adapter: adapterRef.current,
    initialThreadId: params.convId ?? chatStore.get(convIdAtom) ?? undefined,
  });

  useEffect(() => {
    chatStore.set(assistantRuntimeAtom, runtime);
    return () => chatStore.set(assistantRuntimeAtom, null);
  }, [runtime]);

  return (
    <AssistantRuntimeProvider runtime={runtime}>
      {props.children}
      <ImagePromptDialogHost />
    </AssistantRuntimeProvider>
  );
}

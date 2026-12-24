"use client";

import { ConnectNudge } from "@/components/elements/feedback/connect-nudge";
import type { ChatUIMessage, CssVars } from "@/lib/types";
import { Link } from "@/i18n/navigation";
import { VendorIcon } from "@/components/elements/brand/vendor-icon";
import { SectionBoundary } from "@/components/elements/feedback/section-boundary";
import { ConversationStats } from "@/components/pages/sidebar/chat/chat-elements";
import { ChatLoadout } from "@/components/pages/sidebar/chat/chat-loadout";
import { GreetingPreview } from "@/components/pages/sidebar/chat/greeting-preview";
import { RequestLogButton } from "@/components/pages/sidebar/chat/request-log/request-log-button";
import {
  ComposerAddAttachment,
  ComposerAttachments,
  UserMessageAttachments,
} from "@/components/ui/assistant-ui/attachment";
import {
  Reasoning,
  ReasoningGroup,
} from "@/components/ui/assistant-ui/reasoning";
import { TaskCardRenderer } from "@/components/ui/assistant-ui/task-card";
import {
  objectedProvidersText,
  OwnPurposeObjectionWithdrawButton,
  parseObjectedProviders,
} from "@/components/elements/model/own-purpose-objection-withdraw";
import { TooltipIconButton } from "@/components/ui/assistant-ui/tooltip-icon-button";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Icon } from "@/components/ui/icon";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  useDeleteMessageMutation,
  useEditMessageMutation,
  useSetActiveBranchMutation,
} from "@/hooks/ai/chat-hook";
import { useCustomProvidersQuery } from "@/hooks/ai/custom-providers-hook";
import { useVoiceSettingsQuery } from "@/hooks/ai/voice-hook";
import {
  pauseVoice,
  primeVoicePlayback,
  resumeVoice,
  stopVoice,
  voicePlaybackAtom,
  voiceFallbackAtom,
} from "@/components/pages/sidebar/chat/rp/voice/speak";
import { speakMessage } from "@/components/pages/sidebar/chat/rp/voice/voice-run";
import { useForkConversationMutation } from "@/hooks/ai/rp/conversations";
import { useWebSearchStatusQuery } from "@/hooks/ai/chat-hook";
import { useAuthQuery } from "@/hooks/auth/auth-hook";
import { WebSearchChip } from "@/components/pages/sidebar/chat/runtime/tools/web-search-chip";
import { usePricingCatalogQuery } from "@/hooks/models/pricing-hook";
import { formatTokenCount } from "@/lib/utils/format/number";
import {
  useMessageMeta,
  useStreamFlag,
  useLorebookSpeaker,
  useSpeakingCharacter,
} from "@/hooks/ui/use-chat-hook";
import { useHydrated } from "@/hooks/ui/use-hydrated";
import { useIsMobile } from "@/hooks/ui/use-mobile";
import {
  isCustomModelId,
  parseCustomModelId,
} from "@/lib/ai/chat/custom-provider-id";
import { partsToItems, type MessagePart } from "@/lib/ai/chat/messages";
import { ToolFallback } from "@/components/ui/assistant-ui/tool-fallback";
import { CHAT_TOOLS } from "@/components/pages/sidebar/chat/runtime/tools/registry";
import { DocumentFileCard } from "@/components/pages/sidebar/chat/runtime/tools/documents/document-card";
import { PythonOutputCard } from "@/components/pages/sidebar/chat/runtime/tools/python/output-card";
import { LinkReadChip } from "@/components/pages/sidebar/chat/runtime/tools/link-read-chip";
import { OWN_PURPOSE_OBJECTED } from "@/lib/api/own-purpose";
import { msg, NONE_VALUE, type TranslationKey } from "@/lib/config/constants";
import { env } from "@/lib/config/env";
import { cn } from "@/lib/utils";

import { extractErrorDetail, handleError, copyText } from "@/lib/utils/client";
import { formatPrice } from "@/lib/utils/format/number";
import {
  chatLoadoutAtom,
  chatModelAtom,
  chatRunningAtom,
  chatStore,
  chatToolsAtom,
  chatWebSearchAtom,
  convIdAtom,
  historyLoadedAtom,
  messageEditingAtom,
  reloadLiveThreadFromDb,
  replaceMessageParts,
} from "@/store/chat-store";
import { acceptEmptiedLocalDb, retryLocalDbOpen } from "@/lib/db/client/client";
import { useMessageError } from "@assistant-ui/core/react";
import {
  ActionBarPrimitive,
  AuiIf,
  BranchPickerPrimitive,
  ComposerPrimitive,
  getExternalStoreMessages,
  MessagePrimitive,
  SuggestionPrimitive,
  ThreadPrimitive,
  unstable_useThreadMessageIds,
  useAui,
  useAuiState,
  type TextMessagePartProps,
  type ToolCallMessagePartComponent,
} from "@assistant-ui/react";
import { useStorageBlocked } from "@/hooks/ai/use-storage-blocked";
import {
  useChatBindingsQuery,
  useChatSettingsQuery,
  useUpdateChatSettingsMutation,
} from "@/hooks/ai/rp/conversations";
import {
  readConvPresetFor,
  updateLocalConversationSettings,
} from "@/lib/db/client/data/chat/chat";
import { usePersonasQuery } from "@/hooks/ai/rp/personas";
import { RpAvatar } from "@/components/pages/sidebar/chat/rp/shared/rp-list-parts";
import { ComposerPersonaSwitcher } from "@/components/pages/sidebar/chat/persona-switcher";
import { logChatDebug } from "@/lib/utils/chat-debug-log";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { useLocale, useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import { useParams } from "next/navigation";
import {
  createContext,
  type FC,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { dayjs } from "@/lib/utils/format/date";
import { queryKeys } from "@/lib/react-query/keys";
import { toast } from "sonner";

const MarkdownText = dynamic<TextMessagePartProps>(
  () =>
    import("@/components/ui/assistant-ui/markdown-text").then(
      (m) => m.MarkdownText,
    ),
  { ssr: false },
);

// One message whose markdown tree breaks a visitor must not unmount the
// whole thread: the boundary shows that message as plain text instead.
function GuardedMarkdownText(props: TextMessagePartProps) {
  return (
    <SectionBoundary
      source="chat.markdown"
      fallback={() => (
        <pre className="aui-md font-sans whitespace-pre-wrap">{props.text}</pre>
      )}
    >
      <MarkdownText {...props} />
    </SectionBoundary>
  );
}

const AssistantEditContext = createContext<(() => void) | null>(null);

const THREAD_VARS: CssVars = {
  "--thread-max-width": "44rem",
  "--composer-radius": "24px",
  "--composer-padding": "10px",
};

const USER_SCROLL_EVENTS = ["wheel", "touchstart", "keydown"] as const;

export const Thread: FC = () => {
  const autoScrollStream = useStreamFlag("autoScrollStream");
  const viewportRef = useRef<HTMLDivElement>(null);
  const [viewportEl, setViewportEl] = useState<HTMLDivElement | null>(null);
  // The library's one jump on open fires before a long history has rendered,
  // and historyLoaded stays true across chat switches, so each opened chat
  // follows its own bottom until the rendered history stops growing.
  const params = useParams<{ convId?: string }>();
  const historyLoaded = useAtomValue(historyLoadedAtom);
  const threadId = useAuiState((s) => s.threadListItem?.id ?? "");
  const [settledFor, setSettledFor] = useState<string | null>(null);
  useEffect(() => {
    const el = viewportRef.current;
    if (!historyLoaded || !el || !threadId) return;
    // Polled rather than observed: the nodes present at load are the skeleton,
    // and the message list that replaces them is what grows.
    let lastHeight = -1;
    let stableSince = Date.now();
    const started = Date.now();
    const stop = () => {
      clearInterval(timer);
      for (const ev of USER_SCROLL_EVENTS) el.removeEventListener(ev, stop);
      setSettledFor(threadId);
    };
    for (const ev of USER_SCROLL_EVENTS)
      el.addEventListener(ev, stop, { passive: true });
    const timer = setInterval(() => {
      const now = Date.now();
      if (el.scrollHeight !== lastHeight) {
        lastHeight = el.scrollHeight;
        stableSince = now;
        el.scrollTop = el.scrollHeight;
      }
      if (now - stableSince > 1200 || now - started > 8000) stop();
    }, 100);
    return () => {
      clearInterval(timer);
      for (const ev of USER_SCROLL_EVENTS) el.removeEventListener(ev, stop);
    };
  }, [historyLoaded, threadId]);
  const settling = !!params.convId && settledFor !== threadId;
  // The viewport library re-applies a pending scroll-to-bottom on every resize,
  // ignoring autoScroll. With the setting off, a programmatic scroll during a
  // reply is dropped unless the user just touched the viewport; a synthetic
  // pointerdown is the library's own cancel path for the pending scroll.
  const isRunning = useAuiState((s) => s.thread.isRunning);
  const runningRef = useRef(false);
  useEffect(() => {
    runningRef.current = isRunning;
    chatStore.set(chatRunningAtom, isRunning);
    if (!isRunning || autoScrollStream) return;
    viewportRef.current?.dispatchEvent(
      new PointerEvent("pointerdown", { bubbles: false }),
    );
  }, [isRunning, autoScrollStream]);
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const native = el.scrollTo.bind(el);
    let lastInput = 0;
    const markInput = (e: Event) => {
      if (e.isTrusted) lastInput = Date.now();
    };
    el.addEventListener("wheel", markInput, { passive: true });
    el.addEventListener("touchstart", markInput, { passive: true });
    el.addEventListener("pointerdown", markInput);
    el.addEventListener("keydown", markInput);
    el.scrollTo = (a?: ScrollToOptions | number, b?: number): void => {
      if (
        !autoScrollStream &&
        runningRef.current &&
        Date.now() - lastInput > 1000
      )
        return;
      if (typeof a === "number") native(a, b ?? 0);
      else native(a);
    };
    return () => {
      el.scrollTo = native;
      el.removeEventListener("wheel", markInput);
      el.removeEventListener("touchstart", markInput);
      el.removeEventListener("pointerdown", markInput);
      el.removeEventListener("keydown", markInput);
    };
  }, [autoScrollStream]);
  return (
    <ThreadPrimitive.Root
      className="aui-root aui-thread-root @container flex min-h-0 flex-1 flex-col bg-background"
      style={THREAD_VARS}
    >
      {/* autoScroll alone only gates the content-resize branch; the run-start
          jump is a separate default that still fired with the setting off, so
          the toggle looked broken. Both follow the preference now. */}
      <ThreadPrimitive.Viewport
        ref={(el: HTMLDivElement | null) => {
          viewportRef.current = el;
          setViewportEl(el);
        }}
        autoScroll={autoScrollStream || settling}
        scrollToBottomOnRunStart={autoScrollStream}
        className="aui-thread-viewport relative flex flex-1 flex-col overflow-x-hidden overflow-y-auto scroll-smooth px-4"
      >
        <AuiIf condition={(s) => s.thread.isEmpty}>
          <ThreadWelcomeGate />
        </AuiIf>

        <ThreadMessageWindow key={threadId} />

        {/* sticky bottom-0 INSIDE the scroller (not fixed to the viewport):
            when the iOS keyboard pans the visual viewport, Safari scrolls the
            focused field's nearest scroll container, and a sticky footer rides
            up with that same pass - a viewport-anchored footer stays pinned to
            the full-height layout viewport and ends up under the keyboard.
            Every glitch-free reference client keeps the composer inside the
            scroller's coordinate space; it is also what assistant-ui's docs
            recommend for ViewportFooter. */}
        <ThreadPrimitive.ViewportFooter className="aui-thread-viewport-footer sticky bottom-0 z-10 mx-auto mt-auto flex w-full max-w-(--thread-max-width) flex-col gap-4 overflow-visible rounded-t-(--composer-radius) bg-background pb-[max(--spacing(1),env(safe-area-inset-bottom))] md:pb-[max(--spacing(2.5),env(safe-area-inset-bottom))]">
          <ThreadScrollToBottom viewportEl={viewportEl} />
          <Composer />
        </ThreadPrimitive.ViewportFooter>
      </ThreadPrimitive.Viewport>
    </ThreadPrimitive.Root>
  );
};

const ThreadMessage: FC = () => {
  const role = useAuiState((s) => s.message.role);
  const isEditing = useAuiState((s) => s.message.composer.isEditing);
  if (isEditing) return <EditComposer />;
  if (role === "user") return <UserMessage />;
  return <AssistantMessage />;
};

const MESSAGE_COMPONENTS = { Message: ThreadMessage };
const WINDOW_STEP = 50;

// Every mounted message re-checks its store subscriptions on each composer
// keystroke, so a thread of 1000 spent ~200ms per key with all of them in the
// DOM. Only the newest slice is mounted; reaching its top mounts the next.
const ThreadMessageWindow: FC = () => {
  const ids = unstable_useThreadMessageIds();
  const [shown, setShown] = useState(WINDOW_STEP);
  const start = Math.max(0, ids.length - shown);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const grow = useRef<{ el: HTMLElement; top: number; height: number } | null>(
    null,
  );
  useEffect(() => {
    const el = sentinelRef.current;
    const viewport = el?.closest<HTMLElement>(".aui-thread-viewport");
    if (!el || !viewport) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        observer.disconnect();
        grow.current = {
          el: viewport,
          top: viewport.scrollTop,
          height: viewport.scrollHeight,
        };
        setShown((n) => n + WINDOW_STEP);
      },
      // Mount the next slice a screen early so the top is never reached.
      { root: viewport, rootMargin: "800px 0px 0px 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [start]);
  // Scroll anchoring holds the view over a prepend, except at scrollTop 0
  // (where every browser skips it) and on Safari (which has none). Without
  // this the top of a chat cascades through every slice in one go.
  useLayoutEffect(() => {
    const g = grow.current;
    if (!g) return;
    grow.current = null;
    if (g.el.scrollTop !== g.top) return;
    g.el.scrollTop = g.top + (g.el.scrollHeight - g.height);
  }, [shown]);
  return (
    <>
      {start > 0 && <div ref={sentinelRef} className="h-px shrink-0" />}
      {/* By id, not index: a message mounted for an index the thread no longer
          holds (a thread switch mid-render) threw "Entry not available in the
          store" and took the whole page down; an id that is gone renders null. */}
      {ids.slice(start).map((id) => (
        <ThreadPrimitive.Unstable_MessageById
          key={id}
          messageId={id}
          components={MESSAGE_COMPONENTS}
        />
      ))}
    </>
  );
};

// Distance under which the button hides. One line of text, so a reply that is
// mid-token does not make it flicker in and out while the user is already
// reading the bottom.
const AT_BOTTOM_PX = 48;
// A stream keeps growing scrollHeight, so a single scroll lands short. Re-aim
// until the height stops moving, and give up rather than fight a long run.
const JUMP_TIMEOUT_MS = 3000;

const ThreadScrollToBottom: FC<{ viewportEl: HTMLDivElement | null }> = (
  props,
) => {
  const t = useTranslations();
  // It floats directly above the composer, which is where the edit box opens,
  // so while editing it covers the line being typed.
  const isEditingMessage = useAtomValue(messageEditingAtom);
  const viewport = props.viewportEl;
  const [far, setFar] = useState(false);

  useEffect(() => {
    if (!viewport) return;
    const read = () =>
      setFar(
        viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight >
          AT_BOTTOM_PX,
      );
    read();
    viewport.addEventListener("scroll", read, { passive: true });
    // The distance also changes when content grows under a still viewport.
    // Messages are the viewport's direct children and come and go, so new
    // children are observed as they mount.
    const observer = new ResizeObserver(read);
    observer.observe(viewport);
    const watchChildren = () => {
      for (const child of viewport.children) observer.observe(child);
    };
    watchChildren();
    const mutations = new MutationObserver(watchChildren);
    mutations.observe(viewport, { childList: true });
    return () => {
      viewport.removeEventListener("scroll", read);
      observer.disconnect();
      mutations.disconnect();
    };
  }, [viewport]);

  // The library's own ScrollToBottom animates through the viewport's
  // scroll-smooth and goes through our streaming scroll block, so on a phone it
  // crept down a little per tap. This writes scrollTop directly, which neither
  // the block nor CSS smooth scrolling can intercept.
  const jump = () => {
    const el = document.querySelector<HTMLDivElement>(".aui-thread-viewport");
    if (!el) return;
    const started = Date.now();
    // The viewport sets scroll-behavior: smooth, which animates scrollTop
    // WRITES as well, so re-aiming each frame restarts the animation and the
    // view only creeps down. Land instantly instead, then restore the class.
    const previousBehavior = el.style.scrollBehavior;
    el.style.scrollBehavior = "auto";
    // Any touch or wheel means the user took over; chasing the bottom past
    // that would fight them for as long as the loop runs.
    let cancelled = false;
    const cancel = () => {
      cancelled = true;
    };
    el.addEventListener("wheel", cancel, { passive: true, once: true });
    el.addEventListener("touchstart", cancel, { passive: true, once: true });
    const step = () => {
      const target = el.scrollHeight - el.clientHeight;
      if (Math.abs(el.scrollTop - target) > 1) el.scrollTop = target;
      if (!cancelled && Date.now() - started < JUMP_TIMEOUT_MS) {
        requestAnimationFrame(step);
        return;
      }
      el.style.scrollBehavior = previousBehavior;
      el.removeEventListener("wheel", cancel);
      el.removeEventListener("touchstart", cancel);
    };
    step();
  };

  if (isEditingMessage || !far) return null;
  return (
    <TooltipIconButton
      tooltip={t("CHAT.ACTION.SCROLL_TO_BOTTOM")}
      variant="outline"
      onClick={jump}
      className="aui-thread-scroll-to-bottom absolute -top-12 z-10 self-center rounded-full p-4 dark:border-border dark:bg-background dark:hover:bg-accent"
    >
      <Icon name="arrow-down" />
    </TooltipIconButton>
  );
};

const ThreadWelcomeGate: FC = () => {
  const params = useParams<{ convId?: string }>();
  const hydrated = useHydrated();
  const isLoading = useAuiState((s) => s.thread.isLoading);
  const historyLoaded = useAtomValue(historyLoadedAtom);
  const expectHistory = !!params.convId && !historyLoaded;
  // The server evaluates thread.isEmpty false, so the AuiIf slot SSRs empty; rendering the welcome
  // during the hydration pass mismatches that HTML (React #418). Match the server first, then show.
  if (!hydrated) return null;
  if (isLoading || expectHistory) return <ThreadHistorySkeleton />;
  return <ThreadWelcome />;
};

const ThreadHistorySkeleton: FC = () => {
  return (
    <div className="mx-auto my-8 flex w-full max-w-(--thread-max-width) grow flex-col gap-6">
      <Skeleton className="h-16 w-2/5 self-end rounded-2xl" />
      <Skeleton className="h-28 w-4/5 rounded-2xl" />
      <Skeleton className="h-16 w-1/3 self-end rounded-2xl" />
      <Skeleton className="h-36 w-4/5 rounded-2xl" />
    </div>
  );
};

const ThreadWelcome: FC = () => {
  const t = useTranslations();
  return (
    <div className="aui-thread-welcome-root mx-auto my-auto flex w-full max-w-(--thread-max-width) grow flex-col pt-6">
      <div className="aui-thread-welcome-center flex w-full grow flex-col items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted">
            <Icon
              name="message-circle"
              className="h-8 w-8 text-muted-foreground"
            />
          </div>
          <div className="text-center">
            <h1 className="text-lg font-semibold text-foreground">
              {t("CHAT.EMPTY_TITLE")}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {t("CHAT.EMPTY_DESCRIPTION")}
            </p>
          </div>
          {/* Users arriving from JanitorAI/SillyTavern assume a web app stores
              chats server-side, then ask whether we read them. Say it up front,
              next to where the backup that this implies is explained. */}
          <Link
            href={{
              pathname: "/docs/chat/[slug]",
              params: { slug: "backups" },
            }}
            className="flex max-w-md items-start gap-2 rounded-lg border border-border/60 bg-muted/40 px-3 py-2 text-xs text-muted-foreground transition-colors hover:border-border hover:text-foreground"
          >
            <Icon name="shield-check" className="mt-0.5 size-3.5 shrink-0" />
            <span>{t("CHAT.LOCAL_ONLY_NOTICE")}</span>
          </Link>
          <StorageBlockedNotice />
          <ConnectNudge className="w-full max-w-xl" />
          <ChatLoadout />
          <GreetingPreview />
          {env.discordUrl && (
            <a
              href={env.discordUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              <Icon name="brand-discord" className="h-3.5 w-3.5" />
              {t("CHAT.DISCORD_CTA")}
            </a>
          )}
        </div>
      </div>
      <ThreadSuggestions />
    </div>
  );
};

const ThreadSuggestions: FC = () => {
  return (
    <div className="aui-thread-welcome-suggestions grid w-full gap-2 pb-4 @md:grid-cols-2">
      <ThreadPrimitive.Suggestions>
        {() => <ThreadSuggestionItem />}
      </ThreadPrimitive.Suggestions>
    </div>
  );
};

const ThreadSuggestionItem: FC = () => {
  return (
    <div className="aui-thread-welcome-suggestion-display animate-in duration-200 fill-mode-both fade-in slide-in-from-bottom-2 nth-[n+3]:hidden @md:nth-[n+3]:block">
      <SuggestionPrimitive.Trigger send asChild>
        <Button
          variant="ghost"
          className="aui-thread-welcome-suggestion h-auto w-full flex-wrap items-start justify-start gap-1 rounded-3xl border bg-background px-4 py-3 text-left text-sm transition-colors hover:bg-muted @md:flex-col"
        >
          <SuggestionPrimitive.Title className="aui-thread-welcome-suggestion-text-1 font-medium" />
          <SuggestionPrimitive.Description className="aui-thread-welcome-suggestion-text-2 text-muted-foreground empty:hidden" />
        </Button>
      </SuggestionPrimitive.Trigger>
    </div>
  );
};

// The draft lives on the conversation row, so a reload, a crash or a closed
// tab hands it back. The stored copy is restored only into an empty composer
// and only once per conversation, so clearing the input by hand stays cleared.
function useComposerDraft(convId: string | null) {
  const aui = useAui();
  const text = useAuiState((s) => s.composer.text);
  const settingsQuery = useChatSettingsQuery(convId ?? undefined);
  const loaded = settingsQuery.data !== undefined;
  const stored = settingsQuery.data?.draft ?? null;
  const restoredFor = useRef<string | null>(null);
  const lastSaved = useRef<string | null>(null);
  useEffect(() => {
    if (!convId || !loaded || restoredFor.current === convId) return;
    restoredFor.current = convId;
    lastSaved.current = stored;
    if (stored && text === "") aui.composer().setText(stored);
  }, [aui, convId, loaded, stored, text]);
  useEffect(() => {
    if (!convId || restoredFor.current !== convId) return;
    const next = text || null;
    if (next === lastSaved.current) return;
    const timer = setTimeout(() => {
      lastSaved.current = next;
      // An unsaved keystroke is not worth an error report: the local DB rejects
      // this write while a pool handover is in flight, and as a bare void it
      // became an unhandled rejection. Clearing lastSaved lets the next
      // keystroke retry the save instead of assuming it landed.
      updateLocalConversationSettings({ convId, draft: next }).catch(() => {
        if (lastSaved.current === next) lastSaved.current = null;
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [convId, text]);
}

const Composer: FC = () => {
  const t = useTranslations();
  const isMobile = useIsMobile();
  const convId = useAuiState((s) => s.threadListItem?.remoteId);
  useComposerDraft(convId ?? null);
  return (
    <ComposerPrimitive.Root className="aui-composer-root relative flex w-full flex-col">
      <ConversationStats convId={convId ?? undefined} />
      <ComposerPrimitive.AttachmentDropzone asChild>
        <div
          data-slot="composer-shell"
          className="flex w-full flex-col gap-2 rounded-(--composer-radius) border bg-composer p-(--composer-padding) transition-shadow focus-within:border-ring/75 focus-within:ring-2 focus-within:ring-ring/20 data-[dragging=true]:border-dashed data-[dragging=true]:border-ring data-[dragging=true]:bg-accent/50"
        >
          <ComposerAttachments />
          <ComposerPrimitive.Input
            placeholder={t("CHAT.INPUT_PLACEHOLDER")}
            // maxRows bounds react-textarea-autosize's INLINE height. A CSS-only
            // max-height (max-h-32) left the lib believing the textarea was as
            // tall as the full content, which desynced iOS Safari caret
            // hit-testing (tap mid-text, caret shown there but typing inserted
            // at the end). overflow-y-auto scrolls within the bound.
            className="aui-composer-input min-h-10 w-full resize-none overflow-y-auto bg-transparent px-1.75 py-1 text-base outline-none placeholder:text-muted-foreground/80 sm:text-sm"
            rows={1}
            maxRows={6}
            autoFocus
            aria-label={t("CHAT.MESSAGE_INPUT")}
            submitMode={isMobile ? "none" : "enter"}
          />
          <ComposerAction />
        </div>
      </ComposerPrimitive.AttachmentDropzone>
    </ComposerPrimitive.Root>
  );
};

const ComposerWebSearchToggle: FC = () => {
  const t = useTranslations();
  const hydrated = useHydrated();
  const authQuery = useAuthQuery();
  const [webSearch, setWebSearch] = useAtom(chatWebSearchAtom);
  const model = useAtomValue(chatModelAtom);
  const updateSettings = useUpdateChatSettingsMutation();
  const convId = useAuiState((s) => s.threadListItem?.remoteId);
  const bindingsQuery = useChatBindingsQuery(convId ?? undefined);
  const loadout = useAtomValue(chatLoadoutAtom);
  const hasCharacter = convId
    ? !!bindingsQuery.data?.characters.length
    : loadout.characterIds.length > 0;
  const statusQuery = useWebSearchStatusQuery(hydrated && !!authQuery.data);
  const spent = statusQuery.data?.quotaSpent === true;
  const active = webSearch && !spent;
  // Auth-gated: the streamed auth data can be present on the server but not yet in the client query
  // cache during the hydration render (or vice versa), mismatching this subtree. Render nothing until
  // hydration so server + first client paint agree; the toggle pops in right after for logged-in users.
  if (!hydrated || !authQuery.data || hasCharacter) return null;
  if (model && isCustomModelId(model)) return null;
  return (
    <TooltipIconButton
      tooltip={
        spent
          ? t("CHAT.WEB_SEARCH.SPENT")
          : active
            ? t("CHAT.WEB_SEARCH.ON")
            : t("CHAT.WEB_SEARCH.OFF")
      }
      aria-disabled={spent}
      variant={active ? "default" : "ghost"}
      className={cn(
        "aui-composer-web-search size-8 rounded-full transition-colors",
        spent && "cursor-not-allowed opacity-50",
      )}
      onClick={() => {
        if (spent) return;
        setWebSearch(!webSearch);
        if (convId)
          updateSettings.mutate({
            convId,
            body: { webSearchEnabled: !webSearch },
          });
      }}
    >
      {active ? (
        <Icon name="globe" className="size-4" />
      ) : (
        <Icon name="globe-lock" className="size-4" />
      )}
    </TooltipIconButton>
  );
};

const ComposerToolsMenu: FC = () => {
  const t = useTranslations();
  const hydrated = useHydrated();
  const authQuery = useAuthQuery();
  const [enabled, setEnabled] = useAtom(chatToolsAtom);
  if (!hydrated || !authQuery.data) return null;
  const active = CHAT_TOOLS.filter((c) => enabled.includes(c.name)).length;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant={active > 0 ? "default" : "ghost"}
            size="icon"
            aria-label={t("CHAT.TOOLS.MENU")}
            className="aui-composer-tools size-8 rounded-full transition-colors"
          />
        }
      >
        <Icon name="wrench" className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-72">
        {CHAT_TOOLS.map((tool) => (
          <DropdownMenuCheckboxItem
            key={tool.name}
            checked={enabled.includes(tool.name)}
            closeOnClick={false}
            onCheckedChange={(on) =>
              setEnabled(
                on
                  ? [...enabled, tool.name]
                  : enabled.filter((n) => n !== tool.name),
              )
            }
          >
            <span className="flex flex-col">
              <span>{t(tool.titleKey)}</span>
              <span className="text-xs text-muted-foreground">
                {t(tool.hintKey)}
              </span>
            </span>
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

const ComposerContinueButton: FC = () => {
  const t = useTranslations();
  const threadRuntime = useAui().thread;
  const hasMessages = useAuiState((s) => s.thread.messages.length > 0);
  const isRunning = useAuiState((s) => s.thread.isRunning);
  if (!hasMessages || isRunning) return null;
  return (
    <TooltipIconButton
      tooltip={t("CHAT.ACTION.CONTINUE_SCENE")}
      variant="ghost"
      className="aui-composer-continue size-8 rounded-full"
      onClick={async () => {
        const custom = await readConvPresetFor(chatStore.get(convIdAtom))
          .then((p) => p?.continuePrompt?.trim())
          .catch(() => null);
        threadRuntime.append(custom || CONTINUE_PROMPT);
      }}
    >
      <Icon name="chevrons-right" className="size-4" />
    </TooltipIconButton>
  );
};

// A browser that refuses storage cannot keep a single message, and every action
// fails with a generic error that reads like our bug. Name the real cause.
export const StorageBlockedNotice: FC = () => {
  const t = useTranslations();
  const qc = useQueryClient();
  const kind = useStorageBlocked();
  const autoBackup = useQuery({
    queryKey: queryKeys.autoBackup(),
    queryFn: async () =>
      (await import("@/lib/db/client/data/auto-backup")).readAutoBackupMeta(),
    enabled: kind === "emptied",
    refetchOnMount: "always",
  }).data;
  if (!kind) return null;
  const restore = async () => {
    acceptEmptiedLocalDb();
    try {
      const { restoreAutoBackup } =
        await import("@/lib/db/client/data/auto-backup");
      await restoreAutoBackup();
      toast.success(t("CHAT.AUTO_BACKUP_RESTORED"));
    } catch (e) {
      toast.error(String(e));
    }
    void qc.invalidateQueries();
  };
  const retry = () => {
    retryLocalDbOpen();
    void qc.invalidateQueries();
  };
  const acceptEmpty = () => {
    acceptEmptiedLocalDb();
    void qc.invalidateQueries();
  };
  return (
    <div className="flex max-w-md flex-col gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-foreground">
      <div className="flex items-start gap-2">
        <Icon
          name="triangle-alert"
          className="mt-0.5 size-3.5 shrink-0 text-destructive"
        />
        <span>
          {t(
            kind === "held"
              ? "CHAT.DB_HELD"
              : kind === "emptied"
                ? "CHAT.DB_EMPTIED"
                : "CHAT.STORAGE_BLOCKED",
          )}
        </span>
      </div>
      {kind !== "blocked" && (
        <div className="flex flex-wrap justify-end gap-2">
          {kind === "emptied" && autoBackup && (
            <Button size="sm" onClick={() => void restore()}>
              {t("CHAT.DB_EMPTIED_RESTORE", {
                date: dayjs(autoBackup.ts).format("MMM D, HH:mm"),
              })}
            </Button>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              void import("@/lib/db/client/data/diagnostics/db-export").then(
                (m) => m.downloadRawLocalDb(),
              )
            }
          >
            {t("CHAT.DB_HELD_DOWNLOAD")}
          </Button>
          <Button variant="outline" size="sm" onClick={retry}>
            {t("MAIN.ACTIONS.TRY_AGAIN")}
          </Button>
          {/* Opening writes over the slot, so the download comes first. */}
          {kind === "emptied" && (
            <Button variant="outline" size="sm" onClick={acceptEmpty}>
              {t("CHAT.DB_EMPTIED_CONTINUE")}
            </Button>
          )}
        </div>
      )}
    </div>
  );
};

const CONTINUE_PROMPT = "(OOC: Continue.)";

// Writes into the composer, never history. A non-empty composer is rewritten,
// not replaced, so a misfire cannot lose a half-written draft.
const ComposerImpersonateButton: FC = () => {
  const t = useTranslations();
  const aui = useAui();
  const convId = useAuiState((s) => s.threadListItem?.remoteId);
  const draft = useAuiState((s) => s.composer.text);
  const isRunning = useAuiState((s) => s.thread.isRunning);
  const [busy, setBusy] = useState(false);
  // Shown without a conversation too: a blank new chat is exactly when a blank
  // page is hardest to start.
  if (isRunning) return null;
  const enhancing = draft.trim().length > 0;
  return (
    <TooltipIconButton
      tooltip={t(
        enhancing
          ? "CHAT.ACTION.IMPERSONATE_ENHANCE"
          : "CHAT.ACTION.IMPERSONATE",
      )}
      variant="ghost"
      className={`aui-composer-impersonate h-8 rounded-full ${busy ? "w-auto px-2.5" : "w-8"}`}
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          const { runImpersonate } =
            await import("@/components/pages/sidebar/chat/runtime/impersonate-run");
          aui.composer().setText(await runImpersonate(convId ?? null, draft));
        } catch (e) {
          const { SpokeAsCharacterError } =
            await import("@/components/pages/sidebar/chat/runtime/impersonate-run");
          const detail = extractErrorDetail(e);
          logChatDebug("impersonate.failed", {
            convId: convId ?? null,
            draftChars: draft.length,
            status: detail.status ?? null,
            error: detail.message.slice(0, 300),
          });
          toast.error(
            e instanceof SpokeAsCharacterError
              ? t("CHAT.ACTION.IMPERSONATE_AS_CHAR")
              : detail.message || t("ERRORS.REQUEST_FAILED"),
          );
        } finally {
          setBusy(false);
        }
      }}
    >
      <Icon
        name={busy ? "loader-circle" : "sparkles"}
        className={`size-4 ${busy ? "animate-spin" : ""}`}
      />
      {busy && (
        <span className="ml-1.5 text-xs text-muted-foreground">
          {t("CHAT.ACTION.IMPERSONATE_WORKING")}
        </span>
      )}
    </TooltipIconButton>
  );
};

const ComposerAction: FC = () => {
  const t = useTranslations();
  const threadRuntime = useAui().thread;
  const composerEmpty = useAuiState((s) => s.composer.text.trim().length === 0);
  const lastIsUser = useAuiState(
    (s) => s.thread.messages.at(-1)?.role === "user",
  );
  const emptySend = composerEmpty && lastIsUser;
  const runFromTip = () => {
    const tip = threadRuntime.getState().messages.at(-1);
    if (tip) threadRuntime.startRun({ parentId: tip.id });
  };
  const sendButton = (
    <TooltipIconButton
      tooltip={t("CHAT.ACTION.SEND")}
      side="bottom"
      variant="default"
      className="aui-composer-send size-8 rounded-full"
      aria-label={t("CHAT.ACTION.SEND")}
      onClick={emptySend ? runFromTip : undefined}
    >
      <Icon name="arrow-up" className="aui-composer-send-icon size-4" />
    </TooltipIconButton>
  );
  return (
    <div className="aui-composer-action-wrapper relative flex items-center justify-between">
      <div className="flex items-center text-primary">
        <ComposerPersonaSwitcher />
        <ComposerAddAttachment />
        <ComposerWebSearchToggle />
        <ComposerToolsMenu />
        <ComposerContinueButton />
        <ComposerImpersonateButton />
      </div>
      <AuiIf condition={(s) => !s.thread.isRunning}>
        {emptySend ? (
          sendButton
        ) : (
          <ComposerPrimitive.Send asChild>{sendButton}</ComposerPrimitive.Send>
        )}
      </AuiIf>
      <AuiIf condition={(s) => s.thread.isRunning}>
        <ComposerPrimitive.Cancel asChild>
          <Button
            type="button"
            variant="default"
            size="icon"
            className="aui-composer-cancel size-8 rounded-full"
            aria-label={t("CHAT.ACTION.STOP")}
          >
            <Icon
              name="square"
              className="aui-composer-cancel-icon size-3 fill-current"
            />
          </Button>
        </ComposerPrimitive.Cancel>
      </AuiIf>
    </div>
  );
};

type StreamErrorDetail = {
  message: string;
  status?: number | null;
  code?: string | null;
  param?: string | null;
  requestId?: string | null;
};

// The live error arrives as streamErrorText's JSON envelope; parsed back so the
// live card matches the persisted one. Plain strings fall back to the message.
function parseStreamErrorEnvelope(raw: string): StreamErrorDetail {
  if (raw.startsWith("{")) {
    try {
      const parsed: Record<string, unknown> = JSON.parse(raw);
      const m = parsed.message;
      if (typeof m === "string") {
        return {
          message: m,
          status: typeof parsed.status === "number" ? parsed.status : null,
          code: typeof parsed.code === "string" ? parsed.code : null,
          param: typeof parsed.param === "string" ? parsed.param : null,
          requestId:
            typeof parsed.requestId === "string" ? parsed.requestId : null,
        };
      }
    } catch {}
  }
  return { message: raw };
}

// The guest check in the BFF throws the bare key, without the gateway code.
function isObjection(code: string | null | undefined, message: string) {
  return (
    code === OWN_PURPOSE_OBJECTED ||
    message === msg("OWN_PURPOSE.OBJECTED_ERROR")
  );
}

const ErrorCard: FC<{
  message: string;
  model?: string;
  code?: string | null;
  param?: string | null;
  status?: number | null;
  requestId?: string | null;
  objection?: boolean;
}> = (props) => {
  const t = useTranslations();
  const locale = useLocale();
  const blocking = props.objection ? parseObjectedProviders(props.param) : [];
  const message = !props.objection
    ? props.message
    : blocking.length > 0
      ? t("OWN_PURPOSE.OBJECTED_ERROR_PROVIDERS", {
          providers: objectedProvidersText(blocking, locale),
        })
      : t("OWN_PURPOSE.OBJECTED_ERROR");
  const displayModel =
    props.model && isCustomModelId(props.model)
      ? (parseCustomModelId(props.model)?.modelKey ?? props.model)
      : props.model;
  const meta = [
    props.status ? `HTTP ${props.status}` : null,
    props.code ?? null,
    props.requestId ? `#${props.requestId}` : null,
  ].filter(Boolean);
  const errorText = [
    props.model ? `model: ${props.model}` : null,
    props.status ? `status: ${props.status}` : null,
    props.code ? `code: ${props.code}` : null,
    props.requestId ? `request id: ${props.requestId}` : null,
    `message: ${message}`,
  ]
    .filter(Boolean)
    .join("\n");
  return (
    <div
      role="alert"
      className="aui-message-error-root mt-2 max-w-full min-w-0 rounded-md border border-destructive bg-destructive/10 p-3 text-sm [overflow-wrap:anywhere] text-destructive dark:bg-destructive/5 dark:text-red-200"
    >
      <div className="flex items-start justify-between gap-2">
        <span className="aui-message-error-message min-w-0">
          {displayModel ? `${displayModel}: ${message}` : message}
        </span>
        <TooltipIconButton
          tooltip={t("CHAT.ACTION.COPY")}
          className="-mt-1 -mr-1 h-6 w-6 shrink-0"
          onClick={() => {
            void copyText(t, errorText, t("CHAT.SUCCESS.ERROR_COPIED"));
          }}
        >
          <Icon name="copy" className="h-3.5 w-3.5" />
        </TooltipIconButton>
      </div>
      {props.objection && (
        <OwnPurposeObjectionWithdrawButton className="mt-2" />
      )}
      {meta.length > 0 && (
        <div className="mt-1.5 flex min-w-0 flex-wrap gap-x-2 gap-y-0.5 font-mono text-[11px] opacity-70">
          {meta.map((m) => (
            <span key={m} className="min-w-0">
              {m}
            </span>
          ))}
        </div>
      )}
    </div>
  );
};

const ChatToolCard: ToolCallMessagePartComponent = (props) => {
  const t = useTranslations();
  const tool = CHAT_TOOLS.find((c) => c.name === props.toolName);
  return (
    <>
      <ToolFallback
        {...props}
        toolName={tool ? t(tool.titleKey) : props.toolName}
      />
      {props.toolName === "create_document" && (
        <DocumentFileCard result={props.result} />
      )}
      {props.toolName === "run_python" && (
        <PythonOutputCard result={props.result} />
      )}
    </>
  );
};

const PersistedErrorPart: FC<{
  data?: {
    message?: string;
    model?: string;
    code?: string;
    param?: string;
    status?: number;
    requestId?: string;
  };
}> = (props) => {
  const data = props.data ?? {};
  if (!data.message) return null;
  return (
    <ErrorCard
      message={data.message}
      model={data.model}
      code={data.code}
      param={data.param}
      status={data.status}
      requestId={data.requestId}
      objection={isObjection(data.code, data.message)}
    />
  );
};

const MessageErrorBody: FC = () => {
  const error = useMessageError();
  const t = useTranslations();
  if (error === undefined) return null;
  const detail =
    typeof error === "string"
      ? parseStreamErrorEnvelope(error)
      : extractErrorDetail(error);
  const key = detail.message as TranslationKey;
  const message = t.has(key) ? t(key) : detail.message;
  return (
    <ErrorCard
      message={message}
      code={detail.code}
      param={detail.param}
      status={detail.status}
      requestId={detail.requestId}
      objection={isObjection(detail.code, detail.message)}
    />
  );
};

const MessageError: FC = () => {
  return (
    <MessagePrimitive.Error>
      <MessageErrorBody />
    </MessagePrimitive.Error>
  );
};

// The timer writes to the DOM directly: a state update every 50ms re-rendered the
// thread 20 times a second and tripped React's update depth limit on Android.
const StreamingIndicator: FC = () => {
  const isStreaming = useAuiState(
    (s) => s.message.status?.type === "running" && s.message.parts.length === 0,
  );
  const timerRef = useRef<HTMLSpanElement>(null);
  const activeModel = useAtomValue(chatModelAtom);
  const pricing = usePricingCatalogQuery();
  const modelType = pricing.data?.models.find(
    (m) => m.model_name === activeModel,
  )?.type;
  const gradientWindow =
    modelType === "image" ? 120 : modelType === "video" ? 300 : 60;

  useEffect(() => {
    if (!isStreaming) return;
    const start = Date.now();
    const tick = () => {
      const el = timerRef.current;
      if (!el) return;
      const elapsed = Date.now() - start;
      const seconds = elapsed / 1000;
      const t = Math.min(seconds / gradientWindow, 1);
      el.textContent =
        elapsed < 1000 ? `${elapsed}ms` : `${seconds.toFixed(1)}s`;
      el.style.color = `rgb(${Math.round(140 + t * 115)}, ${Math.round(140 - t * 100)}, ${Math.round(140 - t * 110)})`;
    };
    tick();
    const id = setInterval(tick, 50);
    return () => clearInterval(id);
  }, [isStreaming, gradientWindow]);

  if (!isStreaming) return null;

  return (
    <div className="flex items-center gap-2.5 px-1 py-2">
      <div className="flex items-center gap-1.5">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-muted-foreground/60 [animation-delay:0ms]" />
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-muted-foreground/60 [animation-delay:150ms]" />
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-muted-foreground/60 [animation-delay:300ms]" />
      </div>
      <span
        ref={timerRef}
        className="font-mono text-[10px] tabular-nums transition-colors"
      />
    </div>
  );
};

const HideReasoning: FC = () => null;

const AssistantMessage: FC = () => {
  const [editing, setEditing] = useState(false);
  const showReasoning = useStreamFlag("showReasoning");
  // Read here, handed to the boundary as a thunk it calls ONLY on a crash.
  const messageContent = useAuiState((s) => s.message.content);
  return (
    <AssistantEditContext.Provider value={() => setEditing(true)}>
      <MessagePrimitive.Root
        className="aui-assistant-message-root relative mx-auto w-full max-w-(--thread-max-width) animate-in py-3 duration-150 fade-in slide-in-from-bottom-1"
        data-role="assistant"
      >
        {editing ? (
          <AssistantEditInPlace onClose={() => setEditing(false)} />
        ) : (
          <>
            <AssistantMessageHeader />
            {/* Same bubble as the user turn, so a reply reads as its own block
                rather than as loose text under the previous one. Header and
                footer stay outside it, matching the user side. */}
            <div className="aui-assistant-message-content mx-2 rounded-2xl bg-bubble-assistant px-4 py-2.5 leading-relaxed wrap-break-word text-foreground empty:hidden">
              <StreamingIndicator />
              {/* Per MESSAGE, not per thread: a reply whose markdown throws
                  used to unmount the whole thread through the outer boundary,
                  so the conversation stayed blank on every later visit and the
                  user lost every other message with it. */}
              <SectionBoundary
                source="chat.message_parts"
                detail={() =>
                  messageContent
                    .map((p) =>
                      p.type === "text" || p.type === "reasoning"
                        ? `[${p.type}]\n${p.text}`
                        : `[${p.type}]`,
                    )
                    .join("\n\n")
                }
              >
                <MessagePrimitive.Parts
                  components={{
                    Text: GuardedMarkdownText,
                    Reasoning: showReasoning ? Reasoning : HideReasoning,
                    ReasoningGroup: showReasoning
                      ? ReasoningGroup
                      : HideReasoning,
                    data: {
                      by_name: {
                        task: () => null,
                        error: PersistedErrorPart,
                        search: WebSearchChip,
                      },
                    },
                    tools: { Fallback: ChatToolCard },
                  }}
                />
              </SectionBoundary>
              <TaskCardRenderer />
              <MessageError />
            </div>

            <div className="aui-assistant-message-footer mt-1 ml-4 flex min-h-6 flex-wrap items-center gap-y-1">
              <BranchPicker />
              <AssistantActionBar />
              <AssistantMessageMeta />
            </div>
          </>
        )}
      </MessagePrimitive.Root>
    </AssistantEditContext.Provider>
  );
};

const AssistantEditInPlace: FC<{ onClose: () => void }> = (props) => {
  const t = useTranslations();
  const setEditing = useSetAtom(messageEditingAtom);
  useEffect(() => {
    setEditing(true);
    return () => setEditing(false);
  }, [setEditing]);
  const messageId = useAuiState((s) => s.message.id);
  const initialText = useAuiState((s) => {
    const parts = s.message.content;
    return parts
      .flatMap((p) => (p.type === "text" ? [p.text] : []))
      .join("\n\n");
  });
  const threadMessage = useAuiState((s) => s.message);
  const [text, setText] = useState(initialText);
  const editMut = useEditMessageMutation();

  const handleSave = async () => {
    const convId = chatStore.get(convIdAtom);
    if (!convId) return;

    // Prefer the RAW useChat parts (getExternalStoreMessages is the accessor the
    // AI-SDK runtime itself uses): writing aui-CONVERTED shapes back into ai-sdk
    // state corrupts non-text parts (file/task/error) on the next render.
    const liveParts =
      getExternalStoreMessages<ChatUIMessage>(threadMessage)[0]?.parts ?? [];
    const newParts: MessagePart[] = [];
    let textInjected = false;
    for (const p of liveParts) {
      if (p.type === "text") {
        if (!textInjected) {
          newParts.push({ type: "text", text });
          textInjected = true;
        }
      } else if (p.type !== "data-error") {
        // Rewriting the text is how a user repairs a failed generation; keeping
        // the error marker would leave the turn excluded from every later request.
        newParts.push(p);
      }
    }
    if (!textInjected) newParts.push({ type: "text", text });

    const items = partsToItems(newParts);

    // The mutation's onError already toasts; catch here so a rejected
    // mutateAsync (e.g. the message vanished from the local DB, a swipe/branch
    // race) does not escape this handler as an unhandled rejection.
    try {
      await editMut.mutateAsync({
        convId,
        msgId: messageId,
        body: { items },
      });
    } catch {
      return;
    }

    // The rebuild is best-effort: the write already landed, and a reader that
    // throws (SQLocal contention on iOS) must not strand the editor open.
    replaceMessageParts(messageId, () => newParts);
    try {
      await reloadLiveThreadFromDb(convId);
    } catch {
      // The patch above already reflects the edit on screen.
    }

    props.onClose();
  };

  return (
    <div className="aui-assistant-edit-in-place flex flex-col gap-2 px-2">
      <Textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={Math.min(20, Math.max(4, text.split("\n").length + 1))}
        autoFocus
        className="max-h-[40dvh] overflow-y-auto font-sans text-sm"
      />
      <div className="flex justify-end gap-2">
        <Button
          variant="ghost"
          size="sm"
          onClick={props.onClose}
          disabled={editMut.isPending}
        >
          {t("CHAT.ACTION.CANCEL")}
        </Button>
        <Button size="sm" onClick={handleSave} disabled={editMut.isPending}>
          {t("COMMON.SAVE")}
        </Button>
      </div>
    </div>
  );
};

const AssistantMessageMeta: FC = () => {
  const t = useTranslations();
  const locale = useLocale();
  const meta = useMessageMeta();
  const pricingQuery = usePricingCatalogQuery();

  if (!meta) return null;
  const contextWindow = pricingQuery.data?.models.find(
    (m) => m.model_name === meta.model,
  )?.metadata?.contextWindow;

  const hasTokens = meta.inputTokens != null || meta.outputTokens != null;
  const hasCost = meta.cost != null && meta.cost > 0;
  if (!hasTokens && !hasCost) return null;

  return (
    <div className="ml-auto flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground tabular-nums">
      {hasTokens && (
        <>
          <span>
            {contextWindow && meta.inputTokens
              ? `${formatTokenCount(meta.inputTokens, locale)} / ${formatTokenCount(contextWindow, locale)}`
              : (meta.inputTokens ?? 0)}{" "}
            {t("CHAT.TOKENS_IN")}
          </span>
          <span>
            {meta.outputTokens ?? 0} {t("CHAT.TOKENS_OUT")}
          </span>
        </>
      )}
      {hasCost && (
        <>
          {hasTokens && <span className="opacity-40">|</span>}
          <span>{formatPrice(meta.cost!)}</span>
        </>
      )}
    </div>
  );
};

const ModelLabel: FC = () => {
  const meta = useMessageMeta();
  const pricingQuery = usePricingCatalogQuery();
  const customProvidersQuery = useCustomProvidersQuery();

  if (!meta?.model) return null;

  if (isCustomModelId(meta.model)) {
    const parsed = parseCustomModelId(meta.model);
    const provider = parsed
      ? customProvidersQuery.data?.find((p) => p.id === parsed.providerId)
      : undefined;
    const label =
      provider?.models.find((m) => m.key === parsed?.modelKey)?.label ??
      parsed?.modelKey ??
      meta.model;
    return (
      <span className="flex items-center gap-1.5">
        <Icon name="server" className="size-3" />
        <span className="opacity-70">
          {provider ? `${provider.name} / ${label}` : label}
        </span>
      </span>
    );
  }

  const modelData = pricingQuery.data?.models.find(
    (m) => m.model_name === meta.model,
  );
  const vendorName = modelData?.vendor ?? "";

  return (
    <span className="flex items-center gap-1.5">
      {vendorName && <VendorIcon vendor={vendorName} size={12} />}
      <span className="opacity-70">{meta.model}</span>
    </span>
  );
};

const AssistantMessageHeader: FC = () => {
  const speakingCharacter = useSpeakingCharacter();
  const lorebookSpeaker = useLorebookSpeaker();
  const character = speakingCharacter ?? lorebookSpeaker;
  const meta = useMessageMeta();

  // A streaming reply has no persisted row yet, so the model label is absent
  // while the character is already known.
  if (!character && !meta?.model) return null;

  return (
    <div className="mb-1 ml-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted-foreground">
      {character ? (
        <span className="flex min-w-0 items-center gap-1.5">
          <RpAvatar
            mediaId={character.avatarMediaId}
            name={character.name}
            className="size-[calc(1.25rem*var(--chat-avatar,1))]"
          />
          <span className="truncate font-medium text-foreground">
            {character.name}
          </span>
        </span>
      ) : null}
      <ModelLabel />
    </div>
  );
};

const DeleteMessageButton: FC = () => {
  const t = useTranslations();
  const messageId = useAuiState((s) => s.message.id);
  const deleteMut = useDeleteMessageMutation();
  const [armed, setArmed] = useState(false);
  const disarmTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = () => {
    if (disarmTimerRef.current) clearTimeout(disarmTimerRef.current);
    disarmTimerRef.current = null;
  };

  useEffect(() => clearTimer, []);

  const handleClick = () => {
    if (!armed) {
      setArmed(true);
      clearTimer();
      disarmTimerRef.current = setTimeout(() => setArmed(false), 3000);
      return;
    }

    clearTimer();
    setArmed(false);

    const convId = chatStore.get(convIdAtom);
    if (!convId) return;

    deleteMut.mutate({ convId, msgId: messageId });
  };

  return (
    <TooltipIconButton
      tooltip={t("CHAT.ACTION.DELETE")}
      onClick={handleClick}
      className={cn(
        armed &&
          "bg-destructive/15 text-destructive hover:bg-destructive/25 hover:text-destructive",
      )}
    >
      <Icon name="trash-2" />
    </TooltipIconButton>
  );
};

const MEDIA_OUTPUT_RE = /^!\[(?:audio|image|video)\]\(/;

const BranchButton: FC = () => {
  const t = useTranslations();
  const messageId = useAuiState((s) => s.message.id);
  const aui = useAui();
  const forkMut = useForkConversationMutation();

  const handleClick = async () => {
    const convId = chatStore.get(convIdAtom);
    if (!convId || forkMut.isPending) return;
    try {
      const res = await forkMut.mutateAsync({ convId, messageId });
      aui.threads().switchToThread(res.id);
      toast.success(t("CHAT.SUCCESS.BRANCHED"));
    } catch {
      toast.error(t("CHAT.SUCCESS.BRANCH_FAILED"));
    }
  };

  return (
    <TooltipIconButton
      tooltip={t("CHAT.ACTION.BRANCH")}
      onClick={handleClick}
      disabled={forkMut.isPending}
    >
      <Icon name="git-branch" />
    </TooltipIconButton>
  );
};

const AssistantActionBar: FC = () => {
  const t = useTranslations();
  const beginEdit = useContext(AssistantEditContext);
  const isMobile = useIsMobile();
  const messageId = useAuiState((s) => s.message.id);
  const isMediaOutput = useAuiState((s) => {
    const parts = s.message.content;
    const text = parts
      .flatMap((p) => (p.type === "text" ? [p.text] : []))
      .join("")
      .trim();
    return text.length > 0 && MEDIA_OUTPUT_RE.test(text);
  });
  return (
    <ActionBarPrimitive.Root
      hideWhenRunning
      autohide={isMobile ? undefined : "not-last"}
      className="aui-assistant-action-bar-root col-start-3 row-start-2 -ml-1 flex gap-1 text-muted-foreground"
    >
      {!isMediaOutput && (
        <ActionBarPrimitive.Copy asChild>
          <TooltipIconButton tooltip={t("CHAT.ACTION.COPY")}>
            <AuiIf condition={(s) => s.message.isCopied}>
              <Icon name="check" />
            </AuiIf>
            <AuiIf condition={(s) => !s.message.isCopied}>
              <Icon name="copy" />
            </AuiIf>
          </TooltipIconButton>
        </ActionBarPrimitive.Copy>
      )}
      <ActionBarPrimitive.Reload asChild>
        <TooltipIconButton tooltip={t("CHAT.ACTION.REFRESH")}>
          <Icon name="refresh-cw" />
        </TooltipIconButton>
      </ActionBarPrimitive.Reload>
      <BranchButton />
      {!isMediaOutput && <VoiceButton />}
      <RequestLogButton msgId={messageId} />
      {beginEdit && !isMediaOutput && (
        <TooltipIconButton tooltip={t("CHAT.ACTION.EDIT")} onClick={beginEdit}>
          <Icon name="pencil" />
        </TooltipIconButton>
      )}
      <DeleteMessageButton />
    </ActionBarPrimitive.Root>
  );
};

const VoiceButton: FC = () => {
  const t = useTranslations();
  const settings = useVoiceSettingsQuery().data;
  const messageId = useAuiState((s) => s.message.id);
  const text = useAuiState((s) =>
    s.message.content
      .flatMap((p) => (p.type === "text" ? [p.text] : []))
      .join("\n"),
  );
  const playback = useAtomValue(voicePlaybackAtom);
  const convId = useAuiState((s) => s.threadListItem?.remoteId);
  const chatVoice = useChatSettingsQuery(convId ?? undefined).data
    ?.voiceEnabled;
  const autoplay = settings?.autoplay ?? false;
  useEffect(() => {
    if (autoplay) primeVoicePlayback();
  }, [autoplay]);
  const fallback = useAtomValue(voiceFallbackAtom);
  const setFallback = useSetAtom(voiceFallbackAtom);
  useEffect(() => {
    if (fallback?.key !== messageId) return;
    toast.warning(t("CHAT.VOICE.SPEAKER_FALLBACK"), {
      description: fallback.cause,
    });
    setFallback(null);
  }, [fallback, messageId]);
  if (!settings?.apiKey || chatVoice === false || !text.trim()) return null;
  const mine = playback?.key === messageId ? playback : null;
  if (!mine) {
    return (
      <TooltipIconButton
        tooltip={t("CHAT.VOICE.PLAY")}
        onClick={() =>
          speakMessage(messageId, text).catch((e) => handleError(e, t))
        }
      >
        <Icon name="volume-2" />
      </TooltipIconButton>
    );
  }
  return (
    <>
      {mine.loading ? (
        <TooltipIconButton tooltip={t("CHAT.VOICE.LOADING")} disabled>
          <Icon name="loader" className="animate-spin" />
        </TooltipIconButton>
      ) : (
        <TooltipIconButton
          tooltip={t(mine.paused ? "CHAT.VOICE.RESUME" : "CHAT.VOICE.PAUSE")}
          onClick={mine.paused ? resumeVoice : pauseVoice}
        >
          <Icon name={mine.paused ? "play" : "pause"} />
        </TooltipIconButton>
      )}
      <TooltipIconButton tooltip={t("CHAT.VOICE.STOP")} onClick={stopVoice}>
        <Icon name="square" />
      </TooltipIconButton>
    </>
  );
};

// The persona is the user's own face in an RP, so it belongs on their turns the
// way a character avatar belongs on the reply. Null whenever no persona is
// bound, which is the ordinary non-RP case.
const UserPersonaAvatar: FC = () => {
  const convId = useAuiState((s) => s.threadListItem?.remoteId);
  const settings = useChatSettingsQuery(convId ?? undefined).data;
  const personas = usePersonasQuery().data;
  const meta = useMessageMeta();
  const personaId =
    meta?.personaId ??
    (settings?.personaId && settings.personaId !== NONE_VALUE
      ? settings.personaId
      : null);
  const persona = personas?.find((p) => p.id === personaId);
  if (!persona) return null;
  const name = persona.title || persona.name;
  return (
    // Avatar first, like the assistant header: mirroring the order instead
    // reads as a different component rather than the same one on the other side.
    <div className="col-span-full col-start-1 row-start-1 mr-4 mb-1 flex items-center justify-end gap-1.5 text-[11px] text-muted-foreground">
      <RpAvatar
        mediaId={persona.avatarMediaId}
        name={name}
        className="size-[calc(1.25rem*var(--chat-avatar,1))]"
      />
      <span className="truncate font-medium text-foreground">{name}</span>
    </div>
  );
};

const UserMessage: FC = () => {
  const [editing, setEditing] = useState(false);
  return (
    <AssistantEditContext.Provider value={() => setEditing(true)}>
      <MessagePrimitive.Root
        className="aui-user-message-root mx-auto grid w-full max-w-(--thread-max-width) animate-in auto-rows-auto grid-cols-[minmax(72px,1fr)_minmax(0,auto)] content-start gap-y-2 px-2 py-3 duration-150 fade-in slide-in-from-bottom-1 [&:where(>*)]:col-start-2"
        data-role="user"
      >
        {editing ? (
          <div className="col-start-2">
            <AssistantEditInPlace onClose={() => setEditing(false)} />
          </div>
        ) : (
          <>
            <UserPersonaAvatar />
            <UserMessageAttachments />

            <div className="aui-user-message-content peer col-start-2 row-start-3 max-w-full rounded-2xl bg-bubble-user px-4 py-2.5 wrap-break-word text-foreground empty:hidden">
              <MessagePrimitive.Parts
                components={{
                  Text: MarkdownText,
                  data: { by_name: { link: LinkReadChip } },
                }}
              />
            </div>

            <div className="aui-user-message-footer col-span-full col-start-1 row-start-4 flex min-h-6 items-center justify-end gap-2 peer-empty:hidden">
              <UserActionBar />
              <BranchPicker className="aui-user-branch-picker -mr-1" />
            </div>
          </>
        )}
      </MessagePrimitive.Root>
    </AssistantEditContext.Provider>
  );
};

const UserActionBar: FC = () => {
  const t = useTranslations();
  const beginEdit = useContext(AssistantEditContext);
  return (
    <ActionBarPrimitive.Root
      hideWhenRunning
      autohide={useIsMobile() ? undefined : "not-last"}
      className="aui-user-action-bar-root flex gap-1 text-muted-foreground"
    >
      <ActionBarPrimitive.Copy asChild>
        <TooltipIconButton tooltip={t("CHAT.ACTION.COPY")}>
          <AuiIf condition={(s) => s.message.isCopied}>
            <Icon name="check" />
          </AuiIf>
          <AuiIf condition={(s) => !s.message.isCopied}>
            <Icon name="copy" />
          </AuiIf>
        </TooltipIconButton>
      </ActionBarPrimitive.Copy>
      {beginEdit && (
        <TooltipIconButton tooltip={t("CHAT.ACTION.EDIT")} onClick={beginEdit}>
          <Icon name="pencil" />
        </TooltipIconButton>
      )}
      <DeleteMessageButton />
    </ActionBarPrimitive.Root>
  );
};

const EditComposer: FC = () => {
  const t = useTranslations();
  const isMobile = useIsMobile();
  const setEditing = useSetAtom(messageEditingAtom);
  useEffect(() => {
    setEditing(true);
    return () => setEditing(false);
  }, [setEditing]);
  return (
    <MessagePrimitive.Root className="aui-edit-composer-wrapper mx-auto flex w-full max-w-(--thread-max-width) flex-col px-2 py-3">
      <ComposerPrimitive.Root className="aui-edit-composer-root ml-auto flex w-full max-w-[85%] flex-col rounded-2xl bg-muted">
        <ComposerPrimitive.Input
          className="aui-edit-composer-input max-h-[40dvh] min-h-14 w-full resize-none overflow-y-auto bg-transparent p-4 text-base text-foreground outline-none sm:text-sm"
          autoFocus
          submitMode={isMobile ? "none" : "enter"}
        />
        <div className="aui-edit-composer-footer mx-3 mb-3 flex items-center gap-2 self-end">
          <ComposerPrimitive.Cancel asChild>
            <Button variant="ghost" size="sm">
              {t("CHAT.ACTION.CANCEL")}
            </Button>
          </ComposerPrimitive.Cancel>
          <ComposerPrimitive.Send asChild>
            <Button size="sm">{t("CHAT.ACTION.UPDATE")}</Button>
          </ComposerPrimitive.Send>
        </div>
      </ComposerPrimitive.Root>
    </MessagePrimitive.Root>
  );
};

const BranchPicker: FC<BranchPickerPrimitive.Root.Props> = (props) => {
  const t = useTranslations();
  const messageId = useAuiState((s) => s.message.id);
  const branchCount = useAuiState((s) => s.message.branchCount);
  const setActiveBranchMut = useSetActiveBranchMutation();
  const lastIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!messageId) return;
    if (lastIdRef.current === null) {
      lastIdRef.current = messageId;
      return;
    }
    if (lastIdRef.current === messageId) return;
    lastIdRef.current = messageId;
    if (branchCount < 2) return;
    const convId = chatStore.get(convIdAtom);
    if (!convId) return;
    setActiveBranchMut.mutate({ convId, msgId: messageId });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messageId, branchCount]);
  return (
    <BranchPickerPrimitive.Root
      hideWhenSingleBranch
      className={cn(
        "aui-branch-picker-root text-muted-foreground mr-2 -ml-2 inline-flex items-center text-xs",
        props.className,
      )}
      {...props}
    >
      <BranchPickerPrimitive.Previous asChild>
        <TooltipIconButton tooltip={t("CHAT.ACTION.PREVIOUS")}>
          <Icon name="chevron-left" />
        </TooltipIconButton>
      </BranchPickerPrimitive.Previous>
      <span className="aui-branch-picker-state font-medium">
        <BranchPickerPrimitive.Number /> / <BranchPickerPrimitive.Count />
      </span>
      <BranchPickerPrimitive.Next asChild>
        <TooltipIconButton tooltip={t("CHAT.ACTION.NEXT")}>
          <Icon name="chevron-right" />
        </TooltipIconButton>
      </BranchPickerPrimitive.Next>
    </BranchPickerPrimitive.Root>
  );
};

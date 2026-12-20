"use client";

import Image from "next/image";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Icon } from "@/components/ui/icon";
import { Textarea } from "@/components/ui/textarea";
import { useIsMobile } from "@/hooks/ui/use-mobile";
import { resolveModelTarget } from "@/components/pages/sidebar/chat/runtime/transport/resolve-model-target";
import { ASSISTANT_SYSTEM_PROMPT } from "@/lib/ai/rp/assistant/prompt";
import {
  assistantSnapshot,
  assistantUtilityModel,
  buildAssistantTools,
  type AssistantChange,
  type AssistantItem,
} from "@/lib/ai/rp/assistant/tools";
import { assistantChatStore } from "@/lib/db/client/data/rp/assistant-chats";
import { assistantSettingsAtom } from "@/store/assistant-store";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Switch } from "@/components/ui/switch";
import { rec, safeJsonParse, uid } from "@/lib/utils/base";
import { dayjs } from "@/lib/utils/format/date";
import { stripThinkForDisplay } from "@/lib/ai/chat/think-tags";
import { queryKeys } from "@/lib/react-query/keys";
import { logChatDebug } from "@/lib/utils/chat-debug-log";
import { ModelSelector } from "@/components/elements/model/model-selector";
import { chatGroupAtom, chatModelAtom, convIdAtom } from "@/store/chat-store";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { stepCountIs, streamText, type ModelMessage } from "ai";
import { useAtom, useAtomValue } from "jotai";
import { useTranslations } from "next-intl";
import {
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  type ComponentProps,
} from "react";

type Item = AssistantItem;

const MAX_STEPS = 12;
const MAX_WAIT_S = 90;
const MAX_WAITS = 3;

// A free model allows about one request a minute and a turn takes several, so
// a 429 that names its wait is waited out instead of ending the turn.
function waitingFetch(
  signal: AbortSignal,
  onWait: (seconds: number | null) => void,
): typeof fetch {
  return async (input, init) => {
    for (let attempt = 0; ; attempt++) {
      const res = await fetch(input, init);
      if (res.status !== 429 || attempt >= MAX_WAITS) return res;
      const body = await res.clone().text();
      const named = /retry in (\d+)\s*s/i.exec(body)?.[1];
      const seconds = Number(res.headers.get("retry-after") ?? named);
      if (!Number.isFinite(seconds) || seconds <= 0 || seconds > MAX_WAIT_S)
        return res;
      for (let left = Math.ceil(seconds) + 1; left > 0; left--) {
        if (signal.aborted) return res;
        onWait(left);
        await new Promise((r) => setTimeout(r, 1000));
      }
      onWait(null);
    }
  };
}

const CHANGE_TITLES = {
  update_character: "CHAT.ASSISTANT.CHANGE_CHARACTER",
  update_preset: "CHAT.ASSISTANT.CHANGE_PRESET",
  create_preset: "CHAT.ASSISTANT.CREATE_PRESET",
  add_lorebook_entry: "CHAT.ASSISTANT.ADD_ENTRY",
  update_lorebook_entry: "CHAT.ASSISTANT.CHANGE_ENTRY",
  delete_lorebook_entry: "CHAT.ASSISTANT.DELETE_ENTRY",
} as const;

const isChangeTool = (tool: string): tool is keyof typeof CHANGE_TITLES =>
  tool in CHANGE_TITLES;

function show(value: unknown) {
  if (value === null || value === undefined) return "";
  return typeof value === "string" ? value : JSON.stringify(value, null, 2);
}

// Added on the wire so it never enters the saved history: only a request that
// ends on the user's message gets it, which is the first step of a turn.
function prefillFetch(prefill: string, inner: typeof fetch): typeof fetch {
  if (!prefill.trim()) return inner;
  return (input, init) => {
    const body =
      typeof init?.body === "string"
        ? rec(safeJsonParse(init.body, null))
        : undefined;
    const messages = Array.isArray(body?.messages) ? body.messages : null;
    if (!body || !messages || rec(messages.at(-1))?.role !== "user")
      return inner(input, init);
    const wire = {
      ...body,
      messages: [...messages, { role: "assistant", content: prefill }],
    };
    return inner(input, { ...init, body: JSON.stringify(wire) });
  };
}

const MARKDOWN: Components = {
  p: (p: ComponentProps<"p">) => <p className="mb-2 last:mb-0">{p.children}</p>,
  ul: (p: ComponentProps<"ul">) => (
    <ul className="mb-2 list-disc pl-5">{p.children}</ul>
  ),
  ol: (p: ComponentProps<"ol">) => (
    <ol className="mb-2 list-decimal pl-5">{p.children}</ol>
  ),
  li: (p: ComponentProps<"li">) => <li className="mb-0.5">{p.children}</li>,
  pre: (p: ComponentProps<"pre">) => (
    <pre className="my-2 overflow-x-auto rounded bg-muted p-2 text-xs">
      {p.children}
    </pre>
  ),
  code: (p: ComponentProps<"code">) => (
    <code className="rounded bg-muted px-1 font-mono text-xs">
      {p.children}
    </code>
  ),
  a: (p: ComponentProps<"a">) => (
    <a href={p.href} target="_blank" rel="noreferrer" className="underline">
      {p.children}
    </a>
  ),
};

function ReplyMarkdown(props: { text: string }) {
  return (
    <ReactMarkdown remarkPlugins={[remarkGfm]} components={MARKDOWN}>
      {props.text}
    </ReactMarkdown>
  );
}

function ChangeCard(props: {
  item: Extract<Item, { kind: "change" }>;
  onDecide: (id: number, ok: boolean) => void;
}) {
  const t = useTranslations();
  const change = props.item.change;
  const keys = [
    ...new Set([...Object.keys(change.before), ...Object.keys(change.after)]),
  ];
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-border bg-muted/40 p-3 text-sm">
      <div className="font-medium">
        {isChangeTool(change.tool)
          ? t(CHANGE_TITLES[change.tool], { target: change.target })
          : change.target}
      </div>
      {keys.map((key) => (
        <div key={key} className="flex flex-col gap-1">
          <div className="text-xs text-muted-foreground">{key}</div>
          {show(change.before[key]) !== "" && (
            <pre className="max-h-48 overflow-auto rounded bg-red-500/10 p-2 text-xs whitespace-pre-wrap">
              {show(change.before[key])}
            </pre>
          )}
          {show(change.after[key]) !== "" && (
            <pre className="max-h-48 overflow-auto rounded bg-green-500/10 p-2 text-xs whitespace-pre-wrap">
              {show(change.after[key])}
            </pre>
          )}
        </div>
      ))}
      {props.item.status === "pending" ? (
        <div className="flex gap-2">
          <Button size="sm" onClick={() => props.onDecide(props.item.id, true)}>
            {t("CHAT.ASSISTANT.APPLY")}
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => props.onDecide(props.item.id, false)}
          >
            {t("CHAT.ASSISTANT.REJECT")}
          </Button>
        </div>
      ) : (
        <div className="text-xs text-muted-foreground">
          {props.item.status === "applied"
            ? t("CHAT.ASSISTANT.APPLIED")
            : t("CHAT.ASSISTANT.REJECTED")}
        </div>
      )}
    </div>
  );
}

export function AssistantPanel(props: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations();
  const qc = useQueryClient();
  const isMobile = useIsMobile();
  const chatModel = useAtomValue(chatModelAtom);
  const chatGroup = useAtomValue(chatGroupAtom);
  const convId = useAtomValue(convIdAtom);
  const [utility, setUtility] = useState<{
    model: string;
    group: string | null;
  } | null>(null);
  useEffect(() => {
    let live = true;
    void assistantUtilityModel(convId).then((found) => {
      if (live) setUtility(found);
    });
    return () => {
      live = false;
    };
  }, [convId]);
  const [settings, setSettings] = useAtom(assistantSettingsAtom);
  // Kept in settings so the pick survives closing the panel, which unmounts it.
  const picked = settings.model ?? utility;
  const setPicked = (next: { model: string; group: string | null }) =>
    setSettings({ ...settings, model: next });
  const model = picked?.model ?? chatModel;
  const group = picked ? picked.group : chatGroup;
  const [showSettings, setShowSettings] = useState(false);
  const chatsQuery = useQuery({
    queryKey: queryKeys.assistantChats(),
    queryFn: async () => (await assistantChatStore.list()) ?? [],
  });
  const [items, setItems] = useState<Item[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [waiting, setWaiting] = useState<number | null>(null);
  const history = useRef<ModelMessage[]>([]);
  const pending = useRef(new Map<number, (ok: boolean) => void>());
  const nextId = useRef(0);
  const abort = useRef<AbortController | null>(null);
  const listEnd = useRef<HTMLDivElement>(null);
  const chatId = useRef<string | null>(null);

  const scrollDown = () =>
    requestAnimationFrame(() =>
      listEnd.current?.scrollIntoView({ block: "end" }),
    );

  const openChat = (row: {
    id: string;
    items: Item[];
    history: ModelMessage[];
  }) => {
    abort.current?.abort();
    history.current = row.history;
    // An approval left open when the page closed can no longer be applied.
    setItems(
      row.items.map((it) =>
        it.kind === "change" && it.status === "pending"
          ? { ...it, status: "rejected" }
          : it,
      ),
    );
    nextId.current =
      Math.max(
        -1,
        ...row.items.map((it) => (it.kind === "change" ? it.id : -1)),
      ) + 1;
    chatId.current = row.id;
    setError(null);
    scrollDown();
  };

  const restoreLatest = useEffectEvent((row: Parameters<typeof openChat>[0]) =>
    openChat(row),
  );
  useEffect(() => {
    void assistantChatStore.list().then((rows) => {
      if (rows?.[0]) restoreLatest(rows[0]);
    });
  }, []);

  useEffect(() => {
    if (busy || items.length === 0) return;
    chatId.current ??= uid();
    const first = items.find((it) => it.kind === "user");
    void assistantChatStore
      .upsert({
        id: chatId.current,
        title: (first?.kind === "user" ? first.text : "").slice(0, 80),
        items,
        history: history.current,
        updatedAt: dayjs().toDate(),
      })
      .then(() =>
        qc.invalidateQueries({ queryKey: queryKeys.assistantChats() }),
      );
  }, [items, busy, qc]);

  const decide = (id: number, ok: boolean) => {
    pending.current.get(id)?.(ok);
    pending.current.delete(id);
    setItems((prev) =>
      prev.map((it) =>
        it.kind === "change" && it.id === id
          ? { ...it, status: ok ? "applied" : "rejected" }
          : it,
      ),
    );
  };

  const approve = (change: AssistantChange) =>
    new Promise<boolean>((resolve) => {
      const id = nextId.current++;
      pending.current.set(id, resolve);
      setItems((prev) => [
        ...prev,
        { kind: "change", id, change, status: "pending" },
      ]);
      scrollDown();
    });

  const onWrite = (kind: "character" | "preset" | "lorebook", id: string) => {
    const keys = {
      character: [queryKeys.characters(), queryKeys.character(id)],
      preset: [queryKeys.presets(), queryKeys.preset(id)],
      lorebook: [queryKeys.lorebooks(), queryKeys.lorebook(id)],
    }[kind];
    for (const queryKey of keys) void qc.invalidateQueries({ queryKey });
  };

  const send = async () => {
    const text = input.trim();
    if (!text || busy || !model) return;
    setInput("");
    setError(null);
    setBusy(true);
    const turnStart = items.length;
    setItems((prev) => [...prev, { kind: "user", text }]);
    history.current = [...history.current, { role: "user", content: text }];
    scrollDown();
    const controller = new AbortController();
    abort.current = controller;
    let steps = 0;
    try {
      const target = await resolveModelTarget(model);
      const sdk = createOpenAICompatible({
        name: "uno-assistant",
        baseURL: target.baseURL,
        apiKey: target.apiKey,
        ...(target.isCustom ? {} : { includeUsage: true }),
        headers: {
          ...(group && !target.isCustom ? { "X-Group": group } : {}),
          ...target.extraHeaders,
        },
        fetch: prefillFetch(
          settings.prefill,
          waitingFetch(controller.signal, setWaiting),
        ),
      });
      const snapshot = await assistantSnapshot(
        convId,
        model,
        settings.hideNames,
      );
      const instructions = settings.instructions.trim();
      const result = streamText({
        model: sdk.chatModel(target.model),
        system: `${instructions ? `${instructions}\n\n` : ""}${ASSISTANT_SYSTEM_PROMPT}\n\nState:\n${JSON.stringify(snapshot)}`,
        messages: history.current,
        tools: buildAssistantTools({
          approve,
          onWrite,
          hideNames: settings.hideNames,
        }),
        stopWhen: stepCountIs(MAX_STEPS),
        maxRetries: 0,
        abortSignal: controller.signal,
        onStepFinish: () => {
          steps++;
        },
      });
      for await (const part of result.fullStream) {
        if (part.type === "error") throw part.error;
        if (part.type !== "text-delta" && part.type !== "finish-step") continue;
        const delta = part.type === "text-delta" ? part.text : "\n\n";
        // Text after a change card starts a new bubble below it.
        setItems((prev) => {
          const last = prev.at(-1);
          if (last?.kind === "assistant")
            return [
              ...prev.slice(0, -1),
              { kind: "assistant", text: last.text + delta },
            ];
          return part.type === "finish-step"
            ? prev
            : [...prev, { kind: "assistant", text: delta }];
        });
        scrollDown();
      }
      const response = await result.response;
      history.current = [...history.current, ...response.messages];
    } catch (err) {
      if (!controller.signal.aborted)
        setError(err instanceof Error ? err.message : String(err));
      history.current = history.current.slice(0, -1);
      // The failed turn never reached history, so it leaves the list too and
      // its text goes back in the box for a retry.
      setItems((prev) => prev.slice(0, turnStart));
      setInput((prev) => prev || text);
    } finally {
      for (const resolve of pending.current.values()) resolve(false);
      pending.current.clear();
      logChatDebug("assistant.turn", {
        model,
        steps,
        aborted: controller.signal.aborted,
      });
      abort.current = null;
      setWaiting(null);
      setBusy(false);
    }
  };

  // Cuts the chat back to before the user message at items[index].
  const rewind = (index: number) => {
    const userTurn = items
      .slice(0, index)
      .filter((it) => it.kind === "user").length;
    let seen = -1;
    const cut = history.current.findIndex(
      (m) => m.role === "user" && ++seen === userTurn,
    );
    history.current = cut === -1 ? [] : history.current.slice(0, cut);
    setItems(items.slice(0, index));
    setError(null);
  };

  const reset = () => {
    abort.current?.abort();
    history.current = [];
    setItems([]);
    chatId.current = null;
    setError(null);
  };

  const removeChat = async () => {
    if (chatId.current) await assistantChatStore.drop(chatId.current);
    await qc.invalidateQueries({ queryKey: queryKeys.assistantChats() });
    reset();
  };

  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent className="flex h-[85svh] flex-col gap-3 sm:max-w-2xl">
        <DialogHeader className="gap-2">
          <div className="flex items-center justify-between gap-2 pr-8">
            <DialogTitle className="flex min-w-0 items-center gap-2">
              <Image
                src="/images/uno-chan/avatar-2.webp"
                alt=""
                width={28}
                height={28}
                className="rounded-full"
              />
              {t("CHAT.ASSISTANT.TITLE")}
            </DialogTitle>
            <div className="flex shrink-0 items-center gap-1">
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label={t("CHAT.ASSISTANT.HISTORY")}
                    />
                  }
                >
                  <Icon name="message-square" className="size-4" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-72">
                  <DropdownMenuItem onClick={reset}>
                    <Icon name="plus" className="size-4" />
                    {t("CHAT.ASSISTANT.NEW")}
                  </DropdownMenuItem>
                  {items.length > 0 && (
                    <DropdownMenuItem onClick={() => void removeChat()}>
                      <Icon name="trash-2" className="size-4" />
                      {t("CHAT.ASSISTANT.DELETE")}
                    </DropdownMenuItem>
                  )}
                  {(chatsQuery.data ?? []).length > 0 && (
                    <DropdownMenuSeparator />
                  )}
                  {(chatsQuery.data ?? []).slice(0, 30).map((row) => (
                    <DropdownMenuItem
                      key={row.id}
                      onClick={() => openChat(row)}
                      className="flex flex-col items-start gap-0"
                    >
                      <span className="w-full truncate">{row.title}</span>
                      <span className="text-xs text-muted-foreground">
                        {dayjs(row.updatedAt).fromNow()}
                      </span>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
              <Button
                size="icon"
                variant={showSettings ? "secondary" : "ghost"}
                aria-label={t("CHAT.ASSISTANT.SETTINGS")}
                onClick={() => setShowSettings((v) => !v)}
              >
                <Icon name="settings-2" className="size-4" />
              </Button>
            </div>
          </div>
          <div className="min-w-0 [&>*]:max-w-full">
            <ModelSelector
              value={model}
              onChange={(m) => setPicked({ model: m, group: null })}
              group={group}
              onGroupChange={(g) => model && setPicked({ model, group: g })}
            />
          </div>
        </DialogHeader>
        {showSettings && (
          <div className="flex flex-col gap-3 rounded-lg border border-border p-3 text-sm">
            <label className="flex flex-col gap-1">
              <span className="font-medium">
                {t("CHAT.ASSISTANT.INSTRUCTIONS")}
              </span>
              <Textarea
                value={settings.instructions}
                onChange={(e) =>
                  setSettings({ ...settings, instructions: e.target.value })
                }
                className="max-h-48 min-h-16"
              />
              <span className="text-xs text-muted-foreground">
                {t("CHAT.ASSISTANT.INSTRUCTIONS_HINT")}
              </span>
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-medium">{t("CHAT.ASSISTANT.PREFILL")}</span>
              <Textarea
                value={settings.prefill}
                onChange={(e) =>
                  setSettings({ ...settings, prefill: e.target.value })
                }
                className="max-h-32 min-h-10"
              />
              <span className="text-xs text-muted-foreground">
                {t("CHAT.ASSISTANT.PREFILL_HINT")}
              </span>
            </label>
            <label className="flex items-start gap-2">
              <Switch
                checked={settings.hideNames}
                onCheckedChange={(v) =>
                  setSettings({ ...settings, hideNames: v })
                }
              />
              <span className="flex flex-col gap-0.5">
                <span className="font-medium">
                  {t("CHAT.ASSISTANT.HIDE_NAMES")}
                </span>
                <span className="text-xs text-muted-foreground">
                  {t("CHAT.ASSISTANT.HIDE_NAMES_HINT")}
                </span>
              </span>
            </label>
          </div>
        )}
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
          {items.length === 0 && (
            <div className="flex flex-col items-center gap-2 text-center text-sm text-muted-foreground">
              <Image
                src="/images/uno-chan/wave-2.webp"
                alt=""
                width={160}
                height={160}
                className="rounded-full"
              />
              <p>{t("CHAT.ASSISTANT.INTRO")}</p>
              <p>
                {model
                  ? t("CHAT.ASSISTANT.MODEL_HINT")
                  : t("CHAT.ASSISTANT.NO_MODEL")}
              </p>
            </div>
          )}
          {items.map((item, i) =>
            item.kind === "change" ? (
              <ChangeCard key={`c${item.id}`} item={item} onDecide={decide} />
            ) : item.kind === "user" ? (
              <div
                key={i}
                className="ml-auto flex max-w-[85%] flex-col items-end gap-1"
              >
                <div className="rounded-lg bg-primary px-3 py-2 text-sm whitespace-pre-wrap text-primary-foreground">
                  {item.text}
                </div>
                {!busy && (
                  <div className="flex gap-1">
                    <Button
                      size="icon"
                      variant="ghost"
                      className="size-7"
                      aria-label={t("COMMON.EDIT")}
                      onClick={() => {
                        rewind(i);
                        setInput(item.text);
                      }}
                    >
                      <Icon name="pencil" className="size-3.5" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="size-7"
                      aria-label={t("COMMON.DELETE")}
                      onClick={() => rewind(i)}
                    >
                      <Icon name="trash-2" className="size-3.5" />
                    </Button>
                  </div>
                )}
              </div>
            ) : (
              <div key={i} className="flex max-w-[95%] items-start gap-2">
                <Image
                  src="/images/uno-chan/avatar-2.webp"
                  alt=""
                  width={28}
                  height={28}
                  className="shrink-0 rounded-full"
                />
                <div className="min-w-0 pt-1 text-sm break-words">
                  <ReplyMarkdown
                    text={stripThinkForDisplay(item.text).trim()}
                  />
                </div>
              </div>
            ),
          )}
          {busy && waiting === null && items.at(-1)?.kind !== "assistant" && (
            <Icon
              name="loader"
              className="size-4 animate-spin text-muted-foreground"
            />
          )}
          {items.some(
            (it) => it.kind === "change" && it.status === "pending",
          ) && (
            <div className="text-sm text-muted-foreground">
              {t("CHAT.ASSISTANT.AWAITING")}
            </div>
          )}
          {waiting !== null && (
            <div className="text-sm text-muted-foreground">
              {t("CHAT.ASSISTANT.WAITING", { seconds: waiting })}
            </div>
          )}
          {error && (
            <div className="text-sm text-destructive">
              {t("CHAT.ASSISTANT.ERROR", { error })}
            </div>
          )}
          <div ref={listEnd} />
        </div>
        <div className="flex items-end gap-2">
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !isMobile) {
                e.preventDefault();
                void send();
              }
            }}
            placeholder={t("CHAT.ASSISTANT.PLACEHOLDER")}
            className="max-h-40 min-h-10 flex-1 resize-none"
            disabled={!model}
          />
          {busy ? (
            <Button variant="outline" onClick={() => abort.current?.abort()}>
              {t("CHAT.ASSISTANT.STOP")}
            </Button>
          ) : (
            <Button
              onClick={() => void send()}
              disabled={!input.trim() || !model}
            >
              {t("CHAT.ASSISTANT.SEND")}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

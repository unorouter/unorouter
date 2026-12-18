"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Icon } from "@/components/ui/icon";
import { Textarea } from "@/components/ui/textarea";
import { resolveModelTarget } from "@/components/pages/sidebar/chat/runtime/transport/resolve-model-target";
import { ASSISTANT_SYSTEM_PROMPT } from "@/lib/ai/rp/assistant/prompt";
import {
  assistantSnapshot,
  assistantUtilityModel,
  buildAssistantTools,
  type AssistantChange,
} from "@/lib/ai/rp/assistant/tools";
import { stripThinkForDisplay } from "@/lib/ai/chat/think-tags";
import { queryKeys } from "@/lib/react-query/keys";
import { logChatDebug } from "@/lib/utils/chat-debug-log";
import { ModelSelector } from "@/components/elements/model/model-selector";
import { chatGroupAtom, chatModelAtom, convIdAtom } from "@/store/chat-store";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { useQueryClient } from "@tanstack/react-query";
import { stepCountIs, streamText, type ModelMessage } from "ai";
import { useAtomValue } from "jotai";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

type ChangeStatus = "pending" | "applied" | "rejected";

type Item =
  | { kind: "user"; text: string }
  | { kind: "assistant"; text: string }
  | {
      kind: "change";
      id: number;
      change: AssistantChange;
      status: ChangeStatus;
    };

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
    <div className="border-border bg-muted/40 flex flex-col gap-2 rounded-lg border p-3 text-sm">
      <div className="font-medium">
        {isChangeTool(change.tool)
          ? t(CHANGE_TITLES[change.tool], { target: change.target })
          : change.target}
      </div>
      {keys.map((key) => (
        <div key={key} className="flex flex-col gap-1">
          <div className="text-muted-foreground text-xs">{key}</div>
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
        <div className="text-muted-foreground text-xs">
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
  const chatModel = useAtomValue(chatModelAtom);
  const chatGroup = useAtomValue(chatGroupAtom);
  const convId = useAtomValue(convIdAtom);
  const [picked, setPicked] = useState<{
    model: string;
    group: string | null;
  } | null>(null);
  useEffect(() => {
    let live = true;
    void assistantUtilityModel(convId).then((utility) => {
      if (live && utility) setPicked((prev) => prev ?? utility);
    });
    return () => {
      live = false;
    };
  }, [convId]);
  const model = picked?.model ?? chatModel;
  const group = picked ? picked.group : chatGroup;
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

  const scrollDown = () =>
    requestAnimationFrame(() =>
      listEnd.current?.scrollIntoView({ block: "end" }),
    );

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
        fetch: waitingFetch(controller.signal, setWaiting),
      });
      const snapshot = await assistantSnapshot(convId, model);
      const result = streamText({
        model: sdk.chatModel(target.model),
        system: `${ASSISTANT_SYSTEM_PROMPT}\n\nState:\n${JSON.stringify(snapshot)}`,
        messages: history.current,
        tools: buildAssistantTools({ approve, onWrite }),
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

  const reset = () => {
    abort.current?.abort();
    history.current = [];
    setItems([]);
    setError(null);
  };

  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent className="flex h-[85svh] flex-col gap-3 sm:max-w-2xl">
        <DialogHeader className="flex-row items-center justify-between gap-2 pr-8">
          <DialogTitle className="flex items-center gap-2">
            <Icon name="sparkles" className="size-4" />
            {t("CHAT.ASSISTANT.TITLE")}
          </DialogTitle>
          <div className="flex items-center gap-1">
            <ModelSelector
              value={model}
              onChange={(m) => setPicked({ model: m, group: null })}
              group={group}
              onGroupChange={(g) => model && setPicked({ model, group: g })}
            />
            {items.length > 0 && (
              <Button size="sm" variant="ghost" onClick={reset}>
                {t("CHAT.ASSISTANT.NEW")}
              </Button>
            )}
          </div>
        </DialogHeader>
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
          {items.length === 0 && (
            <div className="text-muted-foreground flex flex-col gap-2 text-sm">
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
                className="bg-primary text-primary-foreground ml-auto max-w-[85%] rounded-lg px-3 py-2 text-sm whitespace-pre-wrap"
              >
                {item.text}
              </div>
            ) : (
              <div key={i} className="max-w-[95%] text-sm whitespace-pre-wrap">
                {stripThinkForDisplay(item.text).trim()}
              </div>
            ),
          )}
          {busy && waiting === null && items.at(-1)?.kind !== "assistant" && (
            <Icon
              name="loader-circle"
              className="text-muted-foreground size-4 animate-spin"
            />
          )}
          {waiting !== null && (
            <div className="text-muted-foreground text-sm">
              {t("CHAT.ASSISTANT.WAITING", { seconds: waiting })}
            </div>
          )}
          {error && (
            <div className="text-destructive text-sm">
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
              if (e.key === "Enter" && !e.shiftKey) {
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

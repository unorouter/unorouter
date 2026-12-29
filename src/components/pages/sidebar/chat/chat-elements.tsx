"use client";

import { ModelSelector } from "@/components/elements/model/model-selector";
import { Icon } from "@/components/ui/icon";
import { useConversationQuery } from "@/hooks/ai/chat-hook";
import { useCharacterQuery } from "@/hooks/ai/rp/characters";
import {
  useChatBindingsQuery,
  useChatSettingsQuery,
  useToggleChatLorebookMutation,
} from "@/hooks/ai/rp/conversations";
import { useLorebooksQuery } from "@/hooks/ai/rp/lorebooks";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { usePersonasQuery } from "@/hooks/ai/rp/personas";
import { usePresetsQuery } from "@/hooks/ai/rp/presets";
import { useMediaFocal, useMediaSrc } from "@/hooks/ai/use-media-src";
import { useApiKey } from "@/hooks/ui/use-api-key";
import { usePathname, useRouter } from "@/i18n/navigation";
import { NONE_VALUE } from "@/lib/config/constants";
import { formatPrice } from "@/lib/utils/format/number";
import { BestDealDialog } from "@/components/pages/sidebar/chat/best-deal-dialog";
import {
  bestDealAtom,
  bestDealDialogOpenAtom,
  chatGroupAtom,
  chatModelAtom,
  chooseChatModelAtom,
  conversationSettingsOpenAtom,
  showStatsCostAtom,
  showStatsMessagesAtom,
  showStatsTokensAtom,
} from "@/store/chat-store";
import { useAui, useAuiState } from "@assistant-ui/react";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { useTranslations } from "next-intl";
import { Button } from "../../../ui/button";

export function ChatControls() {
  const t = useTranslations();
  const chatModel = useAtomValue(chatModelAtom);
  const chooseChatModel = useSetAtom(chooseChatModelAtom);
  const bestDeal = useAtomValue(bestDealAtom);
  const [dealOpen, setDealOpen] = useAtom(bestDealDialogOpenAtom);
  const [chatGroup, setChatGroup] = useAtom(chatGroupAtom);
  const aui = useAui();
  const router = useRouter();
  const pathname = usePathname();

  const handleNewChat = () => {
    aui.threads().switchToNewThread();
    if (pathname !== "/chat") router.push("/chat");
  };

  return (
    <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-2">
      <div className="min-w-0 flex-1 sm:w-48 sm:flex-none lg:w-52">
        <ModelSelector
          value={chatModel}
          onChange={chooseChatModel}
          group={chatGroup}
          onGroupChange={setChatGroup}
          bestDeal={{
            active: bestDeal.enabled,
            onOpen: () => setDealOpen(true),
          }}
        />
      </div>
      {dealOpen && (
        <BestDealDialog open={dealOpen} onOpenChange={setDealOpen} />
      )}
      <Button
        size="sm"
        className="h-8 shrink-0 lg:px-3"
        onClick={handleNewChat}
        aria-label={t("CHAT.NEW_CONVERSATION")}
      >
        <Icon name="plus" className="h-3.5 w-3.5 lg:mr-1.5" />
        <span className="hidden lg:inline">{t("CHAT.NEW_CONVERSATION")}</span>
      </Button>
    </div>
  );
}

export function ActiveConfigBadge() {
  const t = useTranslations();
  const threadId = useAuiState((s) => s.threadListItem?.remoteId);
  const openSettings = useSetAtom(conversationSettingsOpenAtom);
  const settings = useChatSettingsQuery(threadId ?? undefined).data;
  const bindings = useChatBindingsQuery(threadId ?? undefined).data;
  const presets = usePresetsQuery().data;
  const personas = usePersonasQuery().data;

  if (!threadId || !settings) return null;

  const boundId = (id: string | null | undefined) =>
    id && id !== NONE_VALUE ? id : null;
  const presetName = presets?.find(
    (p) => p.id === boundId(settings.presetId),
  )?.name;
  const persona = personas?.find((p) => p.id === boundId(settings.personaId));
  const personaName = persona ? persona.title || persona.name : undefined;
  const characterCount = bindings?.characters?.length ?? 0;

  type Chip = {
    icon: "sliders-horizontal" | "user" | "users";
    label: string;
  };
  const chips = [
    presetName && { icon: "sliders-horizontal", label: presetName },
    personaName && { icon: "user", label: personaName },
    characterCount > 0 && {
      icon: "users",
      label: t("CHAT.ACTIVE_CONFIG.CHARACTERS", { count: characterCount }),
    },
  ].filter((c): c is Chip => Boolean(c));
  const boundLorebooks = bindings?.lorebooks ?? [];

  if (chips.length === 0 && boundLorebooks.length === 0) return null;

  return (
    <div className="flex min-w-0 shrink-0 thin-scrollbar items-center gap-1 overflow-x-auto border-b px-2 py-1">
      {chips.map((chip) => (
        <button
          key={`${chip.icon}:${chip.label}`}
          type="button"
          onClick={() => openSettings(true)}
          className="inline-flex max-w-40 shrink-0 items-center gap-1 truncate rounded-full bg-accent/60 px-1.5 py-0.5 text-[11px] text-muted-foreground transition hover:bg-accent hover:text-foreground"
        >
          <Icon name={chip.icon} className="size-2.5 shrink-0" />
          <span className="truncate">{chip.label}</span>
        </button>
      ))}
      {boundLorebooks.length > 0 && (
        <LorebookSwitches convId={threadId} bindings={boundLorebooks} />
      )}
    </div>
  );
}

// Switches a bound lorebook off for this chat only. The lorebook itself is untouched.
function LorebookSwitches(props: {
  convId: string;
  bindings: { lorebookId: string; isActive: boolean }[];
}) {
  const t = useTranslations();
  const lorebooks = useLorebooksQuery().data;
  const toggle = useToggleChatLorebookMutation();
  const active = props.bindings.filter((b) => b.isActive).length;
  const count = props.bindings.length;
  return (
    <Popover>
      <PopoverTrigger
        render={
          <button
            type="button"
            className="inline-flex max-w-40 shrink-0 items-center gap-1 truncate rounded-full bg-accent/60 px-1.5 py-0.5 text-[11px] text-muted-foreground transition hover:bg-accent hover:text-foreground"
          >
            <Icon name="book-open" className="size-2.5 shrink-0" />
            <span className="truncate">
              {active === count
                ? t("CHAT.ACTIVE_CONFIG.LOREBOOKS", { count })
                : t("CHAT.ACTIVE_CONFIG.LOREBOOKS_ACTIVE", { active, count })}
            </span>
          </button>
        }
      />
      <PopoverContent className="w-64 p-2" align="start">
        <p className="px-1 pb-2 text-xs text-muted-foreground">
          {t("CHAT.ACTIVE_CONFIG.LOREBOOKS_HINT")}
        </p>
        <div className="flex flex-col gap-1">
          {props.bindings.map((b) => (
            <label
              key={b.lorebookId}
              className="flex cursor-pointer items-center justify-between gap-2 rounded-md px-1 py-1 text-sm hover:bg-accent/60"
            >
              <span className="truncate">
                {lorebooks?.find((l) => l.id === b.lorebookId)?.name ??
                  b.lorebookId}
              </span>
              <Switch
                checked={b.isActive}
                onCheckedChange={(on) =>
                  toggle.mutate({
                    convId: props.convId,
                    lorebookId: b.lorebookId,
                    isActive: on,
                  })
                }
              />
            </label>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}

export function ConversationStats(props: { convId?: string }) {
  const t = useTranslations();
  const convQuery = useConversationQuery(props.convId);
  const showTokens = useAtomValue(showStatsTokensAtom);
  const showCost = useAtomValue(showStatsCostAtom);
  const showMessages = useAtomValue(showStatsMessagesAtom);
  const messageCount = useAuiState((s) => s.thread.messages.length);
  const data = convQuery.data;
  if (!props.convId || !data) return null;
  if (data.totalInputTokens <= 0 && data.totalOutputTokens <= 0) return null;
  const renderCost = showCost && data.totalCost > 0;
  const renderMessages = showMessages && messageCount > 0;
  if (!renderCost && !showTokens && !renderMessages) return null;
  return (
    <div className="pointer-events-none flex items-center justify-start gap-2 px-1 pb-1 text-[11px] text-muted-foreground tabular-nums">
      <span className="font-medium text-foreground/60">
        {t("CHAT.CHAT_TOTAL")}
      </span>
      {renderCost && (
        <span className="font-medium text-foreground/70">
          {formatPrice(data.totalCost)}
        </span>
      )}
      {renderMessages && (
        <span>
          {messageCount.toLocaleString()} {t("CHAT.MESSAGES_COUNT")}
        </span>
      )}
      {showTokens && (
        <>
          <span>
            {data.totalInputTokens.toLocaleString()} {t("CHAT.TOKENS_IN")}
          </span>
          <span>
            {data.totalOutputTokens.toLocaleString()} {t("CHAT.TOKENS_OUT")}
          </span>
        </>
      )}
    </div>
  );
}

export function CharacterBackground(props: { convId?: string }) {
  const bindings = useChatBindingsQuery(props.convId);
  const primary = (bindings.data?.characters ?? [])
    .filter((c) => c.isActive)
    .sort((a, b) => a.orderIndex - b.orderIndex)[0];
  const character = useCharacterQuery(primary?.characterId);
  const src = useMediaSrc(character.data?.backgroundMediaId);
  const backgroundPosition = useMediaFocal(character.data?.backgroundMediaId);
  if (!src) return null;
  return (
    <>
      <div
        className="absolute inset-0 -z-10 bg-cover"
        style={{ backgroundImage: `url(${src})`, backgroundPosition }}
      />
      <div className="absolute inset-0 -z-10 bg-background/55" />
      <style>{".aui-thread-root{background-color:transparent}"}</style>
    </>
  );
}

export function NeedsTokenGate() {
  const t = useTranslations();
  const token = useApiKey();

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8">
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted">
        <Icon name="key" className="h-8 w-8 text-muted-foreground" />
      </div>
      <div className="text-center">
        <h2 className="text-lg font-medium text-foreground">
          {t("CHAT.GATE.NEEDS_TOKEN_TITLE")}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {t("CHAT.GATE.NEEDS_TOKEN_DESC")}
        </p>
      </div>
      <Button
        size="sm"
        className="gap-1.5"
        onClick={token.createToken}
        disabled={token.isLoading}
      >
        {token.isLoading ? (
          <Icon name="loader" className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <Icon name="plus" className="h-3.5 w-3.5" />
        )}
        {t("DOCS.GENERATE_API_KEY")}
      </Button>
    </div>
  );
}

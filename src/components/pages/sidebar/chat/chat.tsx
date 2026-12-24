"use client";

import { useQueryState } from "nuqs";
import { SectionBoundary } from "@/components/elements/feedback/section-boundary";
import { ProviderConsentPanel } from "@/components/elements/model/provider-consent-panel";
import { StorageBlockedNotice } from "@/components/ui/assistant-ui/thread";
import { Thread } from "@/components/ui/assistant-ui/thread";
import { useConversationQuery } from "@/hooks/ai/chat-hook";
import { usePricingCatalogQuery } from "@/hooks/models/pricing-hook";
import { useChatGate } from "@/hooks/ui/use-chat-gate";
import { APP_VALUES } from "@/lib/config/constants";
import { chooseChatModelAtom } from "@/store/chat-store";
import { useAuiState } from "@assistant-ui/react";
import { useSetAtom } from "jotai";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { toast } from "sonner";
import {
  ActiveConfigBadge,
  CharacterBackground,
  NeedsTokenGate,
} from "./chat-elements";

type ChatProps = {
  convId?: string;
};

// /chat?model=<id> preselects a model, so a shared link (or the gateway's
// consent error) lands on the right one. Unknown ids are ignored.
function useModelFromUrl() {
  const setChatModel = useSetAtom(chooseChatModelAtom);
  const catalog = usePricingCatalogQuery().data?.models;
  const [requested, setRequested] = useQueryState("model");
  useEffect(() => {
    if (!catalog || !requested) return;
    if (catalog.some((m) => m.model_name === requested))
      setChatModel(requested);
    void setRequested(null);
  }, [catalog, requested, setChatModel, setRequested]);
}

export function Chat(props: ChatProps) {
  const t = useTranslations();
  const locale = useLocale();
  const gate = useChatGate();
  useModelFromUrl();
  const chooseModel = useSetAtom(chooseChatModelAtom);
  const lastUsableModel = useRef<string | null>(null);
  useEffect(() => {
    if (gate.usable) lastUsableModel.current = gate.selectedModel;
  }, [gate.usable, gate.selectedModel]);
  const threadId = useAuiState((s) => s.threadListItem?.remoteId);
  const effectiveId = props.convId ?? threadId;
  const convQuery = useConversationQuery(effectiveId);
  const skipFirstSync = useRef(true);

  useEffect(() => {
    // The runtime survives navigation, so a remount on bare /chat with a live thread
    // must restore the convId into the URL, not skip.
    if (skipFirstSync.current) {
      skipFirstSync.current = false;
      if (!threadId || props.convId) return;
    }
    const url = threadId ? `/${locale}/chat/${threadId}` : `/${locale}/chat`;
    // The transfer dialog loads later and still has to read its code from the hash.
    window.history.replaceState(null, "", url + window.location.hash);
  }, [threadId, locale, props.convId]);

  useEffect(() => {
    const convTitle = convQuery.data?.title;
    document.title = convTitle
      ? t("CHAT.META.TITLE_WITH_NAME", { ...APP_VALUES, title: convTitle })
      : t("CHAT.META.TITLE", APP_VALUES);
  }, [convQuery.data?.title, t]);

  if (gate.needsToken)
    return (
      <div className="chat-shell-reveal flex min-h-0 flex-1 flex-col">
        <NeedsTokenGate />
      </div>
    );

  if (gate.business)
    return (
      <div className="chat-shell-reveal flex min-h-0 flex-1 flex-col items-center justify-center p-8">
        <p className="text-center text-sm text-muted-foreground">
          {t("CONSENT.BUSINESS")}
        </p>
      </div>
    );

  const declineConsent = () => {
    // The last one can be this very model, when a new provider made it need consent.
    const model =
      lastUsableModel.current === gate.selectedModel
        ? gate.consentFreeModel
        : (lastUsableModel.current ?? gate.consentFreeModel);
    if (!model) return;
    chooseModel(model);
    toast.info(t("CONSENT.DECLINED_SWITCHED", { model }));
  };

  if (gate.needsConsent && gate.selectedModel)
    return (
      <div className="chat-shell-reveal flex min-h-0 flex-1 flex-col">
        {/* A lost database outranks the consent question. */}
        <div className="flex justify-center px-4 pt-4 empty:hidden">
          <StorageBlockedNotice />
        </div>
        <ProviderConsentPanel
          model={gate.selectedModel}
          onDecline={gate.consentFreeModel ? declineConsent : undefined}
        />
      </div>
    );

  return (
    <div className="relative isolate flex min-h-0 min-w-0 flex-1 flex-col">
      <CharacterBackground convId={effectiveId} />
      <ActiveConfigBadge />
      <SectionBoundary source="chat.thread">
        <Thread />
      </SectionBoundary>
    </div>
  );
}

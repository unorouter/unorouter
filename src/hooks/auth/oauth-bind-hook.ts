"use client";

import { buildOAuthAuthorizeUrl } from "@/components/pages/auth/oauth-buttons";
import { useStatusQuery } from "@/hooks/ops/status-hook";
import { rpc } from "@/lib/rpc";
import { handleElysia } from "@/lib/utils/base";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { toast } from "sonner";

export function useOAuthBind() {
  const t = useTranslations();
  const statusQuery = useStatusQuery();
  const pendingState = useState<string | null>(null);
  const setPending = pendingState[1];

  // Back from the provider restores this page from bfcache with the buttons still pending.
  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) setPending(null);
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, [setPending]);

  async function bind(provider: string) {
    const status = statusQuery.data;
    if (!status) return;
    setPending(provider);
    try {
      const callbackUrl = `${window.location.origin}/api/auth/account/oauth/callback`;
      const state = handleElysia(
        await rpc.api.auth.account.oauth.state.get({
          query: { provider, redirect: callbackUrl, action: "bind" },
        }),
      );
      const url = buildOAuthAuthorizeUrl(provider, status, state);
      if (!url) throw new Error(`no authorize url for ${provider}`);
      // Stays pending on success so the button cannot fire twice while the page leaves.
      window.location.href = url;
    } catch {
      setPending(null);
      toast.error(t("CONNECT_NUDGE.LINK_FAILED"));
    }
  }

  return { status: statusQuery.data, pending: pendingState[0], bind };
}

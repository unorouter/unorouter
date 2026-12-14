"use client";

import { buildOAuthAuthorizeUrl } from "@/components/pages/auth/oauth-buttons";
import { useStatusQuery } from "@/hooks/ops/status-hook";
import { rpc } from "@/lib/rpc";
import { handleElysia } from "@/lib/utils/base";
import { useState } from "react";

export function useOAuthBind() {
  const statusQuery = useStatusQuery();
  const [pending, setPending] = useState<string | null>(null);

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
      if (url) window.location.href = url;
    } finally {
      setPending(null);
    }
  }

  return { status: statusQuery.data, pending, bind };
}

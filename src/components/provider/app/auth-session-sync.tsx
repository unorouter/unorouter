"use client";

import { AUTH_REDIRECT_COOKIE } from "@/lib/config/constants";
import { queryKeys } from "@/lib/react-query/keys";
import { rpc } from "@/lib/rpc";
import { useQueryClient } from "@tanstack/react-query";
import { deleteCookie } from "cookies-next/client";
import { useEffect } from "react";

export function AuthSessionSync() {
  const qc = useQueryClient();
  useEffect(() => {
    deleteCookie(AUTH_REDIRECT_COOKIE);
    if (qc.getQueryData(queryKeys.sessionRenew()) !== true) return;
    qc.setQueryData(queryKeys.sessionRenew(), false);
    // The response's Set-Cookie carries the renewed token; the body is not needed.
    void rpc.api.auth.account.self.get();
  }, [qc]);
  return null;
}

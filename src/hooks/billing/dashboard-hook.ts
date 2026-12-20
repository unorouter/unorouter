"use client";

import { useApiMutation, useElysiaQuery } from "@/lib/react-query/hooks";
import { handleElysia } from "@/lib/utils/base";

import { queryKeys } from "@/lib/react-query/keys";
import { rpc } from "@/lib/rpc";
import type { EdenQuery } from "@/lib/types/eden";

export function useDashboardQuotaQuery(
  query?: EdenQuery<typeof rpc.api.billing.dashboard.quota>,
  options?: { enabled?: boolean },
) {
  return useElysiaQuery(
    queryKeys.dashboardQuota(query),
    () => rpc.api.billing.dashboard.quota.get({ query }),
    options,
  );
}

export function useDashboardFlowQuery(
  query: EdenQuery<typeof rpc.api.billing.dashboard.flow>,
  options?: { enabled?: boolean },
) {
  return useElysiaQuery(
    queryKeys.dashboardFlow(query),
    () => rpc.api.billing.dashboard.flow.get({ query }),
    options,
  );
}

export function useWrappedQuery(
  query: EdenQuery<typeof rpc.api.billing.dashboard.wrapped>,
) {
  return useElysiaQuery(queryKeys.wrapped(query), () =>
    rpc.api.billing.dashboard.wrapped.get({ query }),
  );
}

// Disabled check-in answers success false, so a failed query means hide the card.
export function useCheckinStatusQuery() {
  return useElysiaQuery(
    queryKeys.checkinStatus(),
    () => rpc.api.billing.dashboard.checkin.get({ query: {} }),
    { retry: false },
  );
}

export function useCheckinMutation() {
  return useApiMutation({
    mutationFn: async (args: { turnstile?: string }) =>
      handleElysia(
        await rpc.api.billing.dashboard.checkin.post(undefined, {
          query: args,
        }),
      ),
    invalidates: [queryKeys.checkinStatus()],
  });
}

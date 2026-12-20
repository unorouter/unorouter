import {
  checkinQuery,
  checkinTurnstileQuery,
  flowQuery,
  flowRow,
  quotaQuery,
  wrappedQuery,
} from "@/lib/api/typebox/dashboard";
import { unwrap } from "@/lib/utils/base";
import {
  doCheckin,
  getCheckinStatus,
  getSelfWrapped,
  getUserFlowQuotaDates,
  getUserQuotaDates,
} from "@/openapi";
import { Elysia, t } from "elysia";
import { deriveUpstream } from "@/server/constants";

export const dashboardRoute = new Elysia({ prefix: "/dashboard" })
  .derive(deriveUpstream)
  .get(
    "/quota",
    async ({ query, upstream }) =>
      unwrap(await getUserQuotaDates(query, upstream)),
    { query: quotaQuery },
  )
  .get(
    "/flow",
    async ({ query, upstream }) => {
      const body = unwrap(await getUserFlowQuotaDates(query, upstream));
      if (!body.success) throw new Error(body.message);
      return body.data ?? [];
    },
    { query: flowQuery, response: t.Array(flowRow) },
  )
  .get(
    "/wrapped",
    async ({ query, upstream }) =>
      unwrap(await getSelfWrapped(query, upstream)),
    { query: wrappedQuery },
  )
  .get(
    "/checkin",
    async ({ query, upstream }) =>
      unwrap(await getCheckinStatus(query, upstream)),
    { query: checkinQuery },
  )
  .post(
    "/checkin",
    async ({ query, upstream }) => unwrap(await doCheckin(query, upstream)),
    { query: checkinTurnstileQuery },
  );

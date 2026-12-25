import { setEdgeSessionCookie } from "@/lib/api/auth";
import {
  APP_VALUES,
  EDGE_SESSION_COOKIE,
  PERSONAL_COOKIES,
  USER_ID_COOKIE,
} from "@/lib/config/constants";
import { env } from "@/lib/config/env";
import { UpstreamError } from "@/lib/custom-fetch";
import { verifyUserId } from "@/lib/utils/session-cookie";
import { serverEnv } from "@/server/env";
import { aiDomainRoute } from "@/server/ai/route";
import { authDomainRoute } from "@/server/auth/route";
import { billingDomainRoute } from "@/server/billing/route";
import { blogDomainRoute } from "@/server/blog/route";
import { modelsDomainRoute } from "@/server/models/route";
import { opsDomainRoute } from "@/server/ops/route";
import { UpstreamImageError } from "@/server/ai/image/upstream";
import { FetchRefusedError } from "@unorouter/safe-fetch";
import { recordServerError } from "@/server/ops/server-error";
import { fromTypes, openapi } from "@elysiajs/openapi";
import { APICallError, RetryError } from "ai";
import { Elysia } from "elysia";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const openapiRefs =
  process.env.NODE_ENV === "production"
    ? (() => {
        try {
          const path = join(
            process.cwd(),
            ".next/.openapi-types/references.json",
          );
          return JSON.parse(readFileSync(path, "utf8"));
        } catch {
          return {};
        }
      })()
    : fromTypes("src/app/api/[[...route]]/route.ts");

const PUBLIC_READ_TTL: { match: (p: string) => boolean; ttl: number }[] = [
  { match: (p) => p.startsWith("/api/models/pricing/"), ttl: 300 },
  { match: (p) => p.startsWith("/api/models/model-status/"), ttl: 45 },
  { match: (p) => p.startsWith("/api/models/perf-metrics"), ttl: 300 },
  { match: (p) => p === "/api/models/rankings", ttl: 300 },
  { match: (p) => p === "/api/blog/stats", ttl: 60 },
];

// Elysia answers these itself. Any other code is the thrown error's own (a refused
// fetch, a Node or Postgres error) and belongs to this process.
const ELYSIA_CODES = new Set<string | number>([
  "NOT_FOUND",
  "PARSE",
  "VALIDATION",
  "INVALID_COOKIE_SIGNATURE",
  "INVALID_FILE_TYPE",
]);

export const app = new Elysia({ prefix: "/api" })
  .use(
    openapi({
      path: "/openapi",
      references: openapiRefs,
      documentation: {
        openapi: "3.1.0",
        info: {
          title: `${APP_VALUES.appName} BFF`,
          version: "1.0.0",
          description: `Backend-for-frontend for ${APP_VALUES.appName}. Pass-through verticals (auth, billing, token, affiliate, logs, pricing, dashboard, stats, settings, badge) proxy the upstream relay. The chat vertical owns local state and streaming logic.`,
          contact: {
            name: APP_VALUES.appName,
            url: env.siteOrigin,
            email: APP_VALUES.supportEmail,
          },
        },
        servers: [{ url: `${env.siteOrigin}/api` }],
        ...{
          "x-service-info": {
            categories: ["ai", "developer-tools"],
            docs: {
              apiReference: `${env.siteOrigin}/api/openapi`,
              homepage: env.siteOrigin,
              llms: `${env.siteOrigin}/llms.txt`,
            },
          },
        },
      },
    }),
  )
  // Anonymous public reads that only mirror upstream catalog/status data. Cloudflare
  // caches on CDN-Cache-Control, so browsers keep revalidating while a flood of the same
  // URL is absorbed at the edge. Upstream prices by the caller's group, so any credential
  // (Authorization or a session cookie) leaves the response uncached.
  .onAfterHandle(({ request, path, set, cookie }) => {
    const ttl = PUBLIC_READ_TTL.find((e) => e.match(path))?.ttl;
    if (ttl === undefined) return;
    if (request.method !== "GET") return;
    if (request.headers.get("authorization")) return;
    if (
      [...PERSONAL_COOKIES, EDGE_SESSION_COOKIE].some(
        (name) => cookie[name]?.value !== undefined,
      )
    )
      return;
    set.headers["cdn-cache-control"] =
      `public, s-maxage=${ttl}, stale-while-revalidate=${ttl * 2}, stale-if-error=86400`;
  })
  // Sessions that predate the edge cookie get it from their next API call.
  .onAfterHandle(async ({ cookie }) => {
    if (!serverEnv.edgeSessionSecret || cookie[EDGE_SESSION_COOKIE].value)
      return;
    const sealed = cookie[USER_ID_COOKIE].value;
    if (typeof sealed !== "string") return;
    const userId = await verifyUserId(sealed);
    if (userId !== null) setEdgeSessionCookie(cookie, userId);
  })
  // Elysia answers a thrown handler error itself, so Next's onRequestError never sees it.
  .onError(async ({ code, error, request, route, set }) => {
    if (typeof code === "number" || ELYSIA_CODES.has(code)) return;
    // Answers from new-api or the gateway pass through with their own status and
    // are logged where they happened; only failures of this process are recorded.
    if (error instanceof UpstreamError || error instanceof UpstreamImageError)
      return;
    if (error instanceof FetchRefusedError) {
      set.status = 422;
      return error.message;
    }
    const call = RetryError.isInstance(error) ? error.lastError : error;
    if (APICallError.isInstance(call)) {
      set.status = call.statusCode === 429 ? 429 : 502;
      return;
    }
    await recordServerError(error, {
      source: "bff",
      route,
      path: new URL(request.url).pathname,
      method: request.method,
    });
  })
  .use(aiDomainRoute)
  .use(authDomainRoute)
  .use(billingDomainRoute)
  .use(blogDomainRoute)
  .use(modelsDomainRoute)
  .use(opsDomainRoute);

export type App = typeof app;

export const GET = app.handle;
export const POST = app.handle;
export const PUT = app.handle;
export const PATCH = app.handle;
export const DELETE = app.handle;

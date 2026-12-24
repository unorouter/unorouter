import type { WebSearchOutcome } from "@/lib/ai/chat/pipeline/deps";
import { GUEST_USER_ID, WEB_SEARCH_TIMEOUT_MS } from "@/lib/config/constants";
import { rec, recArr } from "@/lib/utils/base";
import { dayjs } from "@/lib/utils/format/date";
import { logger } from "@/lib/utils/logger";
import { serverEnv } from "@/server/env";
import { connectRedis } from "@/server/redis";

const MAX_RESULTS = 5;
// Tavily rejects long queries, and a whole roleplay turn makes a poor one.
const MAX_QUERY_CHARS = 400;
// A general search for "today's news" returns months old pages; both providers
// have a news mode with a date window that returns current ones.
const NEWS_QUERY =
  /\b(news|headlines?|today'?s?|tonight|yesterday|this (week|morning)|latest|breaking|current events?)\b/i;
const NEWS_DAYS = 3;
const EXA_TEXT_CHARS = 1000;
// Out of credit or revoked keys rest a day, rate limited ones a minute. Exa
// also answers 403 for a single refused query, so a 403 only counts as a limit
// when its body says so.
const LIMIT_STATUSES = new Set([401, 402, 432, 433]);
const LIMIT_BODY =
  /credit|quota|balance|billing|limit|plan|expired|invalid api key/i;
// Exa's tag for a query it refuses as sexualizing minors. Every retry counts as
// another violation and enough of them revoke the account.
const REFUSED_TAG = "PROHIBITED_CONTENT";
const BLOCKED_TAG = "TEAM_BLOCKED";
const LIMIT_PARK_MS = 24 * 60 * 60 * 1000;
const RATE_PARK_MS = 60_000;
// Set when every key of every pool is out; renamed from the single-key flag so
// a flag left by the old Tavily-only build cannot hold the new pool back.
const QUOTA_SPENT_KEY = "uno:web-search:pool-spent";
// Search comes back within this time after a quota resets.
const QUOTA_RETRY_SECONDS = 60 * 60;

type Provider = "exa" | "tavily";
type SearchKey = { provider: Provider; key: string };

type SearchResult = { title: string; url: string; content: string };
type SearchResponse = { query: string; results: SearchResult[] };

const parked = new Map<string, { until: number; limit: boolean }>();
let current = 0;
let redis: ReturnType<typeof connectRedis> | undefined;
let quotaSpentUntil = 0;

export async function isWebSearchQuotaSpent(): Promise<boolean> {
  if (Date.now() < quotaSpentUntil) return true;
  redis ??= connectRedis({ offlineQueue: false });
  const spent = await redis?.exists(QUOTA_SPENT_KEY).catch(() => 0);
  return spent === 1;
}

async function markQuotaSpent(): Promise<void> {
  quotaSpentUntil = Date.now() + QUOTA_RETRY_SECONDS * 1000;
  redis ??= connectRedis({ offlineQueue: false });
  await redis
    ?.set(QUOTA_SPENT_KEY, "1", "EX", QUOTA_RETRY_SECONDS)
    .catch(() => null);
}

function pool(value: string | undefined): string[] {
  return (value ?? "")
    .split(",")
    .map((k) => k.trim())
    .filter(Boolean);
}

// Exa first: its news results are current where Tavily's are often days old.
function searchKeys(): SearchKey[] {
  return [
    ...pool(serverEnv.exaApiKeys).map((key) => ({
      provider: "exa" as const,
      key,
    })),
    ...pool(serverEnv.tavilyApiKey).map((key) => ({
      provider: "tavily" as const,
      key,
    })),
  ];
}

function buildRequest(k: SearchKey, query: string): [string, RequestInit] {
  const news = NEWS_QUERY.test(query);
  const signal = AbortSignal.timeout(WEB_SEARCH_TIMEOUT_MS);
  if (k.provider === "exa") {
    return [
      "https://api.exa.ai/search",
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-api-key": k.key },
        signal,
        body: JSON.stringify({
          query,
          type: "auto",
          numResults: MAX_RESULTS,
          contents: { text: { maxCharacters: EXA_TEXT_CHARS } },
          ...(news
            ? {
                category: "news",
                startPublishedDate: dayjs()
                  .subtract(NEWS_DAYS, "day")
                  .toISOString(),
              }
            : {}),
        }),
      },
    ];
  }
  return [
    "https://api.tavily.com/search",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal,
      body: JSON.stringify({
        api_key: k.key,
        query,
        max_results: MAX_RESULTS,
        include_answer: false,
        ...(news ? { topic: "news", days: NEWS_DAYS } : {}),
      }),
    },
  ];
}

function parseResults(provider: Provider, data: unknown): SearchResult[] {
  return recArr(rec(data)?.results)
    .slice(0, MAX_RESULTS)
    .map((r) => {
      const text = provider === "exa" ? r.text : r.content;
      const published =
        typeof r.publishedDate === "string" ? r.publishedDate.slice(0, 10) : "";
      return {
        title: typeof r.title === "string" ? r.title : "",
        url: typeof r.url === "string" ? r.url : "",
        content: `${published ? `Published ${published}. ` : ""}${typeof text === "string" ? text : ""}`,
      };
    });
}

// Stays on the key that last worked and moves on only when it hits a limit.
async function search(
  userId: number,
  query: string,
): Promise<SearchResponse | null> {
  const keys = searchKeys();
  for (let i = 0; i < keys.length; i++) {
    const index = (current + i) % keys.length;
    const k = keys[index];
    if (!k || (parked.get(k.key)?.until ?? 0) > Date.now()) continue;
    const tag = { provider: k.provider, key: k.key.slice(-4) };
    try {
      const res = await fetch(...buildRequest(k, query));
      if (res.ok) {
        current = index;
        return { query, results: parseResults(k.provider, await res.json()) };
      }
      const text = await res.text().catch(() => "");
      if (res.status === 403 && text.includes(REFUSED_TAG)) {
        logger.warn("Web search query refused as prohibited content", {
          context: "web-search",
          ...tag,
          userId,
        });
        return null;
      }
      const body = text.slice(0, 200);
      const limitHit =
        LIMIT_STATUSES.has(res.status) ||
        (res.status === 403 &&
          (text.includes(BLOCKED_TAG) || LIMIT_BODY.test(body)));
      if (res.status === 429 || limitHit) {
        const limit = limitHit;
        parked.set(k.key, {
          until: Date.now() + (limit ? LIMIT_PARK_MS : RATE_PARK_MS),
          limit,
        });
        logger.warn("Web search key hit its limit, rotating", {
          context: "web-search",
          ...tag,
          status: res.status,
          body,
        });
        continue;
      }
      logger.warn("Web search request failed", {
        context: "web-search",
        ...tag,
        status: res.status,
        body,
      });
    } catch (err) {
      logger.warn("Web search failed", {
        context: "web-search",
        ...tag,
        error: String(err),
      });
    }
  }
  const now = Date.now();
  const allSpent = keys.every((k) => {
    const p = parked.get(k.key);
    return p !== undefined && p.limit && p.until > now;
  });
  if (keys.length > 0 && allSpent) await markQuotaSpent();
  return null;
}

export async function resolveWebSearch(
  userId: number,
  text: string,
): Promise<WebSearchOutcome> {
  if (userId === GUEST_USER_ID || !text || searchKeys().length === 0)
    return { block: null, quotaSpent: false };
  if (await isWebSearchQuotaSpent()) return { block: null, quotaSpent: true };
  const result = await search(userId, text.trim().slice(0, MAX_QUERY_CHARS));
  if (!result || result.results.length === 0)
    return { block: null, quotaSpent: await isWebSearchQuotaSpent() };
  return { block: formatSearchContext(result), quotaSpent: false };
}

function formatSearchContext(search: SearchResponse): string {
  const entries = search.results
    .map((r, i) => `[${i + 1}] ${r.title}\nURL: ${r.url}\n${r.content}`)
    .join("\n\n");

  return [
    `Web search is on for this chat. Today is ${dayjs().format("dddd, MMMM D, YYYY")}. The results below were fetched live for the user's latest message, so you do have current web information.`,
    "Use them for an accurate, up-to-date answer and cite the URLs you rely on.",
    "If the user asks whether you can search the web, say yes: their message is searched before you answer.",
    "",
    `Search query: "${search.query}"`,
    "",
    entries,
  ].join("\n");
}

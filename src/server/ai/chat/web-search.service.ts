import type { WebSearchOutcome } from "@/lib/ai/chat/pipeline/deps";
import { GUEST_USER_ID, TAVILY_TIMEOUT_MS } from "@/lib/config/constants";
import { dayjs } from "@/lib/utils/format/date";
import { logger } from "@/lib/utils/logger";
import { serverEnv } from "@/server/env";
import { connectRedis } from "@/server/redis";

const MAX_RESULTS = 5;
// Tavily rejects long queries, and a whole roleplay turn makes a poor one.
const MAX_QUERY_CHARS = 400;
// A general search for "today's news" returns months old pages; Tavily's news
// topic with a day window returns current ones.
const NEWS_QUERY =
  /\b(news|headlines?|today'?s?|tonight|yesterday|this (week|morning)|latest|breaking|current events?)\b/i;
const NEWS_DAYS = 3;
// Tavily answers these once the plan's monthly searches are spent.
const QUOTA_SPENT_STATUSES = [432, 433];
const QUOTA_SPENT_KEY = "uno:web-search:quota-spent";
// Search comes back within this time after the quota resets.
const QUOTA_RETRY_SECONDS = 60 * 60;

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

type TavilyResult = {
  title: string;
  url: string;
  content: string;
};

type TavilySearchResponse = {
  query: string;
  results: TavilyResult[];
};

async function searchTavily(
  query: string,
): Promise<TavilySearchResponse | null> {
  const apiKey = serverEnv.tavilyApiKey;
  if (!apiKey) return null;

  try {
    const res = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(TAVILY_TIMEOUT_MS),
      body: JSON.stringify({
        api_key: apiKey,
        query,
        max_results: MAX_RESULTS,
        include_answer: false,
        ...(NEWS_QUERY.test(query) ? { topic: "news", days: NEWS_DAYS } : {}),
      }),
    });

    if (!res.ok) {
      if (QUOTA_SPENT_STATUSES.includes(res.status)) await markQuotaSpent();
      logger.warn("Tavily search request failed", {
        context: "tavily.search",
        status: res.status,
        query: query.slice(0, 100),
      });
      return null;
    }

    const data = await res.json();
    return {
      query: data.query ?? query,
      results: (data.results ?? [])
        .slice(0, MAX_RESULTS)
        .map((r: { title?: string; url?: string; content?: string }) => ({
          title: r.title ?? "",
          url: r.url ?? "",
          content: r.content ?? "",
        })),
    };
  } catch (err) {
    logger.warn("Tavily search failed", {
      context: "tavily.search",
      error: String(err),
    });
    return null;
  }
}

export async function resolveWebSearch(
  userId: number,
  text: string,
): Promise<WebSearchOutcome> {
  if (userId === GUEST_USER_ID || !text || !serverEnv.tavilyApiKey)
    return { block: null, quotaSpent: false };
  if (await isWebSearchQuotaSpent()) return { block: null, quotaSpent: true };
  const result = await searchTavily(text.trim().slice(0, MAX_QUERY_CHARS));
  if (!result || result.results.length === 0)
    return { block: null, quotaSpent: await isWebSearchQuotaSpent() };
  return { block: formatSearchContext(result), quotaSpent: false };
}

function formatSearchContext(search: TavilySearchResponse): string {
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

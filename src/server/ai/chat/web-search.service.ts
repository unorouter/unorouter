import { freeModelRace } from "@/lib/ai/chat/free-model-race";
import {
  GUEST_USER_ID,
  TAVILY_TIMEOUT_MS,
  WEB_SEARCH_CLASSIFIER_SYSTEM_PROMPT,
} from "@/lib/config/constants";
import { logger } from "@/lib/utils/logger";
import { serverFreeModelRaceDeps } from "@/server/ai/chat/free-model-race.service";
import { serverEnv } from "@/server/env";

const MAX_RESULTS = 5;
// The free classifiers reason before answering and take 2 to 4 s.
const CLASSIFY_TIMEOUT_MS = 8_000;
// Tavily rejects long queries, and a whole roleplay turn makes a poor one.
const MAX_QUERY_CHARS = 400;

type TavilyResult = {
  title: string;
  url: string;
  content: string;
};

type TavilySearchResponse = {
  query: string;
  results: TavilyResult[];
};

async function needsWebSearch(
  apiKey: string,
  userText: string,
): Promise<boolean> {
  try {
    const result = await freeModelRace({
      ...serverFreeModelRaceDeps(apiKey),
      systemPrompt: WEB_SEARCH_CLASSIFIER_SYSTEM_PROMPT,
      prompt: userText,
      maxOutputTokens: 3,
      abortSignal: AbortSignal.timeout(CLASSIFY_TIMEOUT_MS),
    });
    return result.text.trim().toLowerCase().startsWith("yes");
  } catch (err) {
    // The user switched search on, so a classifier outage must not silently
    // turn it off.
    logger.warn("Web search classification failed, searching anyway", {
      context: "tavily.classify",
      error: String(err),
    });
    return true;
  }
}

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
      }),
    });

    if (!res.ok) {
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
  apiKey: string,
  userId: number,
  text: string,
): Promise<string | null> {
  if (userId === GUEST_USER_ID) return null;
  // Key check first: the classifier is an upstream LLM call, wasted when the
  // search it gates cannot run.
  if (!text || !serverEnv.tavilyApiKey) return null;
  if (!(await needsWebSearch(apiKey, text))) return null;
  const result = await searchTavily(text.trim().slice(0, MAX_QUERY_CHARS));
  if (!result || result.results.length === 0) return null;
  return formatSearchContext(result);
}

function formatSearchContext(search: TavilySearchResponse): string {
  const entries = search.results
    .map((r, i) => `[${i + 1}] ${r.title}\nURL: ${r.url}\n${r.content}`)
    .join("\n\n");

  return [
    "Web search is on for this chat. The results below were fetched live for the user's latest message, so you do have current web information.",
    "Use them for an accurate, up-to-date answer and cite the URLs you rely on.",
    "If the user asks whether you can search the web, say yes: their message is searched before you answer.",
    "",
    `Search query: "${search.query}"`,
    "",
    entries,
  ].join("\n");
}

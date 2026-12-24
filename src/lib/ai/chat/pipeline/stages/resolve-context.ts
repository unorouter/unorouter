import { GUEST_USER_ID } from "@/lib/config/constants";
import type { LoadedConvContext } from "@/lib/types";
import type { AssemblerDeps } from "../deps";
import { extractLastUserText, type StreamMessages } from "../transforms";

type ResolvedContext = {
  convCtx: LoadedConvContext | null;
  searchSystemMessage: string | undefined;
  webSearch: "used" | "empty" | "spent" | null;
};

// Without it a model asked whether it can search says no, since it only ever
// sees its tools.
const SEARCH_EMPTY_NOTE =
  "Web search is on for this chat, but the search for the user's latest message returned nothing. Say so if the user expected current information.";
const SEARCH_SPENT_NOTE =
  "Web search is on for this chat but unavailable right now, so nothing was searched. Say so if the user expected current information.";

export async function resolveContext(
  apiKey: string,
  body: {
    convId?: string | null;
    chatContext?: LoadedConvContext;
    webSearch?: boolean;
    messages: StreamMessages;
  },
  userId: number,
  deps: AssemblerDeps,
): Promise<ResolvedContext> {
  const convCtx = body.chatContext ?? null;

  // Roleplay lines make useless searches, and the provider refuses many of them.
  const effectiveWebSearch =
    userId !== GUEST_USER_ID &&
    !convCtx?.boundCharacters.length &&
    (body.webSearch ?? convCtx?.settings.webSearchEnabled ?? false);

  if (!effectiveWebSearch || !deps.webSearch)
    return { convCtx, searchSystemMessage: undefined, webSearch: null };
  const search = await deps.webSearch({
    apiKey,
    lastUserText: extractLastUserText(body.messages),
    settings: convCtx?.settings,
  });
  if (search.block)
    return {
      convCtx,
      searchSystemMessage: search.block,
      webSearch: "used",
    };
  return {
    convCtx,
    searchSystemMessage: search.quotaSpent
      ? SEARCH_SPENT_NOTE
      : SEARCH_EMPTY_NOTE,
    webSearch: search.quotaSpent ? "spent" : "empty",
  };
}

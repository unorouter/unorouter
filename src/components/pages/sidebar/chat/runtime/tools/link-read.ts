"use client";

import type { ChatUIMessage } from "@/lib/types";
import type { LinkReadData } from "@/lib/validation/chat";
import { extractLinks, linkBlock } from "@/lib/ai/chat/pipeline/link-read";
import { textOf } from "@/lib/ai/chat/pipeline/transforms";
import { GUEST_USER_ID, msg } from "@/lib/config/constants";
import { rpc } from "@/lib/rpc";
import { handleElysia } from "@/lib/utils/base";
import { extractErrorDetail } from "@/lib/utils/client";
import { authUserId } from "@/hooks/auth/auth-hook";
import { chatStore, chatToolsAtom, setLiveMessages } from "@/store/chat-store";
import { fetchPageTool } from "./fetch-page";

async function readLink(url: string): Promise<LinkReadData> {
  try {
    const page = handleElysia(
      await rpc.api.ai.chat.tools["fetch-page"].post({ url }),
    );
    if (!page.content.trim())
      return {
        url,
        title: page.title,
        ok: false,
        chars: 0,
        totalChars: 0,
        error: msg("CHAT.LINK_READ.EMPTY"),
      };
    return {
      url,
      title: page.title,
      ok: true,
      chars: page.content.length,
      totalChars: page.totalChars,
      content: page.content,
    };
  } catch (e) {
    return {
      url,
      title: null,
      ok: false,
      chars: 0,
      totalChars: 0,
      error: extractErrorDetail(e).message,
    };
  }
}

// Read here rather than left to the model, so the user sees whether each link
// made it into the prompt. Only a fresh send: a regenerate reuses the stored
// reads, and a stored user row is never rewritten.
export async function readMessageLinks(
  messages: ChatUIMessage[],
  trigger: string,
  convId: string | null,
): Promise<ChatUIMessage[]> {
  const last = messages.at(-1);
  if (
    trigger !== "submit-message" ||
    last?.role !== "user" ||
    !chatStore.get(chatToolsAtom).includes(fetchPageTool.name) ||
    authUserId() === GUEST_USER_ID ||
    last.parts.some((p) => p.type === "data-link")
  )
    return messages;
  const urls = extractLinks(textOf(last.parts));
  if (urls.length === 0) return messages;

  const reads = await Promise.all(urls.map(readLink));
  const parts: ChatUIMessage["parts"] = [
    ...last.parts,
    ...reads.map((data) => ({ type: "data-link" as const, data })),
  ];
  setLiveMessages(
    (msgs) => msgs.map((m) => (m.id === last.id ? { ...m, parts } : m)),
    convId ?? undefined,
  );
  return [...messages.slice(0, -1), { ...last, parts }];
}

// One read per URL per page load, failures included: these links go out with
// every turn, and imported cards are full of image links that never read.
const contextReads = new Map<string, Promise<LinkReadData>>();
const IMAGE_URL = /\.(png|jpe?g|gif|webp|avif|svg)(\?|#|$)/i;

export async function readContextLinks(text: string): Promise<string> {
  if (
    !chatStore.get(chatToolsAtom).includes(fetchPageTool.name) ||
    authUserId() === GUEST_USER_ID
  )
    return text;
  const urls = extractLinks(text).filter((u) => !IMAGE_URL.test(u));
  if (urls.length === 0) return text;
  const reads = await Promise.all(
    urls.map((url) => {
      const read = contextReads.get(url) ?? readLink(url);
      contextReads.set(url, read);
      return read;
    }),
  );
  const pages = reads.filter((d) => d.ok).map(linkBlock);
  return pages.length > 0 ? [text, ...pages].join("\n\n") : text;
}

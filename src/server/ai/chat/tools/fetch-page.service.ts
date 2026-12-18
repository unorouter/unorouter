import { msg } from "@/lib/config/constants";
import { safeFetchFollow } from "@/lib/config/safe-fetch";
import { FetchRefusedError } from "@unorouter/safe-fetch";
import { extractPdfText } from "@/lib/ai/chat/pipeline/pdf-extract";
import type { FetchPageBody } from "@/lib/validation/chat";
import { rec, safeJsonParse } from "@/lib/utils/base";

const MAX_HTML_BYTES = 3 * 1024 * 1024;
const MAX_PDF_BYTES = 15 * 1024 * 1024;
const PAGE_CHARS = 40_000;
const TEXT_TYPES =
  /^(text\/html|application\/xhtml\+xml|text\/plain|text\/markdown)/;
const USER_AGENT = "UnoRouterBot/1.0 (+https://unorouter.com)";

// Wiki navigation, not article text. Its links are what a model crawled from one
// linked article into a dozen related ones.
const WIKI_BOILERPLATE =
  ".navbox, [class*='navbox'], .toc, #toc, .mw-editsection, .reference, .mw-references-wrap, .references, .noprint, .printfooter, .catlinks";

function stripWikiBoilerplate(
  parseHTML: typeof import("linkedom").parseHTML,
  html: string,
): string {
  const { document } = parseHTML(
    `<!doctype html><html><body>${html}</body></html>`,
  );
  for (const el of document.querySelectorAll(WIKI_BOILERPLATE)) el.remove();
  return document.body?.innerHTML ?? html;
}

async function htmlToMarkdown(
  html: string,
  url: string,
  opts: { wiki?: boolean } = {},
) {
  const [{ parseHTML }, { Readability }, { default: TurndownService }] =
    await Promise.all([
      import("linkedom"),
      import("@mozilla/readability"),
      import("turndown"),
    ]);
  const source = opts.wiki ? stripWikiBoilerplate(parseHTML, html) : html;
  // Readability rewrites the document it reads, so the fallback parses afresh.
  const article = (() => {
    try {
      return new Readability(parseHTML(source).document).parse();
    } catch {
      return null;
    }
  })();
  const { document } = parseHTML(source);
  const title = document.title?.trim() || null;
  let body = article?.content ?? null;
  if (!body) {
    for (const el of document.querySelectorAll(
      "script, style, noscript, nav, footer, aside, svg",
    ))
      el.remove();
    body = document.body?.innerHTML || source;
  }
  const turndown = new TurndownService({
    headingStyle: "atx",
    codeBlockStyle: "fenced",
  });
  turndown.remove(["script", "style", "noscript"]);
  // Lazy-load placeholders carry a data URL and no content.
  turndown.addRule("dataImage", {
    filter: (node) =>
      node.nodeName === "IMG" &&
      (node.getAttribute("src") ?? "").startsWith("data:"),
    replacement: () => "",
  });
  if (opts.wiki)
    turndown.addRule("plainLink", {
      filter: "a",
      replacement: (content) => content,
    });
  return {
    title: article?.title?.trim() || title,
    markdown: turndown.turndown(body).trim(),
    base: url,
  };
}

// Fandom puts every article behind a Cloudflare challenge that answers a server
// 403, while its MediaWiki API stays open and returns the same article.
function fandomApiUrl(url: string): string | null {
  const u = URL.parse(url);
  if (!u?.hostname.endsWith(".fandom.com") || !u.pathname.startsWith("/wiki/"))
    return null;
  const page = decodeURIComponent(u.pathname.slice("/wiki/".length));
  if (!page) return null;
  const params = new URLSearchParams({
    action: "parse",
    page,
    prop: "text|displaytitle",
    format: "json",
    formatversion: "2",
    redirects: "1",
  });
  return `${u.origin}/api.php?${params}`;
}

async function fetchFandom(apiUrl: string, url: string) {
  const res = await safeFetchFollow(apiUrl, {
    headers: { "user-agent": USER_AGENT, accept: "application/json" },
    maxBytes: MAX_HTML_BYTES,
  });
  const parsed = rec(
    rec(safeJsonParse<unknown>(res.buffer.toString("utf8"), null))?.parse,
  );
  if (res.status >= 400 || typeof parsed?.text !== "string")
    throw new FetchRefusedError(msg("ERRORS.UPSTREAM_FETCH_FAILED"));
  const page = await htmlToMarkdown(parsed.text, url, { wiki: true });
  const title =
    typeof parsed.title === "string" ? parsed.title : (page.title ?? null);
  return { title, text: page.markdown };
}

export async function fetchPage(body: FetchPageBody) {
  const fandom = fandomApiUrl(body.url);
  if (fandom) {
    const page = await fetchFandom(fandom, body.url);
    return slicePage(body, body.url, page.title, page.text);
  }
  const res = await safeFetchFollow(body.url, {
    headers: {
      "user-agent": USER_AGENT,
      accept: "text/html,application/xhtml+xml,text/plain,application/pdf",
    },
    maxBytes: MAX_PDF_BYTES,
  });
  if (res.status >= 400)
    throw new FetchRefusedError(msg("ERRORS.UPSTREAM_FETCH_FAILED"));
  const type = (res.contentType ?? "").toLowerCase();
  const isPdf =
    type.startsWith("application/pdf") ||
    res.buffer.subarray(0, 5).toString("latin1") === "%PDF-";

  let title: string | null = null;
  let text: string;
  if (isPdf) {
    text = (await extractPdfText(new Uint8Array(res.buffer))) ?? "";
  } else if (TEXT_TYPES.test(type) || !type) {
    if (res.buffer.byteLength > MAX_HTML_BYTES)
      throw new FetchRefusedError(msg("ERRORS.RESPONSE_TOO_LARGE"));
    const raw = res.buffer.toString("utf8");
    if (type.startsWith("text/plain") || type.startsWith("text/markdown")) {
      text = raw;
    } else {
      const page = await htmlToMarkdown(raw, res.finalUrl);
      title = page.title;
      text = page.markdown;
    }
  } else {
    throw new FetchRefusedError(msg("ERRORS.UNSUPPORTED_CONTENT"));
  }

  return slicePage(body, res.finalUrl, title, text);
}

function slicePage(
  body: FetchPageBody,
  url: string,
  title: string | null,
  text: string,
) {
  const start = Math.min(body.start ?? 0, text.length);
  const slice = text.slice(start, start + PAGE_CHARS);
  return {
    url,
    title,
    totalChars: text.length,
    start,
    truncated: start + slice.length < text.length,
    content: slice,
  };
}

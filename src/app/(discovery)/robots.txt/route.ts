import { pathnames, privateRoutes, routing } from "@/i18n/routing";
import { env } from "@/lib/config/env";
import type { Locale } from "next-intl";

function localizedPath(
  route: keyof typeof pathnames,
  locale: Locale,
  isDynamic: boolean,
): string {
  const config: string | Record<string, string | undefined> = pathnames[route];
  const localized =
    typeof config === "string" ? config : (config[locale] ?? route);
  const bracketAt = localized.indexOf("/[");
  const parent = bracketAt === -1 ? localized : localized.slice(0, bracketAt);
  return `/${locale}${parent}${isDynamic ? "/" : ""}`;
}

// Crawlers request non-ASCII paths percent-encoded, so list both spellings.
function addPath(set: Set<string>, path: string) {
  set.add(path);
  set.add(encodeURI(path));
}

function buildDisallowList(): string[] {
  // /*_rsc=: Googlebot executes Next's Link prefetches while rendering and each
  // fetch counts as a crawl. They were 72% of all crawl requests in Search
  // Console, starving HTML discovery, and the pages are server-rendered anyway.
  // /*[ and /*%5B: the client bundles carry route templates like "/blog/[slug]"
  // as strings, Googlebot crawls them, and they were 404s in Search Console.
  const disallow = new Set<string>(["/api/", "/*_rsc=", "/*[", "/*%5B"]);
  for (const route of privateRoutes.static) {
    for (const locale of routing.locales) {
      const path = localizedPath(route, locale, false);
      addPath(disallow, `${path}$`);
      addPath(disallow, `${path}/`);
      addPath(disallow, `${path}?`);
    }
  }
  for (const route of privateRoutes.dynamicParents) {
    for (const locale of routing.locales) {
      addPath(disallow, localizedPath(route, locale, true));
    }
  }
  for (const locale of routing.locales) {
    // Filter and search states of the index, its canonical is the bare URL.
    addPath(disallow, `${localizedPath("/models", locale, false)}?`);
  }
  return Array.from(disallow).sort();
}

function buildAllowList(): string[] {
  // og:image and Product.image are served from the badge route under /api/.
  const allow = new Set<string>(["/api/ops/badge/"]);
  for (const route of privateRoutes.publicChildren) {
    for (const locale of routing.locales) {
      addPath(allow, localizedPath(route, locale, false));
    }
  }
  return Array.from(allow).sort();
}

// Named explicitly so GEO visibility never depends on a CDN default flipping to
// block-AI. They share the generic group: a crawler obeys only its most specific
// group, so a separate "Allow: /" group would drop every Disallow for them.
const AI_CRAWLERS = [
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "ClaudeBot",
  "PerplexityBot",
  "Google-Extended",
  "Applebot-Extended",
];

// Rendered per request: the prerendered build of this route is missing from the
// image (MODULE_NOT_FOUND, 500), and a 5xx robots.txt makes Google stop crawling.
export const dynamic = "force-dynamic";

export function GET() {
  const disallow = buildDisallowList();
  const allow = buildAllowList();
  const lines: string[] = [
    ...AI_CRAWLERS.map((bot) => `User-Agent: ${bot}`),
    "User-Agent: *",
    "Content-Signal: search=yes, ai-train=yes, ai-input=yes",
    "Allow: /",
    ...allow.map((path) => `Allow: ${path}`),
    ...disallow.map((path) => `Disallow: ${path}`),
    "",
    `Sitemap: ${env.siteOrigin}/sitemap.xml`,
    "",
  ];
  return new Response(lines.join("\n"), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}

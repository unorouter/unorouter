import createMiddleware from "next-intl/middleware";
import { NextRequest } from "next/server";
import { matchPathname } from "./i18n/match-pathname";
import { pathnames, routing } from "./i18n/routing";
import { PERSONAL_COOKIES, SERVER_URL_KEY } from "./lib/config/constants";

// Cloudflare serves stale only when the origin allows it; Next keeps a header set here.
function isAnonymousDocument(request: NextRequest): boolean {
  if (request.method !== "GET") return false;
  if (PERSONAL_COOKIES.some((name) => request.cookies.has(name))) return false;
  // Next strips the RSC header and _rsc param before middleware; flight fetches never ask for HTML.
  return request.headers.get("accept")?.includes("text/html") ?? false;
}

const DAY_ROUTES = new Set<keyof typeof pathnames>([
  "/discord",
  "/privacy",
  "/terms",
  "/refund",
  "/aup",
  "/impressum",
]);
const HOUR_ROUTES = new Set<keyof typeof pathnames>([
  "/",
  "/compare",
  "/compare/[...slugs]",
]);
// Vendor pages share /models/[...slug] with model pages, so they take the shorter time.
const FIVE_MINUTE_ROUTES = new Set<keyof typeof pathnames>([
  "/models",
  "/models/[...slug]",
  "/pricing",
  "/rankings",
  "/ai-api-model-tester",
  "/ai-api-model-tester/rankings",
  "/ai-api-model-tester/rankings/[host]",
  "/ai-api-model-tester/rankings/[host]/[model]",
]);

function routeOf(request: NextRequest): keyof typeof pathnames | null {
  // next.config rewrites every page of the status host to the status page after this runs.
  if (request.headers.get("host")?.startsWith("status.")) return "/status";
  const locale = routing.locales.find(
    (l) => request.nextUrl.pathname.split("/")[1] === l,
  );
  if (!locale) return null;
  // Translated slugs arrive percent encoded, the pathnames config holds them raw.
  let path: string;
  try {
    path = decodeURI(request.nextUrl.pathname);
  } catch {
    return null;
  }
  return matchPathname(path, locale)?.pathname ?? null;
}

function edgeSeconds(route: keyof typeof pathnames | null): number | null {
  if (!route) return null;
  if (route === "/status") return 60;
  if (FIVE_MINUTE_ROUTES.has(route)) return 300;
  if (HOUR_ROUTES.has(route)) return 3600;
  if (
    DAY_ROUTES.has(route) ||
    route === "/blog" ||
    route.startsWith("/blog/") ||
    route === "/docs" ||
    route.startsWith("/docs/")
  ) {
    return 86400;
  }
  return null;
}

const intlMiddleware = createMiddleware(routing);

// Pages only take these; a PUT flood rendered /en/rankings until both pods OOMed (2026-12-06),
// and POST renders a dynamic page the same way. The site has no server actions.
const PAGE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export default function proxy(request: NextRequest) {
  if (!PAGE_METHODS.has(request.method)) {
    return new Response(null, {
      status: 405,
      headers: { Allow: "GET, HEAD, OPTIONS" },
    });
  }
  request.headers.set(SERVER_URL_KEY, request.url);
  const response = intlMiddleware(request);
  if (response.status === 200 && isAnonymousDocument(request)) {
    response.headers.set(
      "Cache-Control",
      "public, max-age=0, stale-while-revalidate=600, stale-if-error=86400",
    );
    // Edge only. The one HTML cache rule respects it, so a page without a time is never stored.
    const seconds = edgeSeconds(routeOf(request));
    response.headers.set(
      "CDN-Cache-Control",
      seconds
        ? `public, max-age=${seconds}, stale-while-revalidate=${seconds}, stale-if-error=86400`
        : "no-store",
    );
  }
  return response;
}

// Omitting .js is deliberate: an excluded chunk gets locale-rewritten and 404s.
export const config = {
  matcher: [
    "/((?!trpc|_vercel|ingest|listed-on|_next/|api/|sqlocal/|sw-worker/|\\.well-known|openapi\\.json|.*\\.(?:ico|png|jpg|jpeg|svg|webp|avif|gif|css|map|txt|xml|json|woff|woff2|ttf|otf|eot|mp4|webm|pdf|lua)).*)",
  ],
};

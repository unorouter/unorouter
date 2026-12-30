import { withSerwist } from "@serwist/turbopack";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { join } from "node:path";
import { LOCALES } from "./src/lib/config/constants";

const localePattern = `/:locale(${LOCALES.join("|")})`;

// Every frame of ours is inline. A sandboxed one cannot send a request, but without this
// it can navigate itself to any website with the chat in the address.
// The Turnstile captcha on login and signup is the one outside frame.
const FRAME_SRC = "frame-src 'self' https://challenges.cloudflare.com";

const statusHost = [{ type: "host", value: "status\\..*" }] as const;

const nextConfig: NextConfig = {
  // scripts/compile-server.ts turns this into the server binary.
  output: "standalone",
  adapterPath: join(process.cwd(), "scripts/next-adapter.mjs"),
  // Skew protection, a navigation across deploys becomes a full reload.
  deploymentId: process.env.NEXT_DEPLOYMENT_ID,
  // Turbopack reuses plain chunk names across builds with different bytes, so
  // assets go to content hashed /_next/static/immutable/ instead of a ?dpl= stamp.
  supportsImmutableAssets: true,
  // Kept out of the served assets by the patched adapter, uploaded to GlitchTip.
  productionBrowserSourceMaps: true,
  // CI typechecks separately; inside next build it cost ~2.5 min per deploy.
  typescript: { ignoreBuildErrors: true },
  env: {
    NEXT_PUBLIC_BUILD_DATE: new Date().toISOString().slice(0, 10),
  },
  turbopack: {
    // GlitchTip matches stacks to source maps by these ids.
    debugIds: true,
    resolveAlias: {
      // wasmoon probes node builtins; browser bundles get an empty stub.
      module: { browser: "./src/lib/empty-module.ts" },
      // Unresolvable runtime worker URL; only installOpfsSAHPoolVfs is used.
      "./sqlite3-worker1.mjs": { browser: "./src/lib/empty-module.ts" },
      // Browser only; bun compile rejects the 200k entry array literals in the server copies.
      "gpt-tokenizer/encoding/o200k_base": {
        browser: "./node_modules/gpt-tokenizer/esm/encoding/o200k_base.js",
        default: "./src/lib/empty-module.ts",
      },
      "gpt-tokenizer/encoding/cl100k_base": {
        browser: "./node_modules/gpt-tokenizer/esm/encoding/cl100k_base.js",
        default: "./src/lib/empty-module.ts",
      },
    },
  },
  serverExternalPackages: ["wasmoon", "sharp", "unpdf", "@takumi-rs/core"],
  transpilePackages: ["@unorouter/safe-fetch"],
  // The SW route bundles with esbuild at request time, which the tracer misses.
  outputFileTracingIncludes: {
    // Bun loads the CommonJS build, the tracer only sees the ES one.
    "/api/**": [
      "./node_modules/@takumi-rs/core/dist/*.cjs",
      "./node_modules/@takumi-rs/helpers/dist/**/*.cjs",
    ],
    "/sw-worker/**": [
      "./node_modules/esbuild/**/*",
      "./node_modules/@esbuild/**/*",
      "./node_modules/serwist/**/*",
      "./node_modules/@serwist/**/*",
      "./node_modules/idb/**/*",
    ],
  },
  experimental: {
    // Standalone never embeds them; the Dockerfile sets them aside for upload.
    serverSourceMaps: true,
    turbopackFileSystemCacheForBuild: true,
    // TypeScript 7 has no JS compiler API.
    useTypeScriptCli: true,
  },
  images: {
    formats: ["image/webp"],
    qualities: [10, 25, 50, 75, 90, 100],
    minimumCacheTTL: 60 * 60 * 24,
    // Badge previews carry a query string, which Next refuses unless declared.
    localPatterns: [
      { pathname: "/api/ops/badge/**" },
      { pathname: "/images/**" },
    ],
    // Badge previews are SVG; the CSP sandboxes them.
    dangerouslyAllowSVG: true,
    contentSecurityPolicy:
      "default-src 'self'; script-src 'none'; sandbox; style-src 'unsafe-inline';",
  },
  async redirects() {
    const guideSlug = ":slug((?!chat$|platform$|integrations$)[^/]+)";
    const retiredPost = `:slug(${[
      "unorouter-vs-megallm",
      "unorouter-vs-portkey",
      "unorouter-vs-nano-gpt",
      "unorouter-vs-risuai",
      "unorouter-vs-janitorai",
      "unorouter-vs-character-ai",
      "unorouter-vs-sillytavern",
      "unorouter-vs-chub",
      "unorouter-vs-marinara",
      "unorouter-vs-lumiverse",
      "unorouter-vs-librechat",
      "unorouter-vs-open-webui",
      "unorouter-vs-agnai",
      "unorouter-vs-spicychat",
      "best-ai-gateway-for-sillytavern",
    ].join("|")})`;
    // Old asset and guide URLs stay alive for hotlinks and indexed pages.
    return [
      {
        source: "/icons/:path*",
        destination: "/images/icons/:path*",
        permanent: true,
      },
      {
        source: "/badges/:path*",
        destination: "/images/badges/:path*",
        permanent: true,
      },
      { source: "/docs", destination: "/docs/platform", permanent: true },
      {
        source: `${localePattern}/docs`,
        destination: "/:locale/docs/platform",
        permanent: true,
      },
      {
        source: `/docs/${guideSlug}`,
        destination: "/docs/integrations/:slug",
        permanent: true,
      },
      {
        source: `${localePattern}/docs/${guideSlug}`,
        destination: "/:locale/docs/integrations/:slug",
        permanent: true,
      },
      {
        source: `/blog/${retiredPost}`,
        destination: "/blog/best-openrouter-alternatives-2026",
        permanent: true,
      },
      {
        source: `${localePattern}/blog/${retiredPost}`,
        destination: "/:locale/blog/best-openrouter-alternatives-2026",
        permanent: true,
      },
    ];
  },
  async rewrites() {
    return [
      // iOS Safari probes these root paths regardless of the link tag.
      {
        source: "/apple-touch-icon.png",
        destination: "/images/icons/apple-icon.png",
      },
      {
        source: "/apple-touch-icon-precomposed.png",
        destination: "/images/icons/apple-icon.png",
      },
      // next-intl redirects bare / to /<locale> first, so both are caught.
      {
        source: "/",
        has: [...statusHost],
        destination: `/${LOCALES[0]}/status`,
      },
      {
        source: localePattern,
        has: [...statusHost],
        destination: "/:locale/status",
      },
    ];
  },
  async headers() {
    return [
      {
        source: `/:path((?!(?:${LOCALES.join("|")})?$).*)`,
        headers: [
          {
            key: "Content-Security-Policy",
            value: `frame-ancestors 'self'; ${FRAME_SRC}`,
          },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
        ],
      },
      // Directories preview the home page in an iframe before listing us.
      ...["/", localePattern].map((source) => ({
        source,
        headers: [
          {
            key: "Content-Security-Policy",
            value: `frame-ancestors 'self' https://buildhop.io https://*.buildhop.io; ${FRAME_SRC}`,
          },
        ],
      })),
      {
        source: "/images/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=2592000, stale-while-revalidate=86400",
          },
        ],
      },
      // Font files are named by content hash; the per font CSS keeps its name.
      {
        source: "/theme-fonts/:file*.woff2",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        source: "/theme-fonts/:file*.css",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=86400, stale-while-revalidate=86400",
          },
        ],
      },
      // A cached SW serves a stale precache manifest that 404s after a deploy.
      {
        source: "/sw-worker/:path*",
        headers: [{ key: "Cache-Control", value: "no-store, must-revalidate" }],
      },
    ];
  },
};

const withNextIntl = createNextIntlPlugin({
  experimental: {
    createMessagesDeclaration: ["./public/i18n/de.json"],
    // Precompiled ICU: smaller pages, and a bad key fails the build.
    messages: {
      format: "json",
      path: "./public/i18n",
      locales: "infer",
      precompile: true,
    },
  },
});

export default withNextIntl(withSerwist(nextConfig));

import { LOCALES } from "@/lib/config/constants";
import { env } from "@/lib/config/env";
import { errMessage } from "@/lib/utils/base";
import { logger } from "@/lib/utils/logger";
import { FORMATS } from "@/lib/validation/badge";
import { createOg } from "ogwrap";
import { chat, tester } from "./cards/features";
import { compare, model, pricing, providers } from "./cards/models";
import { social } from "./cards/social";
import { banner, brand, hero, referral, sponsor, square } from "./cards/stats";

const FONTS = "src/server/ops/badge/fonts";
const [strong = "", ...rest] = env.appName.split(/(?=[A-Z])/);
const tld = new URL(env.apiUrl).hostname.split(".").pop();

export const og = createOg({
  path: "/api/ops/badge",
  brand: {
    name: [strong.toUpperCase(), `${rest.join("")}.${tld}`.toUpperCase()],
    logo: "public/images/logo/logo.svg",
    accent: { dark: "#22c55e", light: "#16a34a" },
    highlight: { dark: "#b91c1c", light: "#991b1b" },
    glow: [
      ["#ff5e7a", "#ff9a3d"],
      ["#ffd23d", "#46d36a"],
      ["#27b6e6", "#9b5cf0"],
    ],
  },
  fonts: {
    sans: [`${FONTS}/space-grotesk-400.ttf`, `${FONTS}/space-grotesk-700.ttf`],
    mono: `${FONTS}/jetbrains-mono-700.ttf`,
    scripts: {
      Japanese: `${FONTS}/fallback/NotoSansJP-Regular.otf`,
      Korean: `${FONTS}/fallback/NotoSansKR-Regular.otf`,
      Chinese: `${FONTS}/fallback/NotoSansSC-Regular.otf`,
      Arabic: `${FONTS}/fallback/NotoSansArabic-Regular.ttf`,
      Hebrew: `${FONTS}/fallback/NotoSansHebrew-Regular.ttf`,
      Devanagari: `${FONTS}/fallback/NotoSansDevanagari-Regular.ttf`,
    },
  },
  messages: "public/i18n",
  locales: LOCALES,
  format: "svg",
  formats: FORMATS,
  // The CDN keeps an image for an hour, this only takes the bursts.
  maxAge: 300,
  cacheControl: "public, max-age=0, s-maxage=3600, stale-while-revalidate=60",
  fallback: "brand",
  onError: (error, name) =>
    logger.error(`badge ${name} failed`, {
      context: "badge",
      message: errMessage(error),
    }),
  cards: {
    banner,
    brand,
    chat,
    compare,
    hero,
    model,
    pricing,
    providers,
    referral,
    social,
    sponsor,
    square,
    tester,
  },
});

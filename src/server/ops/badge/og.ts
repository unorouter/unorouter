import { LOCALES } from "@/lib/config/constants";
import {
  BADGE_SIZES,
  FORMATS,
  SOCIAL_SIZES,
  THEMES,
} from "@/lib/validation/badge";
import { errMessage } from "@/lib/utils/base";
import { logger } from "@/lib/utils/logger";
import { card, createOg, type Sized } from "ogwrap";
import { findBadgeModel, getPricingData, getStats } from "./lib/data";
import { css, fonts, loadFallbacks } from "./lib/fonts";
import type { BadgeCtx } from "./lib/types";
import { generateBrand } from "./templates/brand";
import { generateChat } from "./templates/chat";
import { generateCompare } from "./templates/compare";
import { generateHero } from "./templates/hero";
import { generateModel } from "./templates/model";
import { generatePricing } from "./templates/pricing";
import { generateProviders } from "./templates/providers";
import { generateReferral } from "./templates/referral";
import { generateSocial } from "./templates/social";
import { generateSponsor } from "./templates/sponsor";
import { generateTester } from "./templates/tester";
import { generateTokensBanner } from "./templates/tokens-banner";
import { generateTokensSquare } from "./templates/tokens-square";

type Params = Partial<Record<"locale" | "theme" | "size" | "ref", string>>;

const view = (params: Params) => ({
  locale: LOCALES.find((l) => l === params.locale) ?? LOCALES[0],
  theme: THEMES.find((x) => x === params.theme) ?? THEMES[0],
  size: BADGE_SIZES.find((x) => x === params.size) ?? "md",
  ref: params.ref,
});

async function context(params: Params): Promise<BadgeCtx> {
  const [stats, pricing] = await Promise.all([getStats(), getPricingData()]);
  return { ...view(params), stats, pricing };
}

const badge = (draw: (ctx: BadgeCtx) => Sized) =>
  card({
    params: ["locale", "theme", "size"],
    draw: async (params) => draw(await context(params)),
  });

export const og = createOg({
  path: "/api/ops/badge",
  format: "svg",
  formats: FORMATS,
  // The CDN keeps an image for an hour, this only takes the bursts.
  maxAge: 300,
  cacheControl: "public, max-age=0, s-maxage=3600, stale-while-revalidate=60",
  fallback: "brand",
  takumi: { css, fonts, loadFallbacks },
  onError: (error, name) =>
    logger.error(`badge ${name} failed`, {
      context: "badge",
      message: errMessage(error),
    }),
  cards: {
    banner: badge(generateTokensBanner),
    square: badge(generateTokensSquare),
    sponsor: badge(generateSponsor),
    providers: badge(generateProviders),
    pricing: badge(generatePricing),
    hero: badge(generateHero),
    chat: badge(generateChat),
    tester: badge(generateTester),
    referral: card({
      params: ["locale", "theme", "size", "ref"],
      draw: (params) => generateReferral(view(params)),
    }),
    brand: card({
      params: ["theme", "size"],
      draw: (params) => generateBrand(view(params)),
    }),
    social: card({
      params: ["size"],
      draw: async (params) =>
        generateSocial({
          size: SOCIAL_SIZES.find((x) => x === params.size) ?? SOCIAL_SIZES[0],
          modelCount: (await getPricingData()).modelCount,
        }),
    }),
    model: card({
      params: ["locale", "model"],
      draw: async (params) => {
        const requested = params.model ?? "";
        return generateModel(
          view(params).locale,
          await findBadgeModel(requested),
          requested,
        );
      },
    }),
    compare: card({
      params: ["locale", "models"],
      draw: async (params) => {
        const requested = (params.models ?? "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 2);
        return generateCompare(
          view(params).locale,
          await Promise.all(
            requested.map(async (r) => ({
              requested: r,
              model: await findBadgeModel(r),
            })),
          ),
        );
      },
    }),
  },
});

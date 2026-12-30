/** @jsxImportSource @kitajs/html */

import { APP_VALUES, LOCALES } from "@/lib/config/constants";
import {
  BADGE_SIZES,
  BADGE_TYPES,
  SOCIAL_SIZES,
  THEMES,
  badgeQuery,
} from "@/lib/validation/badge";
import { Elysia } from "elysia";
import { getTranslations } from "next-intl/server";
import { THEME_COLORS } from "./lib/theme";
import { og } from "./og";
import { AllPage } from "./templates/all-page";

export const badgeRoute = new Elysia({ prefix: "/badge" })
  .get(
    "/all",
    async ({ query }) => {
      const t = await getTranslations({ locale: query.locale ?? LOCALES[0] });
      const c = THEME_COLORS[query.theme ?? THEMES[0]];
      const types = BADGE_TYPES.filter((n) => !query.type || n === query.type);
      const page = (
        <AllPage
          bg={c.previewBg}
          fg={c.previewFg}
          muted={c.previewMuted}
          shared={{ locale: query.locale, theme: query.theme, ref: query.ref }}
          groups={[
            ...types.map((type) => ({ type, sizes: BADGE_SIZES })),
            ...(query.type
              ? []
              : [{ type: "social" as const, sizes: SOCIAL_SIZES }]),
          ]}
          badgeAlt={t("AFFILIATE.BADGE_GENERATOR.BADGE_ALT", APP_VALUES)}
        />
      );
      // kitajs JSX is string | Promise<string>.
      return new Response(await page, {
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    },
    { query: badgeQuery },
  )
  .get("/:name", ({ request }) => og.handle(request), { query: badgeQuery });

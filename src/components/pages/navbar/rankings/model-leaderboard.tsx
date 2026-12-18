"use client";

import { VendorIcon } from "@/components/elements/brand/vendor-icon";
import type { RankedModel } from "@/openapi";
import { formatTokens } from "@/lib/utils/format/number";
import { useLocale, useTranslations } from "next-intl";
import { ModelLink, VendorLink } from "./entity-links";
import { GrowthText } from "./growth-text";
import { splitHalf } from "./rankings-helpers";

export function ModelLeaderboard(props: {
  rows: RankedModel[];
  limit?: number;
}) {
  const limited = props.limit ? props.rows.slice(0, props.limit) : props.rows;
  const [left, right] = splitHalf(limited);

  if (limited.length === 0) return null;

  return (
    <div className="grid grid-cols-1 gap-x-8 md:grid-cols-2">
      <ModelList rows={left} />
      {right.length > 0 && <ModelList rows={right} />}
    </div>
  );
}

function ModelList(props: { rows: RankedModel[] }) {
  const t = useTranslations();
  const locale = useLocale();
  return (
    <ul>
      {props.rows.map((row) => (
        <li key={row.model_name} className="flex items-center gap-3 py-2.5">
          <span className="w-6 shrink-0 text-right font-mono text-xs text-muted-foreground tabular-nums">
            {row.rank}.
          </span>
          <span className="shrink-0">
            <VendorIcon vendor={row.vendor} size={22} />
          </span>
          <div className="min-w-0 flex-1">
            <ModelLink
              modelName={row.model_name}
              className="block truncate font-mono text-sm font-medium text-foreground"
            >
              {row.model_name}
            </ModelLink>
            <p className="truncate text-xs text-muted-foreground italic">
              {t("RANKINGS.MODELS.BY_AUTHOR_LABEL")}{" "}
              <VendorLink vendor={row.vendor}>
                {row.vendor.toLowerCase()}
              </VendorLink>
            </p>
          </div>
          <div className="shrink-0 text-right">
            <div className="font-mono text-sm font-semibold text-foreground tabular-nums">
              {formatTokens(row.total_tokens, locale)}{" "}
              <span className="font-normal text-muted-foreground">
                {t("RANKINGS.MODELS.TOKENS_SUFFIX")}
              </span>
            </div>
            <GrowthText value={row.growth_pct} className="text-[11px]" />
          </div>
        </li>
      ))}
    </ul>
  );
}

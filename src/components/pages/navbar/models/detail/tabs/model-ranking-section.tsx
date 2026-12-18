"use client";

import { useModelRankingQuery } from "@/hooks/models/model-ranking-hook";
import { getVendorTheme } from "@/lib/config/vendor-registry";
import { cn } from "@/lib/utils";
import { formatTokenCount } from "@/lib/utils/format/number";
import { RANKING_PERIODS } from "@/components/pages/navbar/rankings/rankings-helpers";
import { parseAsStringLiteral, useQueryState } from "nuqs";
import { RenderNear } from "@/components/elements/fx/render-near";
import { UsageChart } from "../shared/lazy-charts";
import { SectionHeading } from "../shared/section-heading";
import { StatusBox } from "../shared/status-box";
import { useLocale, useTranslations } from "next-intl";

type Props = {
  modelName: string;
  vendorName: string;
};

export function ModelRankingSection(props: Props) {
  const t = useTranslations();
  const locale = useLocale();
  const [period, setPeriod] = useQueryState(
    "period",
    parseAsStringLiteral(RANKING_PERIODS.map((p) => p.id)).withDefault("week"),
  );
  const query = useModelRankingQuery(props.modelName, period);
  const theme = getVendorTheme(props.vendorName);
  const data = query.data;
  const series = data?.series ?? [];
  const growth = data?.growth_pct ?? 0;

  return (
    <div>
      <SectionHeading
        theme={theme}
        action={
          <div role="tablist" className="flex items-center gap-1">
            {RANKING_PERIODS.map((p) => {
              const isActive = period === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setPeriod(p.id)}
                  className={cn(
                    "rounded-sm px-2 py-1 font-mono text-[10px] tracking-wider uppercase transition-colors",
                    isActive
                      ? "bg-muted text-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {t(p.labelKey)}
                </button>
              );
            })}
          </div>
        }
      >
        {t("MODEL_PAGE.USAGE_TITLE")}
      </SectionHeading>

      {query.isLoading ? (
        <StatusBox>{t("MODEL_PAGE.USAGE_LOADING")}</StatusBox>
      ) : series.length === 0 ? (
        <StatusBox>{t("MODEL_PAGE.USAGE_EMPTY")}</StatusBox>
      ) : (
        <div className="rounded-md border border-border p-3">
          <div className="mb-3 flex flex-wrap items-center gap-x-6 gap-y-1">
            <span className="font-mono text-sm">
              {data && data.rank > 0
                ? t("MODEL_PAGE.USAGE_RANKED", { rank: data.rank })
                : t("MODEL_PAGE.USAGE_UNRANKED")}
            </span>
            <span className="font-mono text-xs text-muted-foreground">
              {formatTokenCount(data?.total_tokens ?? 0, locale)}{" "}
              {t("MODEL_PAGE.USAGE_TOKENS_LABEL")}
            </span>
            {growth !== 0 && (
              <span
                className={cn(
                  "rounded px-1 font-mono text-xs",
                  growth > 0
                    ? "bg-green-500/15 text-green-600 dark:text-green-400"
                    : "bg-red-500/15 text-red-600 dark:text-red-400",
                )}
              >
                {growth > 0 ? "+" : ""}
                {growth.toFixed(1)}%
              </span>
            )}
          </div>
          <div className="h-40 w-full">
            <RenderNear className="h-full w-full">
              <UsageChart
                series={series}
                seriesLabel={t("MODEL_PAGE.USAGE_TOKENS_LABEL")}
                locale={locale}
              />
            </RenderNear>
          </div>
        </div>
      )}
    </div>
  );
}

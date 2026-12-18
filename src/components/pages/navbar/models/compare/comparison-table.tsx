"use client";

import { VendorIcon } from "@/components/elements/brand/vendor-icon";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Switch } from "@/components/ui/switch";
import {
  deriveOutputModality,
  fmtUnit,
  inputPriceUnit,
  modelPriceColumns,
  outputPriceUnit,
} from "@/lib/api/model-modality";
import type { ModelSummary, PricingCatalogModel, RankedModel } from "@/openapi";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { modelHref } from "@/lib/utils/base";
import { formatMsDate } from "@/lib/utils/format/date";
import {
  formatPct,
  formatTokenCount,
  formatTokens,
} from "@/lib/utils/format/number";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { MODALITY } from "../detail/header/model-modality-chip";
import { compareName } from "./compare-text";

function ModalityIcons(props: { modalities: string[] }) {
  if (props.modalities.length === 0)
    return <span className="text-muted-foreground/60">-</span>;
  return (
    <div className="flex items-center gap-1.5">
      {props.modalities.map((mod) => {
        const icon = MODALITY[mod.toLowerCase()]?.icon;
        return icon ? (
          <Icon key={mod} name={icon} className="h-4 w-4" aria-label={mod} />
        ) : (
          <span key={mod} className="font-mono text-[10px] uppercase">
            {mod}
          </span>
        );
      })}
    </div>
  );
}

function Bool(props: { on: boolean }) {
  return props.on ? (
    <Icon name="circle-check" className="h-4 w-4 text-emerald-500" />
  ) : (
    <span className="text-muted-foreground/50">-</span>
  );
}

type Row = {
  label: string;
  render: (m: PricingCatalogModel) => React.ReactNode;
  best?: (m: PricingCatalogModel) => number | null;
  lowerBetter?: boolean;
};

type Section = { title: string; rows: Row[] };

export type ComparePerf = Pick<
  ModelSummary,
  "model_name" | "avg_latency_ms" | "avg_tps"
>;
export type CompareRank = Pick<RankedModel, "model_name" | "total_tokens">;

export function ComparisonTable(props: {
  models: PricingCatalogModel[];
  rankMap: Map<string, CompareRank>;
  perfMap: Map<string, ComparePerf>;
  providerMap: Map<string, number>;
  onRemove: (name: string) => void;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const [highlight, setHighlight] = useState(false);
  const models = props.models;

  // Per-call prices are not comparable with per-token ones, so they never win "best".
  const tokenPrice = (m: PricingCatalogModel, side: "input" | "output") =>
    m.is_fixed_price ? null : modelPriceColumns(m)[side] || null;
  const ctxOf = (m: PricingCatalogModel) =>
    m.metadata?.contextWindow ?? m.metadata?.maxInputTokens ?? 0;
  const perf = (m: PricingCatalogModel) => props.perfMap.get(m.model_name);

  const sections: Section[] = [
    {
      title: t("MODELS.COMPARE.OVERVIEW"),
      rows: [
        {
          label: t("MODELS.COMPARE.AUTHOR"),
          render: (m) => m.vendor,
        },
        {
          label: t("MODELS.TABLE.CONTEXT"),
          render: (m) => formatTokenCount(ctxOf(m), locale),
          best: (m) => ctxOf(m) || null,
        },
        {
          label: t("MODELS.DETAIL.INPUT"),
          render: (m) => (
            <ModalityIcons modalities={m.metadata?.inputModalities ?? []} />
          ),
        },
        {
          label: t("MODELS.DETAIL.OUTPUT"),
          render: (m) => (
            <ModalityIcons modalities={m.metadata?.outputModalities ?? []} />
          ),
        },
        {
          label: t("MODELS.TABLE.RELEASED"),
          render: (m) => {
            const ts = m.release_ts;
            return ts > 0 ? formatMsDate(ts) : "-";
          },
        },
      ],
    },
    {
      title: t("MODELS.COMPARE.PRICING"),
      rows: [
        {
          label: t("MODELS.TABLE.INPUT"),
          render: (m) =>
            fmtUnit(
              modelPriceColumns(m).input,
              inputPriceUnit(deriveOutputModality(m), m.is_fixed_price),
              m.is_fixed_price,
            ),
          best: (m) => tokenPrice(m, "input"),
          lowerBetter: true,
        },
        {
          label: t("MODELS.TABLE.OUTPUT"),
          render: (m) =>
            fmtUnit(
              modelPriceColumns(m).output,
              outputPriceUnit(deriveOutputModality(m), m.is_fixed_price),
              m.is_fixed_price,
            ),
          best: (m) => tokenPrice(m, "output"),
          lowerBetter: true,
        },
      ],
    },
    {
      title: t("MODELS.COMPARE.PERFORMANCE"),
      rows: [
        {
          label: t("MODELS.COMPARE.LATENCY"),
          render: (m) => {
            const p = perf(m);
            return p ? `${Math.round(p.avg_latency_ms)} ms` : "-";
          },
          best: (m) => perf(m)?.avg_latency_ms ?? null,
          lowerBetter: true,
        },
        {
          label: t("MODELS.COMPARE.THROUGHPUT"),
          render: (m) => {
            const p = perf(m);
            return p ? `${Math.round(p.avg_tps)} t/s` : "-";
          },
          best: (m) => perf(m)?.avg_tps ?? null,
        },
        {
          label: t("MODELS.TABLE.UPTIME"),
          render: (m) =>
            typeof m.uptime_24h === "number" ? formatPct(m.uptime_24h, 1) : "-",
          best: (m) => m.uptime_24h ?? null,
        },
        {
          label: t("MODELS.COMPARE.PROVIDERS"),
          render: (m) => props.providerMap.get(m.model_name) || "-",
          best: (m) => props.providerMap.get(m.model_name) || null,
        },
      ],
    },
    {
      title: t("MODELS.COMPARE.FEATURES"),
      rows: [
        {
          label: t("MODELS.DETAIL.MAX_OUTPUT"),
          render: (m) => formatTokenCount(m.metadata?.maxOutputTokens, locale),
          best: (m) => m.metadata?.maxOutputTokens ?? null,
        },
        ...(
          [
            ["MODELS.CAPABILITY.REASONING", "isReasoning"],
            ["MODELS.CAPABILITY.TOOLS", "supportsTools"],
            ["MODELS.CAPABILITY.VISION", "supportsVision"],
            ["MODELS.CAPABILITY.CACHE", "supportsCache"],
          ] as const
        ).map((cap) => ({
          label: t(cap[0]),
          render: (m: PricingCatalogModel) => (
            <Bool on={m.metadata?.[cap[1]] === true} />
          ),
        })),
        {
          label: t("MODELS.DETAIL.QUANTIZATION"),
          render: (m) => m.metadata?.quantization ?? "-",
        },
      ],
    },
    {
      title: t("MODELS.COMPARE.ACTIVITY"),
      rows: [
        {
          label: t("MODELS.TABLE.WEEKLY_TOKENS"),
          render: (m) => {
            const v = props.rankMap.get(m.model_name)?.total_tokens ?? 0;
            return v > 0 ? formatTokens(v, locale) : "-";
          },
          best: (m) => props.rankMap.get(m.model_name)?.total_tokens ?? null,
        },
      ],
    },
  ];

  const bestNameFor = (row: Row): string | null => {
    if (!row.best || !highlight) return null;
    let bestName: string | null = null;
    let bestVal: number | null = null;
    for (const m of models) {
      const v = row.best(m);
      if (v === null) continue;
      if (bestVal === null || (row.lowerBetter ? v < bestVal : v > bestVal)) {
        bestVal = v;
        bestName = m.model_name;
      }
    }
    return bestName;
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-end gap-2">
        <span className="font-mono text-xs text-muted-foreground">
          {t("MODELS.COMPARE.HIGHLIGHT_BEST")}
        </span>
        <Switch checked={highlight} onCheckedChange={setHighlight} />
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-fit border-collapse text-left">
          <thead>
            <tr className="border-b border-border">
              <td className="w-36 pb-3" />
              {models.map((m) => (
                <th
                  key={m.model_name}
                  scope="col"
                  className="min-w-40 pb-3 align-bottom font-normal"
                >
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-2">
                      <VendorIcon vendor={m.vendor} size={20} />
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => props.onRemove(m.model_name)}
                        aria-label={t("MODELS.COMPARE.REMOVE")}
                        className="h-6 w-6"
                      >
                        <Icon name="x" className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                    <Link
                      href={modelHref(m.model_name, m.vendor)}
                      prefetch={false}
                      className="truncate text-sm font-medium underline decoration-transparent underline-offset-4 hover:decoration-foreground"
                    >
                      {compareName(m)}
                    </Link>
                    <span className="truncate font-mono text-xs text-muted-foreground">
                      {m.model_name}
                    </span>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          {sections.map((section) => (
            <tbody key={section.title}>
              <tr>
                <th
                  scope="colgroup"
                  colSpan={models.length + 1}
                  className="px-1 pt-5 pb-2 font-mono text-xs font-medium text-muted-foreground uppercase"
                >
                  {section.title}
                </th>
              </tr>
              {section.rows.map((row) => {
                const best = bestNameFor(row);
                return (
                  <tr key={row.label} className="border-b border-border/40">
                    <th
                      scope="row"
                      className="py-2.5 pr-3 font-mono text-xs font-normal text-muted-foreground"
                    >
                      {row.label}
                    </th>
                    {models.map((m) => (
                      <td key={m.model_name} className="py-2.5 pr-3">
                        <div
                          className={cn(
                            "font-mono text-sm",
                            best === m.model_name &&
                              "inline-block rounded bg-emerald-500/10 px-1.5 py-0.5 font-medium text-emerald-700 dark:text-emerald-400",
                          )}
                        >
                          {row.render(m)}
                        </div>
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          ))}
        </table>
      </div>
    </div>
  );
}

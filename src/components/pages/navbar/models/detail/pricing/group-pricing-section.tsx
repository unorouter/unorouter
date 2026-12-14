"use client";

import type { GroupResult, PricingCatalogDetail } from "@/openapi";

import { CopyButton } from "@/components/elements/code/copy-button";
import { GroupDataPolicyBadges } from "@/components/elements/model/group-data-policy";
import { Icon } from "@/components/ui/icon";
import {
  buildGroupEntries,
  type GroupEntry,
  type GridPricingRow,
} from "@/lib/api/pricing";
import { usePerfMetricsQuery } from "@/hooks/models/perf-metrics-hook";
import { getVendorTheme } from "@/lib/config/vendor-registry";
import type { GroupProviders } from "@/lib/validation/data-policy";
import { cn } from "@/lib/utils";
import {
  formatLatency,
  formatPct,
  formatPrice,
  QUOTA_TO_USD,
} from "@/lib/utils/format/number";
import {
  MINI_TABLE,
  MINI_TABLE_BODY_ROW,
  MINI_TABLE_HEAD_ROW,
} from "../shared/mini-table";
import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { FixedPriceUnit } from "../shared/fixed-price-unit";
import { AutoGroupChain } from "./auto-group-chain";
import { GridPricingTable } from "./grid-pricing-table";

type Theme = ReturnType<typeof getVendorTheme>;

export function GroupPricingSection(props: {
  model: PricingCatalogDetail;
  groupRatioMap: Record<string, number>;
  groupProviders: GroupProviders;
  autoGroups?: string[];
  theme: Theme;
  defaultOpen?: boolean;
}) {
  const t = useTranslations();
  const [open, setOpen] = useState(props.defaultOpen ?? false);
  const model = props.model;
  const hasGrid = !!model.grid_pricing?.length;
  const entries = buildGroupEntries(model.enable_groups, props.groupRatioMap);
  // Passing null while collapsed leaves the query disabled, so opening the
  // section is what pays for it. On the detail page the same key is already in
  // flight for the performance panel, so this resolves from cache.
  const perfQuery = usePerfMetricsQuery(open ? model.model_name : null, 24);
  const health = buildHealthMap(perfQuery.data?.groups);
  const fixedPrice = model.original_fixed_price ?? model.fixed_price;
  const tokenPrice = model.model_ratio * QUOTA_TO_USD;
  const cacheRead = model.cache_ratio ?? 0;
  const cacheWrite = model.create_cache_ratio ?? 0;

  if (entries.length === 0) return null;

  return (
    <div className="mt-4 overflow-hidden rounded-md border">
      {props.autoGroups && (
        <AutoGroupChain
          enableGroups={model.enable_groups}
          autoGroups={props.autoGroups}
          groupRatioMap={props.groupRatioMap}
          className="border-border/60 border-b px-3 py-1"
        />
      )}
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="hover:bg-muted/30 flex w-full items-center gap-2 px-3 py-2 transition-colors"
      >
        <Icon name="layers" className={cn("h-3.5 w-3.5", props.theme.text)} />
        <span className="text-muted-foreground font-mono text-[11px] tracking-wider uppercase">
          {hasGrid
            ? t("MODELS.DETAIL.GRID_PRICING_GROUP")
            : t("MODELS.DETAIL.GROUP_PRICING")}
        </span>
        <Icon
          name="chevron-down"
          className={cn(
            "text-muted-foreground ml-auto h-3.5 w-3.5 transition-transform",
            open && "rotate-180",
          )}
        />
      </button>
      {open && (
        <div className="border-border/60 space-y-3 border-t px-3 py-2">
          {hasGrid ? (
            <GroupGrid
              entries={entries}
              gridPricing={model.grid_pricing!}
              health={health}
              providers={props.groupProviders}
              theme={props.theme}
            />
          ) : (
            <GroupTable
              entries={entries}
              health={health}
              providers={props.groupProviders}
              theme={props.theme}
              heads={
                model.is_fixed_price
                  ? [t("MODELS.DETAIL.PRICING")]
                  : [
                      t("MODELS.DETAIL.GROUP_HEADER_INPUT"),
                      t("MODELS.DETAIL.GROUP_HEADER_OUTPUT"),
                      ...(cacheRead > 0 ? [t("MODELS.PRICE.CACHE_READ")] : []),
                      ...(cacheWrite > 0
                        ? [t("MODELS.PRICE.CACHE_WRITE")]
                        : []),
                    ]
              }
              prices={(ratio) =>
                model.is_fixed_price
                  ? [
                      <>
                        {formatPrice(fixedPrice * ratio)}
                        <span className="text-muted-foreground ml-1 text-[10px] font-normal">
                          <FixedPriceUnit model={model} />
                        </span>
                      </>,
                    ]
                  : [
                      formatPrice(tokenPrice * ratio),
                      formatPrice(tokenPrice * ratio * model.completion_ratio),
                      ...(cacheRead > 0
                        ? [formatPrice(tokenPrice * ratio * cacheRead)]
                        : []),
                      ...(cacheWrite > 0
                        ? [formatPrice(tokenPrice * ratio * cacheWrite)]
                        : []),
                    ]
              }
            />
          )}
        </div>
      )}
    </div>
  );
}

type GroupHealth = {
  ttftMs: number;
  successRate: number;
  uptimePct: number | null;
  cacheHitPct: number | null;
};

function buildHealthMap(
  groups: GroupResult[] | null | undefined,
): Map<string, GroupHealth> {
  const map = new Map<string, GroupHealth>();
  for (const g of groups ?? [])
    map.set(g.group, {
      ttftMs: g.avg_ttft_ms,
      successRate: g.success_rate,
      // Uptime comes from channel transition history, so a group with no
      // recorded flips has none rather than 0%.
      uptimePct: g.uptime_percent ?? null,
      // A lane that never reported a cache read shows no data, like uptime.
      cacheHitPct: g.cache_hit_percent || null,
    });
  return map;
}

// A group only appears here once it has served traffic in the window, so a
// missing entry means "no data", never zero.
function HealthCells(props: { health: GroupHealth | undefined }) {
  const h = props.health;
  return (
    <>
      <td className="text-muted-foreground py-1 pl-4 text-right">
        {h && h.ttftMs > 0 ? formatLatency(h.ttftMs) : "-"}
      </td>
      <td className="text-muted-foreground py-1 pl-4 text-right">
        {h ? formatPct(h.successRate) : "-"}
      </td>
      <td className="text-muted-foreground py-1 pl-4 text-right">
        {h?.uptimePct != null ? formatPct(h.uptimePct) : "-"}
      </td>
      <td className="text-muted-foreground py-1 pl-4 text-right">
        {h?.cacheHitPct != null ? formatPct(h.cacheHitPct) : "-"}
      </td>
    </>
  );
}

// The grid branch renders a sub-table per group, so its stats sit on the group
// heading rather than as extra columns.
function GroupHealthInline(props: { health: GroupHealth | undefined }) {
  const t = useTranslations();
  if (!props.health) return null;
  return (
    <span className="text-muted-foreground font-mono text-[10px]">
      {props.health.ttftMs > 0 &&
        `${t("MODELS.DETAIL.PERF_TTFT")} ${formatLatency(props.health.ttftMs)}, `}
      {t("MODELS.DETAIL.PERF_SUCCESS")} {formatPct(props.health.successRate)}
      {props.health.uptimePct != null &&
        `, ${t("MODELS.DETAIL.UPTIME")} ${formatPct(props.health.uptimePct)}`}
      {props.health.cacheHitPct != null &&
        `, ${t("MODELS.DETAIL.CACHE_HIT")} ${formatPct(props.health.cacheHitPct)}`}
    </span>
  );
}

function HealthHeaders() {
  const t = useTranslations();
  return (
    <>
      <th className="py-1 pl-4 text-right font-normal">
        {t("MODELS.DETAIL.PERF_TTFT")}
      </th>
      <th className="py-1 pl-4 text-right font-normal">
        {t("MODELS.DETAIL.PERF_SUCCESS")}
      </th>
      <th className="py-1 pl-4 text-right font-normal">
        {t("MODELS.DETAIL.UPTIME")}
      </th>
      <th className="py-1 pl-4 text-right font-normal">
        {t("MODELS.DETAIL.CACHE_HIT")}
      </th>
    </>
  );
}

// The group name IS the X-Group header value for pinning a request to it.
function GroupNameCell(props: { group: string; providers: GroupProviders }) {
  return (
    <span className="group/gn inline-flex items-center gap-1.5">
      {props.group}
      <GroupDataPolicyBadges policy={props.providers[props.group]} />
      <span className="opacity-0 transition-opacity group-hover/gn:opacity-100">
        <CopyButton text={props.group} iconSize="h-3 w-3" />
      </span>
    </span>
  );
}

function GroupTable(props: {
  entries: GroupEntry[];
  health: Map<string, GroupHealth>;
  providers: GroupProviders;
  theme: Theme;
  heads: string[];
  prices: (ratio: number) => ReactNode[];
}) {
  const t = useTranslations();
  return (
    <div className="overflow-x-auto">
      <table className={MINI_TABLE}>
        <thead>
          <tr className={MINI_TABLE_HEAD_ROW}>
            <th className="w-full py-1 text-left font-normal">
              {t("MODELS.DETAIL.GROUP_HEADER_GROUP")}
            </th>
            {props.heads.map((head) => (
              <th key={head} className="py-1 pl-4 text-right font-normal">
                {head}
              </th>
            ))}
            <HealthHeaders />
          </tr>
        </thead>
        <tbody>
          {props.entries.map((ge) => (
            <tr key={ge.group} className={MINI_TABLE_BODY_ROW}>
              <td className="text-muted-foreground py-1">
                <GroupNameCell group={ge.group} providers={props.providers} />
              </td>
              {props.prices(ge.ratio).map((price, i) => (
                <td
                  key={i}
                  className={cn("py-1 pl-4 text-right", props.theme.text)}
                >
                  {price}
                </td>
              ))}
              <HealthCells health={props.health.get(ge.group)} />
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function GroupGrid(props: {
  entries: GroupEntry[];
  gridPricing: GridPricingRow[];
  health: Map<string, GroupHealth>;
  providers: GroupProviders;
  theme: Theme;
}) {
  const t = useTranslations();
  return (
    <>
      {props.entries.map((ge) => (
        <div key={ge.group}>
          <div className="mb-2 flex items-center gap-2">
            <span className={cn("font-mono text-[11px]", props.theme.text)}>
              {ge.group}
            </span>
            <GroupDataPolicyBadges policy={props.providers[ge.group]} />
            <CopyButton text={ge.group} iconSize="h-3 w-3" />
            <span className="text-muted-foreground font-mono text-[10px]">
              {ge.ratio}x
            </span>
            <GroupHealthInline health={props.health.get(ge.group)} />
          </div>
          <GridPricingTable
            rows={props.gridPricing}
            multiplier={ge.ratio}
            priceLabel={t("MODELS.DETAIL.PRICING")}
          />
        </div>
      ))}
    </>
  );
}

"use client";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { usePerfMetricsQuery } from "@/hooks/models/perf-metrics-hook";
import { RenderNear } from "@/components/elements/fx/render-near";
import { LatencyChart } from "../shared/lazy-charts";
import { StatusBox } from "../shared/status-box";
import { cn } from "@/lib/utils";
import { dayjs } from "@/lib/utils/format/date";
import { StatCard } from "./stat-card";
import { formatLatency, formatPct, formatTps } from "@/lib/utils/format/number";
import { successIntent } from "@/lib/utils/format/math";
import { Icon } from "@/components/ui/icon";
import { modelSlug } from "@/lib/utils/base";
import { useTranslations } from "next-intl";
import { useState } from "react";

type Props = {
  modelName: string;
  hours?: number;
};

// Group names are `{provider}-{sanitized-model}`; strip the trailing model slug
// so the per-provider rows read as just the provider.
function providerLabel(group: string, modelName: string): string {
  const slug = modelSlug(modelName).replace(/[^a-z0-9]+/gi, "-");
  const suffix = `-${slug}`;
  return group.toLowerCase().endsWith(suffix.toLowerCase())
    ? group.slice(0, group.length - suffix.length)
    : group;
}

export function PerformanceSection(props: Props) {
  const t = useTranslations();
  const [showGroups, setShowGroups] = useState(false);
  const query = usePerfMetricsQuery(props.modelName, props.hours ?? 24);
  const groups = query.data?.groups ?? [];
  // Never average the lanes: that weighs a 3-request fallback like the main lane.
  const summary = query.data?.summary;

  if (query.isLoading) {
    return <StatusBox>{t("MODELS.DETAIL.PERF_LOADING")}</StatusBox>;
  }

  if (groups.length === 0 || !summary) {
    return <StatusBox>{t("MODELS.DETAIL.PERF_EMPTY")}</StatusBox>;
  }

  const intent = successIntent(summary.success_rate);
  const series = (query.data?.series ?? [])
    .filter((point) => point.avg_ttft_ms > 0)
    .map((point) => ({
      label: dayjs(point.ts * 1000).format("HH:mm"),
      ttft_ms: point.avg_ttft_ms,
    }));

  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <StatCard
          label={t("MODELS.DETAIL.STAT_TPS")}
          value={formatTps(summary.avg_tps)}
          hint={t("MODELS.DETAIL.STAT_TPS_HINT")}
        />
        <StatCard
          label={t("MODELS.DETAIL.STAT_LATENCY")}
          value={formatLatency(summary.avg_latency_ms)}
          hint={t("MODELS.DETAIL.STAT_LATENCY_HINT")}
        />
        <StatCard
          label={t("MODELS.DETAIL.STAT_SUCCESS")}
          value={formatPct(summary.success_rate)}
          hint={t("MODELS.DETAIL.STAT_SUCCESS_HINT")}
          intent={intent}
        />
      </div>

      <button
        type="button"
        onClick={() => setShowGroups((v) => !v)}
        className="flex items-center gap-1 self-start font-mono text-[10px] tracking-wider text-muted-foreground uppercase transition-colors hover:text-foreground"
      >
        <Icon
          name={showGroups ? "chevron-down" : "chevron-right"}
          className="h-3 w-3"
        />
        {t("MODELS.DETAIL.PERF_PROVIDER_BREAKDOWN", { count: groups.length })}
      </button>

      {showGroups && (
        <div className="overflow-x-auto rounded-md border">
          <Table className="text-sm">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                {(
                  [
                    "MODELS.DETAIL.PERF_GROUP",
                    "MODELS.DETAIL.PERF_TPS",
                    "MODELS.DETAIL.PERF_TTFT",
                    "MODELS.DETAIL.PERF_LATENCY",
                    "MODELS.DETAIL.PERF_SUCCESS",
                  ] as const
                ).map((key, i) => (
                  <TableHead
                    key={key}
                    className={cn(
                      "text-muted-foreground h-9 text-[10px] tracking-wider uppercase",
                      i > 0 && "text-right",
                    )}
                  >
                    {t(key)}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {groups.map((group) => (
                <TableRow key={group.group}>
                  {[
                    providerLabel(group.group, props.modelName),
                    formatTps(group.avg_tps),
                    formatLatency(group.avg_ttft_ms),
                    formatLatency(group.avg_latency_ms),
                    formatPct(group.success_rate),
                  ].map((cell, i) => (
                    <TableCell
                      key={i}
                      className={cn(
                        "py-2 font-mono text-xs",
                        i > 0 && "text-right",
                      )}
                    >
                      {cell}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {series.length > 1 && (
        <div className="rounded-md border border-border p-3">
          <div className="mb-2 text-xs font-semibold text-foreground">
            {t("MODELS.DETAIL.PERF_LATENCY_TREND")}
          </div>
          <div className="h-40 w-full">
            <RenderNear className="h-full w-full">
              <LatencyChart
                series={series}
                seriesLabel={t("MODELS.DETAIL.PERF_TTFT")}
              />
            </RenderNear>
          </div>
        </div>
      )}
    </div>
  );
}

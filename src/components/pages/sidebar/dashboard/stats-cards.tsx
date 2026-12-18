"use client";

import { Icon } from "@/components/ui/icon";
import { Skeleton } from "@/components/ui/skeleton";
import { useDashboardData } from "@/hooks/ui/use-dashboard-data";
import type { IconName } from "@/lib/config/icons/icon-map";
import { formatTokens, renderQuota } from "@/lib/utils/format/number";
import { useTranslations } from "next-intl";
import { processQuotaData } from "./stats";

type TileProps = {
  icon: IconName;
  label: string;
  value: string;
  caption: string;
  isLoading: boolean;
};

function Tile(props: TileProps) {
  return (
    <div className="flex flex-col gap-2 p-5">
      <div className="flex items-center gap-1.5 text-muted-foreground">
        <Icon name={props.icon} className="h-3.5 w-3.5" />
        <span className="font-mono text-[10px] tracking-widest uppercase">
          {props.label}
        </span>
      </div>
      {props.isLoading ? (
        <Skeleton className="h-8 w-24" />
      ) : (
        <span className="text-2xl font-bold tracking-tight text-foreground tabular-nums">
          {props.value}
        </span>
      )}
      <span className="text-[11px] text-muted-foreground">{props.caption}</span>
    </div>
  );
}

export function StatsCards() {
  const t = useTranslations();
  const dashboard = useDashboardData();
  const stats = processQuotaData(dashboard.rawData, dashboard.periodMinutes);
  const isLoading = !dashboard.quotaQuery.data;

  const tiles: TileProps[] = [
    {
      icon: "hash",
      label: t("DASHBOARD.STATS.STATISTICAL_COUNT"),
      value: stats.totalCount.toLocaleString(),
      caption: t("DASHBOARD.STATS.STATISTICAL_COUNT_CAPTION"),
      isLoading,
    },
    {
      icon: "dollar-sign",
      label: t("DASHBOARD.STATS.STATISTICAL_QUOTA"),
      value: renderQuota(stats.totalQuota, 4),
      caption: t("DASHBOARD.STATS.STATISTICAL_QUOTA_CAPTION"),
      isLoading,
    },
    {
      icon: "binary",
      label: t("DASHBOARD.STATS.STATISTICAL_TOKENS"),
      value: formatTokens(stats.totalTokens),
      caption: t("DASHBOARD.STATS.STATISTICAL_TOKENS_CAPTION"),
      isLoading,
    },
    {
      icon: "download",
      label: t("DASHBOARD.STATS.CACHE_READ"),
      value: formatTokens(stats.totalCacheRead),
      caption: t("DASHBOARD.STATS.CACHE_READ_CAPTION"),
      isLoading,
    },
    {
      icon: "upload",
      label: t("DASHBOARD.STATS.CACHE_WRITE"),
      value: formatTokens(stats.totalCacheWrite),
      caption: t("DASHBOARD.STATS.CACHE_WRITE_CAPTION"),
      isLoading,
    },
    {
      icon: "gauge",
      label: t("DASHBOARD.STATS.AVERAGE_RPM"),
      value: stats.avgRpm.toFixed(2),
      caption: t("DASHBOARD.STATS.AVERAGE_RPM_CAPTION"),
      isLoading,
    },
    {
      icon: "zap",
      label: t("DASHBOARD.STATS.AVERAGE_TPM"),
      value: formatTokens(Math.round(stats.avgTpm)),
      caption: t("DASHBOARD.STATS.AVERAGE_TPM_CAPTION"),
      isLoading,
    },
  ];

  return (
    <div className="grid grid-cols-1 divide-y divide-border sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 xl:divide-x xl:divide-y-0">
      {tiles.map((tile) => (
        <Tile key={tile.label} {...tile} />
      ))}
    </div>
  );
}

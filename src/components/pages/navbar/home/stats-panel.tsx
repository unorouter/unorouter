"use client";

import { useLiveStats } from "@/hooks/ui/use-live-stats";
import { useTranslations } from "next-intl";
import { Icon } from "@/components/ui/icon";

export function StatsPanel() {
  const t = useTranslations();
  const liveStats = useLiveStats();

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-px overflow-hidden rounded-lg border border-border bg-border backdrop-blur-md lg:mx-0">
      <div className="flex flex-col justify-center bg-card/80 p-8">
        <div className="mb-4 flex items-center justify-between">
          <span className="flex items-center gap-2 font-mono text-[10px] tracking-widest text-muted-foreground uppercase">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-green-500" />
            {t("HOME.STATS.PANEL.TOKENS_SERVED")}
          </span>
          <Icon name="activity" className="h-3.5 w-3.5 text-muted-foreground" />
        </div>
        <div className="text-2xl font-bold tracking-tight text-foreground tabular-nums sm:text-4xl md:text-5xl">
          {liveStats.tokens.toLocaleString()}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-px bg-border">
        <div className="flex h-full flex-col justify-between bg-card/80 p-6">
          <span className="mb-2 font-mono text-[10px] tracking-widest text-foreground/70 uppercase">
            {t("HOME.STATS.PANEL.REQUESTS")}
          </span>
          <div className="text-xl font-bold text-foreground tabular-nums sm:text-2xl">
            {liveStats.requests.toLocaleString()}
          </div>
        </div>
        <div className="flex h-full flex-col justify-between bg-card/80 p-6">
          <div className="mb-2 flex items-center justify-between">
            <span className="font-mono text-[10px] tracking-widest text-foreground/70 uppercase">
              {t("HOME.STATS.PANEL.TOKENS_MIN")}
            </span>
            <span className="font-mono text-[10px] text-green-700 dark:text-green-400">
              {t("HOME.STATS.PANEL.LIVE")}
            </span>
          </div>
          <div className="text-xl font-bold text-foreground tabular-nums sm:text-2xl">
            {liveStats.tpm.toLocaleString()}
          </div>
        </div>
      </div>
    </div>
  );
}

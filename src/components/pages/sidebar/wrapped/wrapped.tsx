"use client";

import { CopyButton } from "@/components/elements/code/copy-button";
import { SidebarPageHeader } from "@/components/elements/content/sidebar-page-header";
import { PageContent } from "@/components/layout/sidebar/sidebar-layout";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Skeleton } from "@/components/ui/skeleton";
import { useWrappedQuery } from "@/hooks/billing/dashboard-hook";
import { Link } from "@/i18n/navigation";
import type { IconName } from "@/lib/config/icon-map";
import { dayjs } from "@/lib/utils/format/date";
import { formatTokens, renderQuota } from "@/lib/utils/format/number";
import { useLocale, useTranslations } from "next-intl";

// A novel runs about 90,000 words, roughly 120,000 tokens.
const TOKENS_PER_NOVEL = 120_000;

type TileProps = {
  icon: IconName;
  label: string;
  value: string;
  caption: string;
  accent?: boolean;
};

function Tile(props: TileProps) {
  return (
    <div
      className={
        props.accent
          ? "border-primary/40 bg-primary/10 flex flex-col gap-2 rounded-xl border p-6"
          : "bg-card flex flex-col gap-2 rounded-xl border p-6"
      }
    >
      <div className="text-muted-foreground flex items-center gap-1.5">
        <Icon name={props.icon} className="h-3.5 w-3.5" />
        <span className="font-mono text-[10px] tracking-widest uppercase">
          {props.label}
        </span>
      </div>
      <span className="text-foreground text-3xl font-bold tracking-tight break-words tabular-nums">
        {props.value}
      </span>
      <span className="text-muted-foreground text-sm">{props.caption}</span>
    </div>
  );
}

function hourKey(hour: number) {
  if (hour < 5) return "WRAPPED.HOUR_NIGHT";
  if (hour < 11) return "WRAPPED.HOUR_MORNING";
  if (hour < 18) return "WRAPPED.HOUR_DAY";
  return "WRAPPED.HOUR_EVENING";
}

export function Wrapped() {
  const t = useTranslations();
  const locale = useLocale();
  const year = dayjs().year();
  const query = useWrappedQuery({
    year,
    offset_minutes: dayjs().utcOffset(),
  });
  const data = query.data;
  const number = (n: number) => n.toLocaleString(locale);
  const longDate = (day: string) =>
    new Intl.DateTimeFormat(locale, { dateStyle: "long" }).format(
      dayjs(day).toDate(),
    );
  const hourLabel = (hour: number) =>
    new Intl.DateTimeFormat(locale, { hour: "numeric" }).format(
      dayjs().hour(hour).minute(0).toDate(),
    );
  const percent = (n: number) => (n < 1 ? n.toFixed(1) : String(Math.ceil(n)));

  const header = (
    <SidebarPageHeader
      eyebrow={t("SIDEBAR.WRAPPED")}
      title={t("WRAPPED.TITLE", { year })}
    />
  );

  if (query.isError) {
    return (
      <PageContent>
        {header}
        <p className="text-muted-foreground mt-6 text-sm">
          {t("WRAPPED.ERROR")}
        </p>
      </PageContent>
    );
  }

  if (!data) {
    return (
      <PageContent>
        {header}
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-36 rounded-xl" />
          ))}
        </div>
      </PageContent>
    );
  }

  if (data.requests === 0) {
    return (
      <PageContent>
        {header}
        <div className="bg-card mt-6 flex flex-col items-start gap-3 rounded-xl border p-6">
          <h2 className="text-lg font-semibold">{t("WRAPPED.EMPTY_TITLE")}</h2>
          <p className="text-muted-foreground text-sm">
            {t("WRAPPED.EMPTY_TEXT", { year })}
          </p>
          <Button nativeButton={false} render={<Link href="/token" />}>
            {t("WRAPPED.EMPTY_CTA")}
          </Button>
        </div>
      </PageContent>
    );
  }

  const topModels = data.top_models ?? [];
  const top = topModels[0];
  const topShare = top ? Math.round((top.requests / data.requests) * 100) : 0;
  const novels = Math.max(1, Math.round(data.tokens / TOKENS_PER_NOVEL));
  const shareText = t("WRAPPED.SHARE_TEXT", {
    year,
    requests: number(data.requests),
    tokens: formatTokens(data.tokens, locale),
    model: top?.name ?? "",
    percent: percent(data.top_percent),
  });

  return (
    <PageContent>
      <div className="flex flex-wrap items-end justify-between gap-4">
        {header}
        <CopyButton text={shareText} label={t("WRAPPED.SHARE")} />
      </div>
      <p className="text-muted-foreground mt-2 text-sm">
        {t("WRAPPED.SUBTITLE")}
      </p>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Tile
          accent
          icon="zap"
          label={t("WRAPPED.REQUESTS_LABEL")}
          value={number(data.requests)}
          caption={t("WRAPPED.REQUESTS_CAPTION", { models: data.models })}
        />
        <Tile
          icon="book-open"
          label={t("WRAPPED.TOKENS_LABEL")}
          value={formatTokens(data.tokens, locale)}
          caption={t("WRAPPED.TOKENS_CAPTION", { novels })}
        />
        <Tile
          accent
          icon="trophy"
          label={t("WRAPPED.RANK_LABEL")}
          value={t("WRAPPED.RANK_VALUE", {
            percent: percent(data.top_percent),
          })}
          caption={t("WRAPPED.RANK_CAPTION", { users: number(data.users) })}
        />
        {top && (
          <Tile
            icon="sparkles"
            label={t("WRAPPED.TOP_MODEL_LABEL")}
            value={top.name}
            caption={t("WRAPPED.TOP_MODEL_CAPTION", {
              requests: number(top.requests),
              share: topShare,
            })}
          />
        )}
        <Tile
          icon="calendar"
          label={t("WRAPPED.BUSIEST_DAY_LABEL")}
          value={longDate(data.busiest_day)}
          caption={t("WRAPPED.BUSIEST_DAY_CAPTION", {
            requests: number(data.busiest_day_requests),
          })}
        />
        <Tile
          icon={
            data.favorite_hour < 5 || data.favorite_hour >= 18 ? "moon" : "sun"
          }
          label={t("WRAPPED.HOUR_LABEL")}
          value={hourLabel(data.favorite_hour)}
          caption={t(hourKey(data.favorite_hour))}
        />
        <Tile
          icon="clock"
          label={t("WRAPPED.STREAK_LABEL")}
          value={t("WRAPPED.STREAK_VALUE", { days: data.longest_streak })}
          caption={t("WRAPPED.STREAK_CAPTION", {
            active: number(data.active_days),
            date: longDate(data.first_day),
          })}
        />
        <Tile
          icon="dollar-sign"
          label={t("WRAPPED.SPENT_LABEL")}
          value={renderQuota(data.quota, 2)}
          caption={t("WRAPPED.SPENT_CAPTION")}
        />
      </div>

      {topModels.length > 1 && (
        <div className="bg-card mt-4 rounded-xl border p-6">
          <div className="text-muted-foreground mb-4 flex items-center gap-1.5">
            <Icon name="layers" className="h-3.5 w-3.5" />
            <span className="font-mono text-[10px] tracking-widest uppercase">
              {t("WRAPPED.TOP_MODELS_TITLE")}
            </span>
          </div>
          <ol className="flex flex-col gap-3">
            {topModels.map((m, i) => (
              <li key={m.name} className="flex flex-col gap-1">
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="truncate font-medium">
                    {i + 1}. {m.name}
                  </span>
                  <span className="text-muted-foreground shrink-0 tabular-nums">
                    {number(m.requests)}
                  </span>
                </div>
                <div className="bg-muted h-1.5 overflow-hidden rounded-full">
                  <div
                    className="bg-primary h-full rounded-full"
                    style={{
                      width: `${Math.max(2, (m.requests / (top?.requests || 1)) * 100)}%`,
                    }}
                  />
                </div>
              </li>
            ))}
          </ol>
        </div>
      )}
    </PageContent>
  );
}

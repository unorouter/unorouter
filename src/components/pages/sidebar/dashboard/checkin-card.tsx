"use client";

import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { useAuthQuery } from "@/hooks/auth/auth-hook";
import {
  useCheckinMutation,
  useCheckinStatusQuery,
} from "@/hooks/billing/dashboard-hook";
import { useStatusQuery } from "@/hooks/ops/status-hook";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { dayjs } from "@/lib/utils/format/date";
import { renderQuota } from "@/lib/utils/format/number";
import { Turnstile, type TurnstileInstance } from "@marsidev/react-turnstile";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

const LINK_ACCOUNT_ERROR = "Link a Google, Discord or GitHub account";

type CheckinCardProps = {
  className?: string;
};

export function CheckinCard(props: CheckinCardProps) {
  const t = useTranslations();
  const user = useAuthQuery().data;
  const statusQuery = useStatusQuery();
  const checkinQuery = useCheckinStatusQuery();
  const checkinMutation = useCheckinMutation();
  const [turnstileToken, setTurnstileToken] = useState<string | undefined>();
  const turnstileRef = useRef<TurnstileInstance>(null);
  const [now, setNow] = useState(() => dayjs().unix());

  useEffect(() => {
    const timer = setInterval(() => setNow(dayjs().unix()), 30_000);
    return () => clearInterval(timer);
  }, []);

  const data = checkinQuery.data;
  if (!user || !data?.enabled) return null;

  const turnstileEnabled = !!statusQuery.data?.turnstile_check;
  const turnstileSiteKey = statusQuery.data?.turnstile_site_key;
  const pct = data.rate_limit_pct;
  const boostLeft = data.boost_expires_at - now;
  const boostActive = pct > 0 && boostLeft > 0;
  const checkedIn = data.stats.checked_in_today;
  const linkError =
    checkinMutation.error instanceof Error &&
    checkinMutation.error.message.includes(LINK_ACCOUNT_ERROR);
  const needsLink = pct > 0 && (user.free_verified === false || linkError);

  function handleCheckin() {
    if (turnstileEnabled && !turnstileToken) return;
    checkinMutation.mutate(
      { turnstile: turnstileToken },
      {
        onSuccess: (result) => {
          toast.success(
            result.rate_limit_pct > 0
              ? t("DASHBOARD.CHECKIN.SUCCESS_BOOST", {
                  pct: result.rate_limit_pct,
                })
              : t("DASHBOARD.CHECKIN.SUCCESS_QUOTA", {
                  quota: renderQuota(result.quota_awarded),
                }),
          );
          setNow(dayjs().unix());
        },
        onSettled: () => {
          turnstileRef.current?.reset();
          setTurnstileToken(undefined);
        },
      },
    );
  }

  return (
    <div
      className={cn(
        "flex flex-col gap-3 border border-border bg-card px-4 py-3 sm:flex-row sm:items-center",
        props.className,
      )}
    >
      <div className="flex min-w-0 flex-1 items-start gap-2.5">
        <Icon name="zap" className="mt-0.5 size-4 shrink-0 text-primary" />
        <div className="min-w-0">
          <p className="text-sm font-medium">{t("DASHBOARD.CHECKIN.TITLE")}</p>
          <p className="text-xs text-muted-foreground">
            {pct > 0
              ? t("DASHBOARD.CHECKIN.DESC_BOOST", { pct })
              : t("DASHBOARD.CHECKIN.DESC_QUOTA", {
                  min: renderQuota(data.min_quota),
                  max: renderQuota(data.max_quota),
                })}
          </p>
          {boostActive && (
            <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-primary">
              <Icon name="clock" className="size-3.5" />
              {t("DASHBOARD.CHECKIN.BOOST_ACTIVE", {
                pct,
                hours: Math.floor(boostLeft / 3600),
                minutes: Math.floor((boostLeft % 3600) / 60),
              })}
            </p>
          )}
        </div>
      </div>

      <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
        {needsLink ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-muted-foreground">
              {t("DASHBOARD.CHECKIN.LINK_HINT")}
            </span>
            <Button
              size="sm"
              variant="outline"
              nativeButton={false}
              render={
                <Link
                  href={{
                    pathname: "/settings",
                    query: { section: "connections" },
                  }}
                />
              }
            >
              {t("DASHBOARD.CHECKIN.LINK_ACTION")}
            </Button>
          </div>
        ) : checkedIn ? (
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Icon name="circle-check" className="size-3.5 text-green-500" />
            {t("DASHBOARD.CHECKIN.DONE_TODAY")}
          </span>
        ) : (
          <>
            <Button
              size="sm"
              onClick={handleCheckin}
              disabled={
                checkinMutation.isPending ||
                (turnstileEnabled && !turnstileToken)
              }
            >
              <Icon name="zap" data-icon="inline-start" className="size-4" />
              {t("DASHBOARD.CHECKIN.BUTTON")}
            </Button>
            {turnstileEnabled && turnstileSiteKey && (
              <Turnstile
                ref={turnstileRef}
                siteKey={turnstileSiteKey}
                onSuccess={setTurnstileToken}
                onExpire={() => setTurnstileToken(undefined)}
                options={{ size: "flexible" }}
              />
            )}
          </>
        )}
      </div>
    </div>
  );
}

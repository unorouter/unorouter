"use client";

import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { useAuthQuery } from "@/hooks/auth/auth-hook";
import { useOAuthBind } from "@/hooks/auth/oauth-bind-hook";
import { useHydrated } from "@/hooks/ui/use-hydrated";
import { cn } from "@/lib/utils";
import { dayjs } from "@/lib/utils/format/date";
import { connectNudgeSnoozedAtom } from "@/store/client-store";
import { useAtomValue, useSetAtom } from "jotai";
import { useTranslations } from "next-intl";

const SNOOZE_SECONDS = 14 * 86400;

type ConnectNudgeProps = {
  className?: string;
};

export function ConnectNudge(props: ConnectNudgeProps) {
  const t = useTranslations();
  const hydrated = useHydrated();
  const user = useAuthQuery().data;
  const oauthBind = useOAuthBind();
  const snoozed = useAtomValue(connectNudgeSnoozedAtom);
  const setSnoozed = useSetAtom(connectNudgeSnoozedAtom);

  // An older gateway omits free_verified, which keeps the banner hidden.
  if (!hydrated || !user || user.free_verified !== false) return null;
  const snoozedAt = snoozed[String(user.id)] ?? 0;
  if (dayjs().unix() - snoozedAt < SNOOZE_SECONDS) return null;

  const status = oauthBind.status;
  const showDiscord = !!status?.discord_oauth && !user.discord_id;
  const showGithub = !!status?.github_oauth && !user.github_id;
  if (!showDiscord && !showGithub) return null;

  return (
    <div
      className={cn(
        "border-primary/30 bg-primary/5 flex flex-col gap-3 rounded-lg border px-4 py-3 sm:flex-row sm:items-center",
        props.className,
      )}
    >
      <div className="flex min-w-0 flex-1 items-start gap-2.5">
        <Icon
          name="shield-check"
          className="text-primary mt-0.5 size-4 shrink-0"
        />
        <div className="min-w-0">
          <p className="text-sm font-medium">{t("CONNECT_NUDGE.TITLE")}</p>
          <p className="text-muted-foreground text-xs">
            {t("CONNECT_NUDGE.DESCRIPTION")}
          </p>
        </div>
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        {showDiscord && (
          <Button
            size="sm"
            disabled={oauthBind.pending !== null}
            onClick={() => void oauthBind.bind("discord")}
          >
            <Icon
              name="brand-discord"
              data-icon="inline-start"
              className="size-4"
            />
            {t("CONNECT_NUDGE.LINK_DISCORD")}
          </Button>
        )}
        {showGithub && (
          <Button
            size="sm"
            variant="outline"
            disabled={oauthBind.pending !== null}
            onClick={() => void oauthBind.bind("github")}
          >
            <Icon
              name="brand-github"
              data-icon="inline-start"
              className="size-4"
            />
            {t("CONNECT_NUDGE.LINK_GITHUB")}
          </Button>
        )}
        <Button
          size="sm"
          variant="ghost"
          onClick={() =>
            setSnoozed({ ...snoozed, [String(user.id)]: dayjs().unix() })
          }
        >
          {t("CONNECT_NUDGE.LATER")}
        </Button>
      </div>
    </div>
  );
}

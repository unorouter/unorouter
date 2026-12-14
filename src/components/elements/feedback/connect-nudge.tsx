"use client";

import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { useAuthQuery } from "@/hooks/auth/auth-hook";
import { useOAuthBind } from "@/hooks/auth/oauth-bind-hook";
import { useHydrated } from "@/hooks/ui/use-hydrated";
import { cn } from "@/lib/utils";
import type { UserSelfData } from "@/openapi";
import { connectNudgeDismissedAtom } from "@/store/client-store";
import { useAtomValue, useSetAtom } from "jotai";
import { useTranslations } from "next-intl";

// Mirrors new-api's HasIdentity, where a GitHub account too new to vouch is flagged in the user setting.
function githubVouched(user: UserSelfData): boolean {
  if (!user.github_id) return false;
  try {
    const setting: unknown = JSON.parse(user.setting || "{}");
    return !(
      typeof setting === "object" &&
      setting !== null &&
      "unvouched_github" in setting &&
      setting.unvouched_github === true
    );
  } catch {
    return true;
  }
}

function needsLinkedLogin(user: UserSelfData): boolean {
  if (user.used_quota > 0) return false;
  const linked = [
    user.discord_id,
    user.wechat_id,
    user.google_id,
    user.oidc_id,
    user.telegram_id,
    user.linux_do_id,
  ].some(Boolean);
  return !linked && !githubVouched(user);
}

type ConnectNudgeProps = {
  className?: string;
};

export function ConnectNudge(props: ConnectNudgeProps) {
  const t = useTranslations();
  const hydrated = useHydrated();
  const user = useAuthQuery().data;
  const oauthBind = useOAuthBind();
  const dismissed = useAtomValue(connectNudgeDismissedAtom);
  const setDismissed = useSetAtom(connectNudgeDismissedAtom);

  if (!hydrated || dismissed || !user || !needsLinkedLogin(user)) return null;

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
        <Button size="sm" variant="ghost" onClick={() => setDismissed(true)}>
          {t("CONNECT_NUDGE.LATER")}
        </Button>
      </div>
    </div>
  );
}

"use client";

import { Button } from "@/components/ui/button";
import { GlassAuthCard } from "@/components/ui/glass-auth-card";
import { Icon } from "@/components/ui/icon";
import { Link } from "@/i18n/navigation";
import { APP_VALUES } from "@/lib/config/constants";
import { env } from "@/lib/config/env";
import {
  getScopeMeta,
  getScopeTranslationKey,
  type ScopeKind,
} from "@/lib/config/discovery/oauth-scopes";
import { useTranslations } from "next-intl";

type ConsentFormProps = {
  callbackId: string;
  clientId: string;
  scope: string;
};

const KIND_BADGE: Record<ScopeKind, string> = {
  read: "bg-emerald-500/10 text-emerald-400 ring-emerald-500/20",
  write: "bg-amber-500/10 text-amber-700 dark:text-amber-400 ring-amber-500/20",
  danger: "bg-rose-500/10 text-rose-400 ring-rose-500/20",
};

export function ConsentForm(props: ConsentFormProps) {
  const t = useTranslations();

  const PROTOCOL_SCOPES = new Set(["openid", "offline_access"]);
  const allScopes = props.scope
    .split(/\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const scopes = allScopes.filter((s) => !PROTOCOL_SCOPES.has(s));
  const hasOfflineAccess = allScopes.includes("offline_access");

  const submitUrl = `${env.apiUrl}/oauth/v1/authorize/${encodeURIComponent(props.callbackId)}`;

  const invalid = !props.callbackId || !props.clientId;

  if (invalid) {
    return (
      <GlassAuthCard title={t("AUTH.CONSENT.INVALID_TITLE")}>
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            {t("AUTH.CONSENT.INVALID")}
          </p>
          <Link
            href="/dashboard"
            className="inline-flex h-11 w-full items-center justify-center rounded-2xl border border-input bg-background text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground"
          >
            {t("AUTH.CONSENT.RETURN_HOME")}
          </Link>
        </div>
      </GlassAuthCard>
    );
  }

  return (
    <GlassAuthCard className="max-w-lg">
      <div className="mb-6 flex flex-col items-center gap-3 text-center">
        <div className="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary ring-1 ring-primary/20">
          <Icon name="shield-check" className="size-6" />
        </div>
        <h1 className="text-2xl font-semibold text-foreground sm:text-3xl">
          {t("AUTH.CONSENT.TITLE")}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t("AUTH.CONSENT.DESCRIPTION", {
            clientId: props.clientId,
            appName: APP_VALUES.appName,
          })}
        </p>
      </div>

      <div className="mb-6 flex items-center gap-3 rounded-2xl bg-muted/40 px-4 py-3 ring-1 ring-border/60">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-background ring-1 ring-border">
          <Icon name="pencil" className="size-4 text-muted-foreground" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs tracking-wide text-muted-foreground uppercase">
            {t("AUTH.CONSENT.REQUESTING_APP")}
          </p>
          <p className="truncate font-mono text-sm text-foreground">
            {props.clientId}
          </p>
        </div>
      </div>

      <div className="mb-6 space-y-3">
        <p className="text-sm font-medium text-foreground">
          {t("AUTH.CONSENT.SCOPES_LABEL")}
        </p>
        <ul className="space-y-2">
          {scopes.map((scope) => {
            const key = getScopeTranslationKey(scope);
            const meta = getScopeMeta(scope);
            return (
              <li
                key={scope}
                className="flex items-start gap-3 rounded-xl border border-border/60 bg-card/50 px-3 py-2.5"
              >
                <span
                  className={`flex size-8 shrink-0 items-center justify-center rounded-lg ring-1 ${KIND_BADGE[meta.kind]}`}
                >
                  <Icon name={meta.icon} className="size-4" />
                </span>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="text-sm leading-tight text-foreground">
                    {key
                      ? t(key, {
                          appName: APP_VALUES.appName,
                        })
                      : scope}
                  </p>
                  <p className="font-mono text-[11px] text-muted-foreground">
                    {scope}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="mb-6 space-y-2 rounded-2xl border border-border/60 bg-muted/30 px-4 py-3">
        <div className="flex items-center gap-2">
          <Icon name="credit-card" className="size-4 text-muted-foreground" />
          <p className="text-sm font-medium text-foreground">
            {t("AUTH.CONSENT.LIMITS_TITLE")}
          </p>
        </div>
        <p className="text-xs leading-relaxed text-muted-foreground">
          {t("AUTH.CONSENT.LIMITS_NOTE")}
        </p>
      </div>

      <form
        method="POST"
        action={submitUrl}
        className="flex flex-col gap-3 sm:flex-row-reverse"
      >
        <Button
          type="submit"
          name="consented"
          value="true"
          className="h-11 flex-1 rounded-2xl"
        >
          {t("AUTH.CONSENT.APPROVE")}
        </Button>
        <Button
          type="submit"
          name="consented"
          value="false"
          variant="outline"
          className="h-11 flex-1 rounded-2xl"
        >
          {t("AUTH.CONSENT.DENY")}
        </Button>
      </form>

      <p className="mt-6 text-center text-xs text-muted-foreground">
        {hasOfflineAccess
          ? t("AUTH.CONSENT.SECURITY_NOTE_PERSISTENT")
          : t("AUTH.CONSENT.SECURITY_NOTE")}
      </p>
    </GlassAuthCard>
  );
}

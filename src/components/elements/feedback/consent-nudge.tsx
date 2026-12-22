"use client";

import { ProviderConsentDialog } from "@/components/elements/model/provider-consent-panel";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { useAuthQuery } from "@/hooks/auth/auth-hook";
import { useProviderConsentsQuery } from "@/hooks/auth/provider-consent-hook";
import { useHydrated } from "@/hooks/ui/use-hydrated";
import { cn } from "@/lib/utils";
import { dayjs } from "@/lib/utils/format/date";
import {
  consentNudgeSnoozedAtom,
  consentPromptAtom,
  NUDGE_SNOOZE_SECONDS,
  snoozeConsentNudgeAtom,
} from "@/store/client-store";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { useTranslations } from "next-intl";

// The gateway refuses a model until its providers have consent, so the question
// comes with the key instead of as the first API error.
export function ConsentNudge(props: { className?: string }) {
  const t = useTranslations();
  const hydrated = useHydrated();
  const user = useAuthQuery().data;
  const consentsQuery = useProviderConsentsQuery(!!user);
  const snoozed = useAtomValue(consentNudgeSnoozedAtom);
  const snooze = useSetAtom(snoozeConsentNudgeAtom);
  const [open, setOpen] = useAtom(consentPromptAtom);

  const missing = (consentsQuery.data?.providers ?? []).filter(
    (p) => p.active && p.status === "missing",
  );
  if (!hydrated || !user || missing.length === 0) return null;
  if (user.customer_type === "business") return null;
  const snoozedAt = snoozed[String(user.id)] ?? 0;
  const hidden = dayjs().unix() - snoozedAt < NUDGE_SNOOZE_SECONDS;

  return (
    <>
      {!hidden && (
        <div
          className={cn(
            "border-warning/40 bg-warning/10 flex flex-col gap-3 rounded-lg border px-4 py-3 sm:flex-row sm:items-center",
            props.className,
          )}
        >
          <div className="flex min-w-0 flex-1 items-start gap-2.5">
            <Icon
              name="shield-check"
              className="mt-0.5 size-4 shrink-0 text-warning"
            />
            <div className="min-w-0">
              <p className="text-sm font-medium">{t("CONSENT_NUDGE.TITLE")}</p>
              <p className="text-xs text-muted-foreground">
                {t("CONSENT_NUDGE.DESCRIPTION", { count: missing.length })}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <Button size="sm" onClick={() => setOpen(true)}>
              {t("CONSENT_NUDGE.REVIEW")}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => snooze(user.id)}>
              {t("CONNECT_NUDGE.LATER")}
            </Button>
          </div>
        </div>
      )}
      <ProviderConsentDialog
        open={open}
        aliases={missing.map((p) => p.alias)}
        onClose={() => setOpen(false)}
      />
    </>
  );
}

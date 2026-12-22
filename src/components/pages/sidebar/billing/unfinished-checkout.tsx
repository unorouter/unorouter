"use client";

import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import {
  useCheckoutFeedbackMutation,
  useTopUpHistoryQuery,
} from "@/hooks/billing/billing-hook";
import { useBillingActions } from "@/hooks/ui/use-billing-actions";
import { useHydrated } from "@/hooks/ui/use-hydrated";
import type { TranslationKey } from "@/lib/config/constants";
import { cn } from "@/lib/utils";
import { dayjs } from "@/lib/utils/format/date";
import {
  CHECKOUT_REASONS,
  type CheckoutReason,
} from "@/lib/validation/checkout-feedback";
import { checkoutNoticeClosedAtom } from "@/store/client-store";
import { useAtom } from "jotai";
import { useTranslations } from "next-intl";
import { useState } from "react";

const OPEN_STATUSES = ["pending", "expired", "failed"];
// Most payments are credited within two minutes.
const SETTLE_SECONDS = 120;
const SHOW_SECONDS = 86400;

const REASON_KEYS = {
  method_missing: "BILLING.UNFINISHED.REASON.METHOD_MISSING",
  payment_failed: "BILLING.UNFINISHED.REASON.PAYMENT_FAILED",
  fees: "BILLING.UNFINISHED.REASON.FEES",
  not_ready: "BILLING.UNFINISHED.REASON.NOT_READY",
  other: "BILLING.UNFINISHED.REASON.OTHER",
} satisfies Record<CheckoutReason, TranslationKey>;

const METHOD_KEYS = {
  card: "BILLING.PAYMENT_METHOD.CARD",
  stripe: "BILLING.PAYMENT_METHOD.STRIPE",
  paypal: "BILLING.PAYMENT_METHOD.PAYPAL",
  crypto: "BILLING.PAYMENT_METHOD.CRYPTO",
  digistore: "BILLING.PAYMENT_METHOD.DIGISTORE",
} as const satisfies Record<string, TranslationKey>;

// What the gateway stores as payment_method for each tab.
const STORED_METHOD: Record<string, string> = {
  creem: "card",
  freemius: "paypal",
  nowpayments: "crypto",
};

export function UnfinishedCheckout(props: { className?: string }) {
  const t = useTranslations();
  const hydrated = useHydrated();
  const billing = useBillingActions();
  const feedbackMutation = useCheckoutFeedbackMutation();
  const [closedId, setClosedId] = useAtom(checkoutNoticeClosedAtom);
  const [answered, setAnswered] = useState(false);
  const historyQuery = useTopUpHistoryQuery(
    { p: 1, page_size: 5 },
    { refetchInterval: 30_000 },
  );

  const last = [...(historyQuery.data?.items ?? [])].sort(
    (a, b) => b.create_time - a.create_time,
  )[0];
  if (!hydrated || !last || last.id === closedId) return null;
  const age = dayjs().unix() - last.create_time;
  if (!OPEN_STATUSES.includes(last.status)) return null;
  if (age < SETTLE_SECONDS || age > SHOW_SECONDS) return null;

  const orderId = last.id;
  const used = STORED_METHOD[last.payment_method] ?? last.payment_method;
  const others = billing.availableMethods.filter((m) => m !== used);

  function answer(reason: CheckoutReason) {
    setAnswered(true);
    feedbackMutation.mutate({ body: { reason, method: used } });
  }

  return (
    <section
      className={cn(
        "border-warning/40 bg-warning/10 relative space-y-4 border p-4",
        props.className,
      )}
    >
      <Button
        size="icon-xs"
        variant="ghost"
        className="absolute top-3 right-3"
        aria-label={t("BILLING.UNFINISHED.CLOSE")}
        onClick={() => setClosedId(orderId)}
      >
        <Icon name="x" className="size-3.5" />
      </Button>
      <div className="pr-8">
        <p className="text-sm font-medium">
          {t("BILLING.UNFINISHED.TITLE", { amount: last.money.toFixed(2) })}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          {t("BILLING.UNFINISHED.DESCRIPTION")}
        </p>
      </div>
      {others.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted-foreground">
            {t("BILLING.UNFINISHED.OTHER_METHOD")}
          </span>
          {others.map((method) => (
            <Button
              key={method}
              size="xs"
              variant="outline"
              onClick={() => {
                billing.choosePaymentMethod(method);
                document
                  .getElementById("topup")
                  ?.scrollIntoView({ behavior: "smooth", block: "start" });
              }}
            >
              {t(METHOD_KEYS[method])}
            </Button>
          ))}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2 border-t border-warning/30 pt-3">
        <span className="text-xs text-muted-foreground">
          {answered
            ? t("BILLING.UNFINISHED.THANKS")
            : t("BILLING.UNFINISHED.QUESTION")}
        </span>
        {!answered &&
          CHECKOUT_REASONS.map((reason) => (
            <Button
              key={reason}
              size="xs"
              variant="secondary"
              onClick={() => answer(reason)}
            >
              {t(REASON_KEYS[reason])}
            </Button>
          ))}
      </div>
    </section>
  );
}

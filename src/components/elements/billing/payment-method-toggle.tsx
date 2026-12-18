"use client";

import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useBillingActions } from "@/hooks/ui/use-billing-actions";
import type { TranslationKey } from "@/lib/types";
import type { PaymentMethod } from "@/store/client-store";
import { useTranslations } from "next-intl";
import Image from "next/image";

// Provider names are brands, identical in every language.
const PAYMENT_TABS = [
  {
    method: "card",
    logo: "/images/payments/creem.png",
    provider: "Creem",
    labelKey: "BILLING.PAYMENT_METHOD.CARD",
  },
  {
    method: "stripe",
    logo: "/images/payments/stripe.svg",
    provider: "Stripe",
    labelKey: "BILLING.PAYMENT_METHOD.STRIPE",
  },
  {
    method: "paypal",
    logo: "/images/payments/freemius.png",
    provider: "Freemius",
    labelKey: "BILLING.PAYMENT_METHOD.PAYPAL",
  },
  {
    method: "crypto",
    logo: "/images/payments/nowpayments.png",
    provider: "NOWPayments",
    labelKey: "BILLING.PAYMENT_METHOD.CRYPTO",
  },
  {
    method: "digistore",
    logo: "/images/payments/digistore24.svg",
    provider: "Digistore24",
    labelKey: "BILLING.PAYMENT_METHOD.DIGISTORE",
  },
] as const satisfies readonly {
  method: PaymentMethod;
  provider: string;
  logo: string;
  labelKey: TranslationKey;
}[];

export function PaymentMethodToggle(props: {
  centered?: boolean;
  compact?: boolean;
}) {
  const t = useTranslations();
  const billing = useBillingActions();

  if (billing.availableMethods.length < 2) return null;

  return (
    <div
      className={
        props.centered
          ? "flex min-w-0 flex-col items-center space-y-2"
          : "min-w-0 space-y-2"
      }
    >
      {!props.compact && (
        <p className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
          {t("BILLING.PAYMENT_METHOD.LABEL")}
        </p>
      )}
      <Tabs
        className="min-w-0"
        value={billing.paymentMethod ?? ""}
        onValueChange={(value) => {
          const method = billing.availableMethods.find((m) => m === value);
          if (method) billing.choosePaymentMethod(method);
        }}
      >
        {/* Provider on top, its payment methods below, so a buyer sees which checkout each tab opens. Wraps on a phone instead of widening. */}
        <TabsList className="h-auto max-w-full flex-wrap group-data-horizontal/tabs:h-auto [&>button]:h-auto [&>button]:flex-none [&>button]:flex-col [&>button]:items-start [&>button]:gap-0 [&>button]:py-1.5">
          {PAYMENT_TABS.filter((tab) =>
            billing.availableMethods.includes(tab.method),
          ).map((tab) => (
            <TabsTrigger key={tab.method} value={tab.method}>
              <span className="flex items-center gap-1.5 text-xs font-semibold">
                <Image
                  src={tab.logo}
                  alt=""
                  width={14}
                  height={14}
                  unoptimized
                  className="size-3.5 shrink-0"
                />
                {tab.provider}
                {billing.fromPartner && tab.method === "card" && (
                  <span className="bg-primary text-primary-foreground px-1 py-px text-[9px] font-medium tracking-wide uppercase">
                    {t("BILLING.PAYMENT_METHOD.RECOMMENDED")}
                  </span>
                )}
              </span>
              <span className="text-muted-foreground text-[10px] font-normal">
                {t(tab.labelKey)}
              </span>
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      {billing.fromPartner && billing.availableMethods.includes("card") && (
        <p className="text-primary text-xs">
          {t("BILLING.PAYMENT_METHOD.PARTNER_NOTE")}
        </p>
      )}
    </div>
  );
}

"use client";

import { PaymentMethodToggle } from "@/components/elements/billing/payment-method-toggle";
import { PageHeader } from "@/components/elements/content/page-header";
import {
  PricingCard,
  type PricingFeature,
} from "@/components/elements/content/pricing-card";
import { Icon } from "@/components/ui/icon";
import { env } from "@/lib/config/env";
import { useAuthQuery } from "@/hooks/auth/auth-hook";
import { useHydrated } from "@/hooks/ui/use-hydrated";
import { useSubscriptionPlansQuery } from "@/hooks/billing/subscription-hook";
import { useBillingActions } from "@/hooks/ui/use-billing-actions";
import { Link, useRouter } from "@/i18n/navigation";
import { useLoginRedirect } from "@/hooks/auth/use-login-redirect";
import { PERIOD_WORD_KEYS } from "@/lib/api/subscription";
import { type TranslationKey } from "@/lib/config/constants";
import { useState } from "react";
import type { SubscriptionPlanDTO } from "@/openapi";
import { useTranslations } from "next-intl";

type TopUpOption = {
  key: string;
  amount: number;
  charged?: number;
  handler: () => void;
};

const TIER_KEYS: Partial<Record<number, TranslationKey>> = {
  10: "PRICING.TIER.0",
  20: "PRICING.TIER.1",
  50: "PRICING.TIER.2",
  100: "PRICING.TIER.3",
  200: "PRICING.TIER.4",
};
const POPULAR_PRICE = 50;

const CUSTOM_MIN = 1;
const CUSTOM_MAX = 100000;

export function Pricing() {
  const t = useTranslations();
  const router = useRouter();
  const loginRedirect = useLoginRedirect();
  const redirectToLogin = () => loginRedirect("/pricing");
  const authQuery = useAuthQuery();
  const plansQuery = useSubscriptionPlansQuery();
  const billing = useBillingActions();
  const plans = plansQuery.data ?? [];
  const hydrated = useHydrated();
  const isLoggedIn = hydrated && !!authQuery.data;
  const topUpInfo = billing.topUpInfo;
  const [customAmount, setCustomAmount] = useState("");
  const authed = (pay: () => void) => (isLoggedIn ? pay : redirectToLogin);

  // Creem still requires a product_id even for a custom amount.
  const customTopUpProductId =
    billing.cardRail === "creem"
      ? ((topUpInfo?.creemProducts ?? [])
          .filter((p) => p.price > 0)
          .sort((a, b) => a.price - b.price)[0]?.productId ?? "")
      : "";

  const cryptoCustomEnabled =
    billing.paymentMethod === "crypto" && billing.enableNowPayments;
  const showCustomField = !!customTopUpProductId || cryptoCustomEnabled;

  const payCustom = authed(() =>
    cryptoCustomEnabled
      ? billing.payNowPayments(Number(customAmount))
      : billing.payCreem(customTopUpProductId, Number(customAmount), true),
  );

  const parsedCustom = Number(customAmount);
  const customValid =
    customAmount.trim() !== "" &&
    Number.isFinite(parsedCustom) &&
    (!cryptoCustomEnabled || Number.isInteger(parsedCustom)) &&
    parsedCustom >= CUSTOM_MIN &&
    parsedCustom <= CUSTOM_MAX;

  const customCharged = cryptoCustomEnabled
    ? parsedCustom
    : billing.creemChargedAmount(parsedCustom);

  const handleSubscribe = (plan: SubscriptionPlanDTO) =>
    authed(() =>
      billing.subscribe(plan, {
        onUnauthorized: () => router.push("/billing"),
      }),
    );

  function buildTopUpOptions(): TopUpOption[] {
    if (!topUpInfo) return [];

    if (billing.paymentMethod === "crypto" && billing.enableNowPayments) {
      return (topUpInfo.amount_options ?? []).map((amount) => ({
        key: `nowpayments-${amount}`,
        amount,
        handler: authed(() => billing.payNowPayments(amount)),
      }));
    }

    if (billing.paymentMethod === "paypal" && billing.enablePayPal) {
      return billing.payPalAmounts.map((amount) => ({
        key: `paypal-${amount}`,
        amount,
        handler: authed(() => billing.payPayPal(amount)),
      }));
    }

    if (billing.paymentMethod === "digistore" && billing.enableDigistore) {
      return billing.digistoreAmounts.map((amount) => ({
        key: `digistore-${amount}`,
        amount,
        handler: authed(() => billing.payDigistore(amount)),
      }));
    }

    if (billing.cardRail === "creem" && topUpInfo.creemProducts.length > 0) {
      return topUpInfo.creemProducts.map((product) => ({
        key: product.productId,
        amount: product.price,
        charged: billing.creemChargedAmount(product.price),
        handler: authed(() =>
          billing.payCreem(product.productId, product.price),
        ),
      }));
    }

    if (billing.cardRail === "stripe") {
      return (topUpInfo.amount_options ?? []).map((amount) => ({
        key: `stripe-${amount}`,
        amount,
        handler: authed(() => billing.payStripe(amount)),
      }));
    }

    return [];
  }

  function buildFeatures(plan: SubscriptionPlanDTO): PricingFeature[] {
    const pct = plan.plan.free_rate_limit_window_pct;
    const credit = {
      label:
        plan.estimated_total_usd === plan.plan.price_amount * 2
          ? t("PRICING.FEATURE.CREDIT")
          : t("PRICING.FEATURE.CREDIT_AMOUNT", {
              paid: `$${plan.plan.price_amount}`,
              credit: `$${plan.estimated_total_usd}`,
            }),
    };
    if (pct <= 0) return [credit];
    return [
      credit,
      {
        label:
          pct >= 100
            ? t("PRICING.FEATURE.NO_FREE_WAIT")
            : t("PRICING.FEATURE.FREE_WAIT", { percent: String(pct) }),
        note: t("PRICING.FEATURE.FREE_WAIT_NOTE"),
      },
    ];
  }

  function deliveryLabelFor(plan: SubscriptionPlanDTO): string | undefined {
    const periodKey = PERIOD_WORD_KEYS[plan.plan.quota_reset_period];
    if (plan.quota_per_reset_usd <= 0 || !periodKey) return undefined;
    return t("PRICING.CARD.DELIVERED", {
      amount: `$${plan.quota_per_reset_usd}`,
      period: t(periodKey),
    });
  }

  function resetNoteFor(plan: SubscriptionPlanDTO): string | undefined {
    const periodKey = PERIOD_WORD_KEYS[plan.plan.quota_reset_period];
    if (plan.quota_per_reset_usd <= 0 || !periodKey) return undefined;
    return t("PRICING.CARD.RESET_NOTE", { period: t(periodKey) });
  }

  const topUpOptions = buildTopUpOptions();

  return (
    <section className="relative z-10 border-t border-border/50 pt-24 pb-16">
      <div className="mx-auto max-w-360 px-6">
        <PageHeader
          badge={t("HOME.PRICING.LABEL")}
          badgeIcon="zap"
          title={t("PRICING.TITLE")}
          subtitle={t("PRICING.SUBTITLE")}
          className="mb-16"
        />

        {topUpOptions.length > 0 && (
          <div className="mx-auto mb-12 max-w-2xl">
            <div className="mb-4 text-center">
              <p className="font-mono text-[10px] tracking-[0.2em] text-emerald-700 uppercase dark:text-emerald-400">
                {t("PRICING.TOPUP.STEP")}
              </p>
              <h2 className="mt-2 font-mono text-sm font-bold tracking-widest text-foreground uppercase">
                {t("PRICING.TOPUP.LABEL")}
              </h2>
              <p className="mt-2 font-mono text-xs text-muted-foreground">
                {t("PRICING.TOPUP.DESC")}
              </p>
            </div>
            <div className="mb-6 flex justify-center">
              <PaymentMethodToggle centered />
            </div>
            <div className="mx-auto flex max-w-xl flex-wrap justify-center gap-2">
              {topUpOptions.map((option) => (
                <button
                  key={option.key}
                  type="button"
                  onClick={option.handler}
                  disabled={billing.isTopUpMutating}
                  className="flex min-w-20 cursor-pointer flex-col items-center justify-center border border-border px-4 py-2.5 font-mono text-sm font-bold text-foreground tabular-nums transition-colors hover:border-foreground/50 disabled:opacity-50"
                >
                  ${option.amount}
                  {option.charged && option.charged > option.amount ? (
                    <span className="text-[10px] font-normal text-muted-foreground">
                      {t("BILLING.TOPUP.ACTUAL_PAYMENT")} $
                      {option.charged.toFixed(2)}
                    </span>
                  ) : null}
                </button>
              ))}
            </div>
            {billing.cardRail === "creem" && (
              <p className="mt-3 text-center text-xs text-muted-foreground">
                {t("BILLING.TOPUP.CARD_NEXT")}
              </p>
            )}
            {billing.paymentMethod === "digistore" &&
              billing.enableDigistore && (
                <p className="mt-3 text-center font-mono text-[10px] text-muted-foreground">
                  {t("BILLING.TOPUP.DIGISTORE_VAT")}
                </p>
              )}
            {showCustomField && (
              <div className="mx-auto mt-2 flex max-w-xl items-center justify-center gap-2">
                <div className="flex items-center border border-border px-3 py-2 transition-colors focus-within:border-foreground/50">
                  <span className="font-mono text-sm text-muted-foreground">
                    $
                  </span>
                  <input
                    type="number"
                    inputMode="decimal"
                    min={CUSTOM_MIN}
                    max={CUSTOM_MAX}
                    step={cryptoCustomEnabled ? "1" : "0.01"}
                    value={customAmount}
                    onChange={(e) => setCustomAmount(e.target.value)}
                    placeholder={String(CUSTOM_MIN)}
                    className="w-24 bg-transparent pl-1 font-mono text-sm font-bold text-foreground tabular-nums outline-none"
                  />
                </div>
                <button
                  type="button"
                  disabled={!customValid || billing.isTopUpMutating}
                  onClick={payCustom}
                  className="flex cursor-pointer items-center justify-center border border-border px-4 py-2.5 font-mono text-sm font-bold text-foreground transition-colors hover:border-foreground/50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {t("BILLING.TOPUP.PAY")}
                </button>
              </div>
            )}
            {showCustomField && customValid && customCharged > parsedCustom && (
              <p className="mt-2 text-center font-mono text-[10px] text-muted-foreground">
                {t("BILLING.TOPUP.ACTUAL_PAYMENT")} ${customCharged.toFixed(2)}
              </p>
            )}
            <p className="mt-3 text-center font-mono text-[10px] tracking-wider text-muted-foreground uppercase">
              {t("PRICING.TOPUP.FOOTNOTE")}
            </p>
            <p className="mt-1 text-center font-mono text-[10px] text-muted-foreground">
              <Link href="/refund" className="underline underline-offset-2">
                {t("PRICING.TOPUP.REFUND")}
              </Link>
            </p>
            {env.discordUrl && (
              <a
                href={env.discordUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-flex w-full items-center justify-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-foreground"
              >
                <Icon name="brand-discord" className="h-3.5 w-3.5" />
                {t("PRICING.DISCORD")}
              </a>
            )}
          </div>
        )}

        {topUpOptions.length > 0 && plans.length > 0 && (
          <div className="mx-auto mb-12 max-w-2xl border-t border-border/50 pt-10 text-center">
            <h2 className="font-mono text-sm font-bold tracking-wide text-foreground">
              {t("PRICING.BRIDGE.TITLE")}
            </h2>
            <p className="mx-auto mt-2 max-w-md font-mono text-xs leading-relaxed text-muted-foreground">
              {t("PRICING.BRIDGE.DESC")}
            </p>
            <Icon
              name="chevron-down"
              className="mx-auto mt-4 h-5 w-5 animate-bounce text-emerald-500/70"
            />
          </div>
        )}

        {plans.length > 0 && (
          <p className="mb-6 text-center font-mono text-[10px] tracking-[0.2em] text-emerald-700 uppercase dark:text-emerald-400">
            {t("PRICING.PLANS.STEP")}
          </p>
        )}

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {plans.map((plan) => {
            const tierKey = TIER_KEYS[plan.plan.price_amount];
            const name = tierKey ? t(tierKey) : plan.plan.title;

            return (
              <PricingCard
                key={plan.plan.id}
                name={name}
                price={plan.plan.price_amount}
                value={plan.estimated_total_usd}
                deliveryLabel={deliveryLabelFor(plan)}
                resetNote={resetNoteFor(plan)}
                popular={plan.plan.price_amount === POPULAR_PRICE}
                features={buildFeatures(plan)}
                cta={t("PRICING.CTA")}
                onSubscribe={handleSubscribe(plan)}
                disabled={billing.isSubMutating}
              />
            );
          })}
        </div>
        {plans.length > 0 && (
          <p className="mt-6 text-center font-mono text-xs text-muted-foreground">
            {t("PRICING.PLANS.FALLBACK")}
          </p>
        )}
      </div>
    </section>
  );
}

"use client";

import { useAuthUser } from "@/hooks/auth/auth-hook";
import { useTopUpInfoQuery } from "@/hooks/billing/billing-hook";
import { useApiMutation } from "@/lib/react-query/hooks";
import { rpc } from "@/lib/rpc";
import { handleElysia, safeJsonParse } from "@/lib/utils/base";
import type { SubscriptionPlanDTO } from "@/openapi";
import {
  choosePaymentMethodAtom,
  paymentMethodAtom,
  paymentMethodChosenAtom,
  type PaymentMethod,
} from "@/store/client-store";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import { useLocale } from "next-intl";
import { PARTNER_CODE_KEY } from "@/lib/config/constants";
import { getCookie } from "cookies-next/client";
import { useEffect, useSyncExternalStore } from "react";

type SubscribeOptions = { onUnauthorized?: () => void };

const core = rpc.api.billing.core;

// Same tab on purpose: this runs after the mutation resolves, outside the
// click gesture, and mobile browsers silently block window.open there. The
// checkout was created and nothing opened; one user reached 67 pending orders.
function openPayLink(url: string | undefined) {
  if (url) window.location.assign(url);
}

function useCheckoutMutation() {
  return useApiMutation({
    mutationFn: (start: () => Promise<string | undefined>) => start(),
    onSuccess: openPayLink,
  });
}

// Which checkout serves the card style tabs. Undefined for crypto, PayPal and Digistore.
function resolveCardRail(
  method: PaymentMethod | undefined,
  enableStripe: boolean,
  enableCreem: boolean,
): "stripe" | "creem" | undefined {
  if (method === "stripe") return enableStripe ? "stripe" : undefined;
  if (method !== "card") return undefined;
  if (enableCreem) return "creem";
  return enableStripe ? "stripe" : undefined;
}

// The time zone, not the visitor's country header: the pricing page is cached for everyone at the edge.
const STRIPE_FIRST_TIME_ZONES = new Set([
  "Asia/Kolkata",
  "Asia/Calcutta",
  "America/Araguaina",
  "America/Bahia",
  "America/Belem",
  "America/Boa_Vista",
  "America/Campo_Grande",
  "America/Cuiaba",
  "America/Eirunepe",
  "America/Fortaleza",
  "America/Maceio",
  "America/Manaus",
  "America/Noronha",
  "America/Porto_Velho",
  "America/Recife",
  "America/Rio_Branco",
  "America/Santarem",
  "America/Sao_Paulo",
]);

function noopSubscribe() {
  return () => {};
}

export function useBillingActions() {
  const topUpInfoQuery = useTopUpInfoQuery();
  const subMutation = useCheckoutMutation();
  const topUpMutation = useCheckoutMutation();
  const [storedMethod, setPaymentMethod] = useAtom(paymentMethodAtom);
  const methodChosen = useAtomValue(paymentMethodChosenAtom);
  const choosePaymentMethod = useSetAtom(choosePaymentMethodAtom);
  const locale = useLocale();

  const topUpInfo = topUpInfoQuery.data;
  const enableStripe = topUpInfo?.enable_stripe_topup ?? false;
  const enableCreem = topUpInfo?.enable_creem_topup ?? false;
  const enableNowPayments = topUpInfo?.enable_nowpayments_topup ?? false;
  const enableCard = enableStripe || enableCreem;
  const enableCrypto = enableNowPayments;
  // PayPal runs through Freemius, which sells fixed priced amounts only.
  const enablePayPal = topUpInfo?.enable_freemius_topup ?? false;
  const payPalAmounts = topUpInfo?.freemius_amounts ?? [];
  const payPalSubscriptionPlans = topUpInfo?.freemius_subscription_plans ?? [];
  // Digistore24 sells one fixed priced product per amount and per plan, VAT on top.
  const enableDigistore = topUpInfo?.enable_digistore_topup ?? false;
  const digistoreAmounts = topUpInfo?.digistore_amounts ?? [];
  const digistoreSubscriptionPlans =
    topUpInfo?.digistore_subscription_plans ?? [];
  const discount = topUpInfo?.discount ?? {};
  const creemFeeFixed = topUpInfo?.creem_fee_fixed ?? 0;
  const creemFeePercent = topUpInfo?.creem_fee_percent ?? 0;
  const creemFeeThreshold = topUpInfo?.creem_fee_threshold ?? 0;

  // The cookie is client only, so the server snapshot is false and hydration matches.
  const partnerCookie = useSyncExternalStore(
    noopSubscribe,
    () => Boolean(getCookie(PARTNER_CODE_KEY)),
    () => false,
  );
  // The gateway keeps the partner code on the account, so the hint survives another device.
  const authUser = useAuthUser();
  const fromPartner =
    partnerCookie ||
    Boolean(
      safeJsonParse<{ creem_affiliate_code?: string }>(authUser?.setting, {})
        .creem_affiliate_code,
    );
  // A partner only earns on the Creem card rail, so a partner buyer gets no other card checkout. Crypto stays for those without a card.
  const partnerCardOnly = fromPartner && enableCreem;

  const availableMethods: PaymentMethod[] = [];
  if (enableCard) availableMethods.push("card");
  // With Creem off the card tab already runs on Stripe, a second tab would repeat it.
  if (enableStripe && enableCreem && !partnerCardOnly)
    availableMethods.push("stripe");
  if (enablePayPal && !partnerCardOnly) availableMethods.push("paypal");
  if (enableCrypto) availableMethods.push("crypto");
  if (enableDigistore && !partnerCardOnly) availableMethods.push("digistore");

  // Pix and UPI buyers would not look for them under "card".
  const inPixOrUpiCountry = useSyncExternalStore(
    noopSubscribe,
    () =>
      STRIPE_FIRST_TIME_ZONES.has(
        Intl.DateTimeFormat().resolvedOptions().timeZone,
      ),
    () => false,
  );
  const preferStripe =
    (inPixOrUpiCountry || locale === "pt-BR" || locale === "hi") &&
    availableMethods.includes("stripe");
  // Undefined until the offered methods are known, so the tab never flips under a click.
  const paymentMethod: PaymentMethod | undefined = !topUpInfo
    ? undefined
    : !methodChosen && preferStripe
      ? "stripe"
      : storedMethod;

  const cardRail = resolveCardRail(paymentMethod, enableStripe, enableCreem);

  // The stored choice can outlive its provider being switched off upstream, so
  // fall back to the first one still offered.
  const firstAvailable = availableMethods[0];
  const methodOffered =
    !!paymentMethod && availableMethods.includes(paymentMethod);
  useEffect(() => {
    if (!topUpInfo || methodOffered || !firstAvailable) return;
    setPaymentMethod(firstAvailable);
  }, [topUpInfo, methodOffered, firstAvailable, setPaymentMethod]);

  function discountFactor(amount: number): number | undefined {
    return discount[String(amount)];
  }

  function discountedAmount(amount: number): number {
    const factor = discountFactor(amount);
    return factor ? Math.round(amount * factor * 100) / 100 : amount;
  }

  function chargedWithFee(
    credited: number,
    fixed: number,
    percent: number,
    threshold: number,
  ): number {
    if (credited <= 0) return credited;
    if (threshold > 0 && credited > threshold) return credited;
    const billed = credited * (1 + percent) + fixed;
    return Math.max(credited, Math.ceil(billed * 100) / 100);
  }

  function creemChargedAmount(amount: number): number {
    return chargedWithFee(
      amount,
      creemFeeFixed,
      creemFeePercent,
      creemFeeThreshold,
    );
  }

  function discountSavings(amount: number): number {
    return Math.round((amount - discountedAmount(amount)) * 100) / 100;
  }

  function subscribe(plan: SubscriptionPlanDTO, opts?: SubscribeOptions) {
    const body = { plan_id: plan.plan.id };
    const sub = core.subscription;
    const crypto =
      enableNowPayments &&
      (paymentMethod === "crypto" || (!enableStripe && !enableCreem));
    if (
      paymentMethod === "paypal" &&
      enablePayPal &&
      payPalSubscriptionPlans.includes(plan.plan.id)
    )
      subMutation.mutate(
        async () => handleElysia(await sub["freemius-pay"].post(body)).pay_link,
      );
    else if (
      paymentMethod === "digistore" &&
      enableDigistore &&
      digistoreSubscriptionPlans.includes(plan.plan.id)
    )
      subMutation.mutate(
        async () =>
          handleElysia(await sub["digistore-pay"].post(body)).pay_link,
      );
    else if (crypto)
      subMutation.mutate(
        async () =>
          handleElysia(await sub["nowpayments-pay"].post(body)).pay_link,
      );
    else if (cardRail === "stripe")
      subMutation.mutate(
        async () => handleElysia(await sub["stripe-pay"].post(body)).pay_link,
      );
    else if (enableCreem)
      subMutation.mutate(
        async () =>
          handleElysia(await sub["creem-pay"].post(body)).checkout_url,
      );
    else if (enableStripe)
      subMutation.mutate(
        async () => handleElysia(await sub["stripe-pay"].post(body)).pay_link,
      );
    else opts?.onUnauthorized?.();
  }

  function payStripe(amount: number) {
    const returnUrl = new URL(window.location.href);
    returnUrl.hash = "";
    const cancel_url = returnUrl.toString();
    returnUrl.searchParams.set("topup", "success");
    const success_url = returnUrl.toString();
    topUpMutation.mutate(
      async () =>
        handleElysia(
          await core["stripe-pay"].post({
            amount,
            payment_method: "stripe",
            success_url,
            cancel_url,
          }),
        ).pay_link,
    );
  }

  function payCreem(productId: string, amount?: number, custom?: boolean) {
    topUpMutation.mutate(
      async () =>
        handleElysia(
          await core["creem-pay"].post({
            product_id: productId,
            payment_method: "creem",
            ...(custom && amount ? { amount } : {}),
          }),
        ).checkout_url,
    );
  }

  function payNowPayments(amount: number) {
    topUpMutation.mutate(
      async () =>
        handleElysia(
          await core["nowpayments-pay"].post({
            amount,
            payment_method: "nowpayments",
          }),
        ).pay_link,
    );
  }

  function payPayPal(amount: number) {
    topUpMutation.mutate(
      async () =>
        handleElysia(
          await core["freemius-pay"].post({
            amount,
            payment_method: "freemius",
          }),
        ).pay_link,
    );
  }

  function payDigistore(amount: number) {
    topUpMutation.mutate(
      async () =>
        handleElysia(
          await core["digistore-pay"].post({
            amount,
            payment_method: "digistore",
          }),
        ).pay_link,
    );
  }

  return {
    fromPartner,
    topUpInfo,
    enableStripe,
    enableCreem,
    enableNowPayments,
    enablePayPal,
    payPalAmounts,
    enableDigistore,
    digistoreAmounts,
    enableCard,
    availableMethods,
    paymentMethod,
    choosePaymentMethod,
    cardRail,
    isSubMutating: subMutation.isPending,
    isTopUpMutating: topUpMutation.isPending,
    subscribe,
    payStripe,
    payCreem,
    payNowPayments,
    payPayPal,
    payDigistore,
    discountedAmount,
    discountSavings,
    creemChargedAmount,
  };
}

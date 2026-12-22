import { t, type Static } from "elysia";

const checkoutReason = t.UnionEnum([
  "method_missing",
  "payment_failed",
  "fees",
  "not_ready",
  "other",
]);

export type CheckoutReason = Static<typeof checkoutReason>;

export const CHECKOUT_REASONS: readonly CheckoutReason[] = checkoutReason.enum;

export const checkoutFeedbackBody = t.Object({
  reason: checkoutReason,
  method: t.String({ maxLength: 32, pattern: "^[a-z0-9_-]*$" }),
});

import { logger } from "@/lib/utils/logger";
import { checkoutFeedbackBody } from "@/lib/validation/checkout-feedback";
import { rateLimit } from "@/server/rate-limit";
import { Elysia } from "elysia";

// Counted from the logs. Carries no user, account or order on purpose.
export const checkoutFeedbackRoute = new Elysia({
  prefix: "/checkout-feedback",
}).post(
  "/",
  ({ body }) => {
    logger.info("unfinished checkout", {
      context: "checkout.feedback",
      reason: body.reason,
      method: body.method,
    });
    return { success: true };
  },
  {
    beforeHandle: rateLimit("checkout-feedback", 5),
    body: checkoutFeedbackBody,
  },
);

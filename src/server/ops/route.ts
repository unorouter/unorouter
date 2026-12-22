import { Elysia } from "elysia";
import { badgeRoute } from "./badge/route";
import { checkoutFeedbackRoute } from "./checkout-feedback/route";
import { clientReportRoute } from "./client-report/route";
import { contactRoute } from "./contact/route";
import { drainRoute } from "./drain/route";
import { healthRoute } from "./health/route";
import { logsRoute } from "./logs/route";
import { statsRoute } from "./stats/route";

export const opsDomainRoute = new Elysia({ prefix: "/ops" })
  .use(badgeRoute)
  .use(checkoutFeedbackRoute)
  .use(clientReportRoute)
  .use(contactRoute)
  .use(drainRoute)
  .use(healthRoute)
  .use(logsRoute)
  .use(statsRoute);

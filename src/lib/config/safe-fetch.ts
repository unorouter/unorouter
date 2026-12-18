import { msg } from "@/lib/config/constants";
import { env } from "@/lib/config/env";
import { createSafeFetch, type RefusalCode } from "@unorouter/safe-fetch";

// Remote fetch for URLs a user or provider chooses. Private and reserved
// addresses are refused here and again by the cluster network
// (CiliumClusterwideNetworkPolicy private-egress-deny in infra).

// Our own zones resolve to Cloudflare like any site, but a request from a node
// arrives at the gateway as trusted with the caller's address lost, which made
// custom-forward an anonymous relay into every host we run.
const OWN_DOMAINS = [
  ...new Set(
    [env.apiOrigin, env.siteOrigin].map((o) =>
      new URL(o).hostname.split(".").slice(-2).join("."),
    ),
  ),
];

const MESSAGES = {
  INVALID_URL: "ERRORS.INVALID_URL",
  BLOCKED_URL: "ERRORS.BLOCKED_URL",
  UPSTREAM_FETCH_FAILED: "ERRORS.UPSTREAM_FETCH_FAILED",
  RESPONSE_TOO_LARGE: "ERRORS.RESPONSE_TOO_LARGE",
} as const satisfies Record<RefusalCode, string>;

export const {
  safeFetchStream,
  safeFetchRaw,
  safeFetchBytes,
  safeFetchFollow,
  safeFetchStreamFollow,
} = createSafeFetch({
  blockedDomains: OWN_DOMAINS,
  message: (code) => msg(MESSAGES[code]),
});

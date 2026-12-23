import { OAUTH_ERROR_QUERY } from "@/lib/config/constants";

interface SignupOrigin {
  signup_source?: string;
  signup_landing?: string;
}

// Memory only, never a cookie or storage: the privacy policy promises that.
let origin: SignupOrigin | undefined;

function campaign(params: URLSearchParams): string {
  return ["utm_source", "utm_medium", "utm_campaign"]
    .map((name) => params.get(name))
    .filter((value) => !!value)
    .join(":")
    .toLowerCase()
    .replace(/[^a-z0-9._:/-]+/g, "-")
    .slice(0, 96);
}

function referrerHost(): string {
  if (!URL.canParse(document.referrer)) return "";
  return new URL(document.referrer).hostname.replace(/^www\./, "");
}

export function captureSignupOrigin(): void {
  if (origin) return;
  origin = {};
  const params = new URLSearchParams(window.location.search);
  const host = referrerHost();
  // A reload of our own page or the way back from a login provider is not an arrival.
  if (
    host === window.location.hostname.replace(/^www\./, "") ||
    params.has(OAUTH_ERROR_QUERY)
  )
    return;
  origin = {
    signup_source: campaign(params) || host || undefined,
    signup_landing: window.location.pathname.slice(0, 128),
  };
}

export function signupOrigin(): SignupOrigin {
  return origin ?? {};
}

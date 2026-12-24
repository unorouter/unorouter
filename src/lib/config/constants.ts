import {
  AE,
  BR,
  CN,
  DE,
  ES,
  FR,
  ID,
  IL,
  IN,
  IT,
  JP,
  KR,
  PL,
  RU,
  TR,
  TW,
  US,
  VN,
} from "country-flag-icons/react/3x2";
import type { Locale } from "next-intl";
import type { FunctionComponent, SVGAttributes } from "react";
import type { DashToUnderscore, TranslationKey } from "../types";
import { env } from "./env";
export { ParamError } from "../types";
export type { TranslationKey } from "../types";
export {
  dollarsToQuota,
  quotaToDollars,
  renderQuota,
} from "../utils/format/number";

export const IS_DEV = process.env.NODE_ENV === "development";

export const THIRTY_DAY_CACHE = {
  next: { revalidate: 60 * 60 * 24 * 30 },
} as const;

// providerOptions under any other key are silently discarded.
export const CHAT_PROVIDER_NAME = "unorouter";

export const NEW_API_USER = "New-Api-User";
export const SECURITY_PROOF_HEADER = "X-Security-Proof";
export const ACCESS_TOKEN_COOKIE = "access_token" as const;
export const USER_ID_COOKIE = "user-id" as const;
export const EDGE_SESSION_COOKIE = "edge-session" as const;
export const USER_THEME_COOKIE = "user-theme" as const;
// Same exclusions as the Cloudflare anonymous HTML cache rule.
export const PERSONAL_COOKIES = [
  ACCESS_TOKEN_COOKIE,
  USER_ID_COOKIE,
  USER_THEME_COOKIE,
];
export const LOCALE_COOKIE = "NEXT_LOCALE" as const;
export const AUTH_REDIRECT_COOKIE = "auth_redirect" as const;
// The OAuth state this browser started; a login code minted for any other flow is refused.
export const OAUTH_FLOW_COOKIE = "oauth_flow" as const;
// The bind state this browser started, readable by the gateway host, which finishes
// the bind before this site sees the code.
export const OAUTH_BIND_FLOW_COOKIE = "oauth_bind_flow" as const;
// The 2FA challenge an OAuth login still owes, handed from the callback to the login form.
export const LOGIN_CHALLENGE_COOKIE = "login_challenge" as const;
// Identifies a logged-out browser for its free model consents, nothing else.
export const GUEST_ID_COOKIE = "guest-id" as const;
export const GUEST_ID_MAX_AGE = 60 * 60 * 24 * 365;
export const AUTH_REDIRECT_QUERY = "redirect" as const;
export const OAUTH_ERROR_QUERY = "oauth_error" as const;
// The OAuth step-up window reports back on this channel: a provider page with
// its own opener policy severs window.opener, a same-origin channel survives it.
export const OAUTH_VERIFY_CHANNEL = "oauth-verify" as const;
export const OAUTH_VERIFY_QUERY = "verify" as const;

export const RESEND_COOLDOWN_SECONDS = 60;
export const AFF_CODE_KEY = "aff" as const;
// Creem affiliate partners. Matches the 180 day attribution window of the Creem program.
export const PARTNER_CODE_KEY = "partner" as const;
export const PARTNER_COOKIE_MAX_AGE = 60 * 60 * 24 * 180;
export const CREEM_PARTNER_JOIN_URL =
  "https://affiliates.creem.io/join/unorouter" as const;
// Set when the partner link arrived from a paid ad click, the shape of brand bidding.
export const PARTNER_PAID_CLICK_KEY = "partner_paid" as const;
export const PAID_CLICK_PARAMS = [
  "gclid",
  "gbraid",
  "wbraid",
  "gad_source",
  "fbclid",
  "msclkid",
  "ttclid",
] as const;
export function affLink(code?: string) {
  return code ? `${env.appUrl}/?${AFF_CODE_KEY}=${code}` : env.appUrl;
}

export const SERVER_URL_KEY = "x-url" as const;

export const COOKIE_MAX_AGE = 60 * 60 * 24 * 30; // 30d

// Must track new-api's AccessTokenTTL (30d): longer leaves a logged-in UI that 401s.
export const ACCESS_TOKEN_FALLBACK_MAX_AGE = COOKIE_MAX_AGE;

export const FAR_FUTURE = 4102444800; // 2100-01-01

export const PAGE_SIZE = 20;
export const PAGE_SIZE_OPTIONS = [10, 20, 50, 100] as const;

export const GUEST_USER_ID = 0;

export const RETENTION_MS = 30 * 24 * 60 * 60 * 1000;

export const LOCALES = [
  "en",
  "de",
  "fr",
  "it",
  "es",
  "pt-BR",
  "ja",
  "ko",
  "ru",
  "tr",
  "ar",
  "he",
  "hi",
  "id",
  "pl",
  "vi",
  "zh-CN",
  "zh-TW",
] as const;

export const NATIVE_VERSION = `${env.appName.toLowerCase()}.1.0` as const;
export const ORPG_EXTENSION_KEY = `_${env.appName.toLowerCase()}_extension`;
export const ORPG_VERSION = "orpg.3.0";

type LocaleCode = Uppercase<DashToUnderscore<(typeof LOCALES)[number]>>;

export const LANGUAGES: {
  code: LocaleCode;
  locale: Locale;
  Flag: FunctionComponent<SVGAttributes<SVGElement>>;
  ogLocale: string;
}[] = [
  { code: "EN", locale: "en", Flag: US, ogLocale: "en-US" },
  { code: "DE", locale: "de", Flag: DE, ogLocale: "de-DE" },
  { code: "FR", locale: "fr", Flag: FR, ogLocale: "fr-FR" },
  { code: "IT", locale: "it", Flag: IT, ogLocale: "it-IT" },
  { code: "ES", locale: "es", Flag: ES, ogLocale: "es-ES" },
  { code: "PT_BR", locale: "pt-BR", Flag: BR, ogLocale: "pt-BR" },
  { code: "JA", locale: "ja", Flag: JP, ogLocale: "ja-JP" },
  { code: "KO", locale: "ko", Flag: KR, ogLocale: "ko-KR" },
  { code: "RU", locale: "ru", Flag: RU, ogLocale: "ru-RU" },
  { code: "TR", locale: "tr", Flag: TR, ogLocale: "tr-TR" },
  { code: "AR", locale: "ar", Flag: AE, ogLocale: "ar-AE" },
  { code: "HE", locale: "he", Flag: IL, ogLocale: "he-IL" },
  { code: "HI", locale: "hi", Flag: IN, ogLocale: "hi-IN" },
  { code: "ID", locale: "id", Flag: ID, ogLocale: "id-ID" },
  { code: "PL", locale: "pl", Flag: PL, ogLocale: "pl-PL" },
  { code: "VI", locale: "vi", Flag: VN, ogLocale: "vi-VN" },
  { code: "ZH_CN", locale: "zh-CN", Flag: CN, ogLocale: "zh-CN" },
  { code: "ZH_TW", locale: "zh-TW", Flag: TW, ogLocale: "zh-TW" },
];

export const msg = <T extends TranslationKey>(key: T): T => key;

// Shape only: callers still confirm with `t.has`, since errors and alerts carry
// either a msg() key or provider prose.
export const isTranslationKey = (value: string): value is TranslationKey =>
  /^[A-Z][A-Z0-9_]*(\.[A-Z0-9_]+)+$/.test(value);

export const APP_VALUES = {
  appName: env.appName,
  appDomain: new URL(env.appUrl).hostname.replace(/^www\./, ""),
  supportEmail: env.supportEmail,
};

export const NONE_VALUE = "__none__";
// Must match what groupHeader() drops in server/constants.ts.
export const AUTO_GROUP = "auto";

export const UID_ALPHABET =
  "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";

export const IMAGE_MAX_DIM = 2048;
export const WALLPAPER_MAX_DIM_TOUCH = 1280;

export const UNKNOWN_MODEL_OUTPUT_CAP = 4096;

export const CONTEXT_SAFETY_MARGIN = 2048;

export const DEFAULT_CHAT_MEMORY = 200;

export const MAX_CHAT_MEMORY = 1000;
export const MIN_CONTEXT_TOKENS = 1024;
export const MAX_CONTEXT_TOKENS = 2_000_000;

export const DEFAULT_AUTHOR_NOTE_DEPTH = 4;

export const WEB_SEARCH_TIMEOUT_MS = 12_000;
export const MAX_RECURSIVE_LOREBOOK_PASSES = 3;

// Older chats ran with the character activation settings and lorebook budgets
// under 1500 ignored, and keep doing so.
export const LORE_LIMITS_SINCE = Date.UTC(2026, 11, 25);
export const LEGACY_LORE_BUDGET_FLOOR = 1500;

export const TITLE_SYSTEM_PROMPT = `Generate a concise title (max 8 words) for this conversation based on the user's message.
The title MUST be in the same language as the user's message.
Return only the title text, no quotes or formatting.`;

export const UTILITY_RACE_MODELS = [
  "gpt-oss-20b:free",
  "gpt-oss-120b:free",
  "mercury-3:free",
] as const;

export const TITLE_FALLBACK_MAX_CHARS = 60;

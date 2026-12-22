import {
  jotaiCookieStorage,
  storeFieldAtom,
} from "@/lib/config/table/table-storage";
import { OS } from "@/lib/types/enums";
import { dayjs } from "@/lib/utils/format/date";
import { atom } from "jotai";
import { atomWithStorage } from "jotai/utils";

export const CLIENT_STORE_KEY = "client-store";

export type PaymentMethod =
  | "card"
  | "stripe"
  | "crypto"
  | "paypal"
  | "digistore";

type ClientState = {
  apiKey: string | null;
  apiKeyRevealed: boolean;
  os: OS | undefined;
  paymentMethod: PaymentMethod;
  // Unrelated writes persist the default method, so only this tells a real pick apart.
  paymentMethodChosen: boolean;
  sidebarOpen: boolean;
  expanded: Record<string, boolean>;
  // Unix seconds of the last "Later" per user id, so a shared browser keeps each account's choice.
  connectNudgeSnoozed: Record<string, number>;
  consentNudgeSnoozed: Record<string, number>;
  // The last unfinished top-up whose notice was closed.
  checkoutNoticeClosed: number;
};

const INITIAL_CLIENT_STATE: ClientState = {
  apiKey: null,
  apiKeyRevealed: false,
  os: OS.WINDOWS,
  paymentMethod: "card",
  paymentMethodChosen: false,
  sidebarOpen: true,
  expanded: {},
  connectNudgeSnoozed: {},
  consentNudgeSnoozed: {},
  checkoutNoticeClosed: 0,
};

const clientStoreAtom = atomWithStorage<ClientState>(
  CLIENT_STORE_KEY,
  INITIAL_CLIENT_STATE,
  jotaiCookieStorage,
);

const field = <K extends keyof ClientState>(key: K) =>
  storeFieldAtom(clientStoreAtom, INITIAL_CLIENT_STATE, key);

export const apiKeyAtom = field("apiKey");
export const apiKeyRevealedAtom = field("apiKeyRevealed");
export const osAtom = field("os");
export const paymentMethodAtom = field("paymentMethod");
export const paymentMethodChosenAtom = field("paymentMethodChosen");

export const choosePaymentMethodAtom = atom(
  null,
  (get, set, method: PaymentMethod) => {
    set(clientStoreAtom, {
      ...get(clientStoreAtom),
      paymentMethod: method,
      paymentMethodChosen: true,
    });
  },
);
export const sidebarOpenAtom = field("sidebarOpen");
export const connectNudgeSnoozedAtom = field("connectNudgeSnoozed");
export const consentNudgeSnoozedAtom = field("consentNudgeSnoozed");
export const checkoutNoticeClosedAtom = field("checkoutNoticeClosed");
// Set after a key was created, so the consent question follows right away.
export const consentPromptAtom = atom(false);

export const NUDGE_SNOOZE_SECONDS = 14 * 86400;

// Expired entries are dropped on every write so the cookie stays small.
const snoozeAtom = (key: "connectNudgeSnoozed" | "consentNudgeSnoozed") =>
  atom(null, (get, set, userId: number) => {
    const now = dayjs().unix();
    const state = get(clientStoreAtom);
    const kept = Object.fromEntries(
      Object.entries(state[key] ?? {}).filter(
        (entry) => now - entry[1] < NUDGE_SNOOZE_SECONDS,
      ),
    );
    set(clientStoreAtom, {
      ...state,
      [key]: { ...kept, [String(userId)]: now },
    });
  });

export const snoozeConnectNudgeAtom = snoozeAtom("connectNudgeSnoozed");
export const snoozeConsentNudgeAtom = snoozeAtom("consentNudgeSnoozed");

export function obfuscateApiKey(key: string) {
  const prefix = key.slice(0, 6);
  const suffix = key.slice(-3);
  return `${prefix}...${suffix}`;
}

export const expandedNavAtom = atom(
  (get) => get(clientStoreAtom).expanded ?? INITIAL_CLIENT_STATE.expanded,
);

export const toggleNavigationAtom = atom(null, (get, set, key: string) => {
  const state = get(clientStoreAtom);
  const expanded = state.expanded ?? INITIAL_CLIENT_STATE.expanded;
  set(clientStoreAtom, {
    ...state,
    expanded: { ...expanded, [key]: !expanded[key] },
  });
});

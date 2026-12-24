import type { Pathname } from "@/i18n/routing";
import type { TranslationKey } from "@/lib/config/constants";
import { env } from "@/lib/config/env";
import type { IconName } from "@/lib/config/icons/icon-map";
import type { DocI18nPrefix } from "@/lib/types";
import type { OS } from "@/lib/types/enums";
import type { IntegrationColor, IntegrationIconKey } from "./integration-types";

export type SetupCategory = "coding" | "roleplay" | "general" | "cli";

export interface SetupCompatibility {
  chatCompletions?: boolean;
  messages?: boolean;
  responses?: boolean;
  streaming?: boolean;
  toolCalling?: boolean;
  images?: boolean;
}

export interface SetupStep {
  titleKey: TranslationKey;
  bodyKey: TranslationKey;
  code?: { lang: string; value: string };
  /** Per-OS command for this step, rendered as OS tabs in place. */
  osCode?: Record<OS, { lang: string; value: string }>;
  image?: {
    src: string;
    width: number;
    height: number;
    altKey: TranslationKey;
  };
}

export interface SetupGuide {
  slug: string;
  href: Pathname;
  i18nPrefix: DocI18nPrefix;
  kind: "cli" | "rp" | "general";
  category: SetupCategory;
  titleKey: TranslationKey;
  subtitleKey: TranslationKey;
  badgeKey: TranslationKey;
  iconKey: IntegrationIconKey;
  logoSrc?: string;
  logoBg?: boolean;
  logoMono?: boolean;
  color: IntegrationColor;
  baseUrl: string;
  apiPath?: string;
  compatibility: SetupCompatibility;
  recommendedModels: string[];
  steps: SetupStep[];
  install?: {
    titleKey: TranslationKey;
    descKey: TranslationKey;
    /** Guide the <guide> tag in descKey links to. */
    guideSlug?: string;
    steps: SetupStep[];
  };
  extension?: {
    titleKey: TranslationKey;
    descKey: TranslationKey;
    href: string;
    steps: SetupStep[];
  };
  /** Short definition shown above the overview, also emitted as FAQ schema. */
  definition?: { titleKey: TranslationKey; bodyKey: TranslationKey };
  /** Measured picks for this client, refreshed by hand with the month in measuredKey. */
  picks?: {
    titleKey: TranslationKey;
    measuredKey: TranslationKey;
    columnKeys: TranslationKey[];
    rows: {
      useKey: TranslationKey;
      model: string;
      usdPer100: number;
      seconds: number;
      successPct: number;
    }[];
    adviceKeys: TranslationKey[];
  };
  gotchaKeys?: TranslationKey[];
  errors?: {
    titleKey: TranslationKey;
    descKey: TranslationKey;
    hintKey: TranslationKey;
    items: { id: string; titleKey: TranslationKey; bodyKey: TranslationKey }[];
  };
  faq?: { questionKey: TranslationKey; answerKey: TranslationKey }[];
  quickStart?: Record<OS, string>;
  quickConfig?: string;
  customComponent?: "cc-switch" | "claude-code";
}

function guideColor(c: string): IntegrationColor {
  return {
    accent: `text-${c}-500`,
    badge: `bg-${c}-600 text-white`,
    border: `border-${c}-600/20`,
    glow: `bg-${c}-600/20`,
    bg: `bg-${c}-600/5`,
    ring: `border-${c}-600/30 hover:bg-${c}-600 hover:border-${c}-600`,
    arrow: `text-${c}-500 group-hover:text-white`,
    line: `bg-${c}-600/40`,
  };
}

// Answers on chat completions only and may pick a model without tools.
const FREE_GUIDE_MODEL = "free-auto";
const FREE_AGENT_MODEL = "nemotron-3.5-lightning-30b-a3b:free";
const PAID_GUIDE_MODEL = "claude-sonnet-5-5";
const HARNESS_GUIDE_MODEL = "deepseek-v4.1-flash";
const GUIDE_MODEL_IDS = `${FREE_GUIDE_MODEL}
${PAID_GUIDE_MODEL}`;

export const SETUP_GUIDES: SetupGuide[] = [
  {
    slug: "librechat",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "librechat" },
    },
    i18nPrefix: "DOCS.LIBRECHAT",
    kind: "general",
    category: "general",
    titleKey: "DOCS.LIBRECHAT.TITLE",
    subtitleKey: "DOCS.LIBRECHAT.SUBTITLE",
    badgeKey: "DOCS.LIBRECHAT.BADGE",
    iconKey: "librechat",
    logoSrc: "/images/icons/librechat.svg",
    color: guideColor("green"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      streaming: true,
      toolCalling: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.LIBRECHAT.STEP_1_TITLE",
        bodyKey: "DOCS.LIBRECHAT.STEP_1_DESC",
        code: {
          lang: "yaml",
          value: `version: 1.3.19
endpoints:
  custom:
    - name: '${env.appName}'
      apiKey: '\${UNOROUTER_API_KEY}'
      baseURL: '${env.apiUrl}/v1'
      models:
        default: ['${FREE_GUIDE_MODEL}']
        fetch: true
      titleConvo: true
      modelDisplayLabel: '${env.appName}'`,
        },
      },
      {
        titleKey: "DOCS.LIBRECHAT.STEP_2_TITLE",
        bodyKey: "DOCS.LIBRECHAT.STEP_2_DESC",
        code: {
          lang: "bash",
          value: `UNOROUTER_API_KEY=YOUR_API_KEY`,
        },
      },
      {
        titleKey: "DOCS.LIBRECHAT.STEP_MOUNT_TITLE",
        bodyKey: "DOCS.LIBRECHAT.STEP_MOUNT_DESC",
        code: {
          lang: "yaml",
          value: `services:
  api:
    volumes:
      - type: bind
        source: ./librechat.yaml
        target: /app/librechat.yaml`,
        },
      },
      {
        titleKey: "DOCS.LIBRECHAT.STEP_3_TITLE",
        bodyKey: "DOCS.LIBRECHAT.STEP_3_DESC",
        code: {
          lang: "bash",
          value: `docker compose down
docker compose up -d`,
        },
      },
    ],
    gotchaKeys: [
      "DOCS.LIBRECHAT.TS_1_DESC",
      "DOCS.LIBRECHAT.TS_2_DESC",
      "DOCS.LIBRECHAT.TS_3_DESC",
    ],
  },
  {
    slug: "open-webui",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "open-webui" },
    },
    i18nPrefix: "DOCS.OPEN_WEBUI",
    kind: "general",
    category: "general",
    titleKey: "DOCS.OPEN_WEBUI.TITLE",
    subtitleKey: "DOCS.OPEN_WEBUI.SUBTITLE",
    badgeKey: "DOCS.OPEN_WEBUI.BADGE",
    iconKey: "open-webui",
    color: guideColor("sky"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      streaming: true,
      toolCalling: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.OPEN_WEBUI.STEP_1_TITLE",
        bodyKey: "DOCS.OPEN_WEBUI.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.OPEN_WEBUI.STEP_2_TITLE",
        bodyKey: "DOCS.OPEN_WEBUI.STEP_2_DESC",
      },
      {
        titleKey: "DOCS.OPEN_WEBUI.STEP_3_TITLE",
        bodyKey: "DOCS.OPEN_WEBUI.STEP_3_DESC",
        code: {
          lang: "text",
          value: `API Base URL: ${env.apiUrl}/v1
API Key: YOUR_API_KEY`,
        },
      },
      {
        titleKey: "DOCS.OPEN_WEBUI.STEP_4_TITLE",
        bodyKey: "DOCS.OPEN_WEBUI.STEP_4_DESC",
      },
    ],
    gotchaKeys: [
      "DOCS.OPEN_WEBUI.TS_1_DESC",
      "DOCS.OPEN_WEBUI.TS_2_DESC",
      "DOCS.OPEN_WEBUI.TS_3_DESC",
    ],
  },
  {
    slug: "lobechat",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "lobechat" },
    },
    i18nPrefix: "DOCS.LOBECHAT",
    kind: "general",
    category: "general",
    titleKey: "DOCS.LOBECHAT.TITLE",
    subtitleKey: "DOCS.LOBECHAT.SUBTITLE",
    badgeKey: "DOCS.LOBECHAT.BADGE",
    iconKey: "lobechat",
    color: guideColor("cyan"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      streaming: true,
      toolCalling: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.LOBECHAT.STEP_1_TITLE",
        bodyKey: "DOCS.LOBECHAT.STEP_1_DESC",
        code: {
          lang: "text",
          value: `Provider ID: unorouter
Provider name: ${env.appName}
Request format: OpenAI
Proxy URL: ${env.apiUrl}/v1
API Key: YOUR_API_KEY`,
        },
      },
      {
        titleKey: "DOCS.LOBECHAT.STEP_2_TITLE",
        bodyKey: "DOCS.LOBECHAT.STEP_2_DESC",
      },
      {
        titleKey: "DOCS.LOBECHAT.STEP_3_TITLE",
        bodyKey: "DOCS.LOBECHAT.STEP_3_DESC",
        code: {
          lang: "bash",
          value: `mkdir lobehub && cd lobehub
bash <(curl -fsSL https://lobe.li/setup.sh) -l en`,
        },
      },
      {
        titleKey: "DOCS.LOBECHAT.STEP_4_TITLE",
        bodyKey: "DOCS.LOBECHAT.STEP_4_DESC",
        code: {
          lang: "bash",
          value: `cat >> .env <<'EOF'
OPENAI_API_KEY=YOUR_API_KEY
OPENAI_PROXY_URL=${env.apiUrl}/v1
OPENAI_MODEL_LIST=-all,+YOUR_MODEL_ID
EOF
docker compose up -d`,
        },
      },
    ],
    gotchaKeys: ["DOCS.LOBECHAT.TS_1_DESC", "DOCS.LOBECHAT.TS_2_DESC"],
  },
  {
    slug: "anythingllm",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "anythingllm" },
    },
    i18nPrefix: "DOCS.ANYTHINGLLM",
    kind: "general",
    category: "general",
    titleKey: "DOCS.ANYTHINGLLM.TITLE",
    subtitleKey: "DOCS.ANYTHINGLLM.SUBTITLE",
    badgeKey: "DOCS.ANYTHINGLLM.BADGE",
    iconKey: "anythingllm",
    logoSrc: "/images/icons/anythingllm.svg",
    logoMono: true,
    color: guideColor("purple"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      streaming: true,
      toolCalling: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.ANYTHINGLLM.STEP_1_TITLE",
        bodyKey: "DOCS.ANYTHINGLLM.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.ANYTHINGLLM.STEP_2_TITLE",
        bodyKey: "DOCS.ANYTHINGLLM.STEP_2_DESC",
        code: {
          lang: "text",
          value: `Base URL: ${env.apiUrl}/v1
API Key: YOUR_API_KEY
Selected Model: YOUR_MODEL_ID
Model context window: 50000
Max Tokens: 8192`,
        },
      },
      {
        titleKey: "DOCS.ANYTHINGLLM.STEP_3_TITLE",
        bodyKey: "DOCS.ANYTHINGLLM.STEP_3_DESC",
      },
    ],
    gotchaKeys: ["DOCS.ANYTHINGLLM.TS_1_DESC", "DOCS.ANYTHINGLLM.TS_2_DESC"],
  },
  {
    slug: "cherry-studio",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "cherry-studio" },
    },
    i18nPrefix: "DOCS.CHERRY_STUDIO",
    kind: "general",
    category: "general",
    titleKey: "DOCS.CHERRY_STUDIO.TITLE",
    subtitleKey: "DOCS.CHERRY_STUDIO.SUBTITLE",
    badgeKey: "DOCS.CHERRY_STUDIO.BADGE",
    iconKey: "cherry-studio",
    color: guideColor("rose"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      streaming: true,
      toolCalling: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.CHERRY_STUDIO.STEP_1_TITLE",
        bodyKey: "DOCS.CHERRY_STUDIO.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.CHERRY_STUDIO.STEP_2_TITLE",
        bodyKey: "DOCS.CHERRY_STUDIO.STEP_2_DESC",
        code: {
          lang: "text",
          value: `Provider Name: ${env.appName}
API Key: YOUR_API_KEY
OpenAI: ${env.apiUrl}/v1`,
        },
      },
      {
        titleKey: "DOCS.CHERRY_STUDIO.STEP_3_TITLE",
        bodyKey: "DOCS.CHERRY_STUDIO.STEP_3_DESC",
      },
    ],
    gotchaKeys: [
      "DOCS.CHERRY_STUDIO.TS_1_DESC",
      "DOCS.CHERRY_STUDIO.TS_2_DESC",
    ],
  },
  {
    slug: "typingmind",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "typingmind" },
    },
    i18nPrefix: "DOCS.TYPINGMIND",
    kind: "general",
    category: "general",
    titleKey: "DOCS.TYPINGMIND.TITLE",
    subtitleKey: "DOCS.TYPINGMIND.SUBTITLE",
    badgeKey: "DOCS.TYPINGMIND.BADGE",
    iconKey: "typingmind",
    logoSrc: "/images/icons/typingmind.png",
    color: guideColor("blue"),
    baseUrl: `${env.apiUrl}/v1`,
    apiPath: "/chat/completions",
    compatibility: {
      chatCompletions: true,
      streaming: true,
      toolCalling: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.TYPINGMIND.STEP_1_TITLE",
        bodyKey: "DOCS.TYPINGMIND.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.TYPINGMIND.STEP_2_TITLE",
        bodyKey: "DOCS.TYPINGMIND.STEP_2_DESC",
      },
      {
        titleKey: "DOCS.TYPINGMIND.STEP_3_TITLE",
        bodyKey: "DOCS.TYPINGMIND.STEP_3_DESC",
        image: {
          src: "/images/docs/typingmind-custom-model.webp",
          width: 1476,
          height: 1176,
          altKey: "DOCS.TYPINGMIND.ALT_CUSTOM_MODEL",
        },
        code: {
          lang: "text",
          value: `API Type: OpenAI Chat Completions API
Endpoint URL: ${env.apiUrl}/v1/chat/completions
Authentication Type: API Key via HTTP Header
Header Key: Authorization
Header Value: Bearer YOUR_API_KEY`,
        },
      },
      {
        titleKey: "DOCS.TYPINGMIND.STEP_4_TITLE",
        bodyKey: "DOCS.TYPINGMIND.STEP_4_DESC",
      },
    ],
    gotchaKeys: ["DOCS.TYPINGMIND.TS_1_DESC", "DOCS.TYPINGMIND.TS_2_DESC"],
  },
  {
    slug: "boltai",
    href: { pathname: "/docs/integrations/[slug]", params: { slug: "boltai" } },
    i18nPrefix: "DOCS.BOLTAI",
    kind: "general",
    category: "general",
    titleKey: "DOCS.BOLTAI.TITLE",
    subtitleKey: "DOCS.BOLTAI.SUBTITLE",
    badgeKey: "DOCS.BOLTAI.BADGE",
    iconKey: "boltai",
    logoSrc: "/images/icons/boltai.svg",
    logoMono: true,
    color: guideColor("indigo"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      streaming: true,
      toolCalling: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.BOLTAI.STEP_1_TITLE",
        bodyKey: "DOCS.BOLTAI.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.BOLTAI.STEP_2_TITLE",
        bodyKey: "DOCS.BOLTAI.STEP_2_DESC",
        code: {
          lang: "text",
          value: `Friendly Name: ${env.appName}
API Key: YOUR_API_KEY
Base URL: ${env.apiUrl}/v1`,
        },
      },
      {
        titleKey: "DOCS.BOLTAI.STEP_3_TITLE",
        bodyKey: "DOCS.BOLTAI.STEP_3_DESC",
      },
    ],
    gotchaKeys: ["DOCS.BOLTAI.TS_1_DESC", "DOCS.BOLTAI.TS_2_DESC"],
  },
  {
    slug: "page-assist",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "page-assist" },
    },
    i18nPrefix: "DOCS.PAGE_ASSIST",
    kind: "general",
    category: "general",
    titleKey: "DOCS.PAGE_ASSIST.TITLE",
    subtitleKey: "DOCS.PAGE_ASSIST.SUBTITLE",
    badgeKey: "DOCS.PAGE_ASSIST.BADGE",
    iconKey: "page-assist",
    logoSrc: "/images/icons/page-assist.png",
    logoMono: true,
    color: guideColor("teal"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      streaming: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.PAGE_ASSIST.STEP_1_TITLE",
        bodyKey: "DOCS.PAGE_ASSIST.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.PAGE_ASSIST.STEP_2_TITLE",
        bodyKey: "DOCS.PAGE_ASSIST.STEP_2_DESC",
      },
      {
        titleKey: "DOCS.PAGE_ASSIST.STEP_3_TITLE",
        bodyKey: "DOCS.PAGE_ASSIST.STEP_3_DESC",
        code: {
          lang: "text",
          value: `Provider Name: ${env.appName}
Base URL: ${env.apiUrl}/v1
API Key: YOUR_API_KEY`,
        },
      },
      {
        titleKey: "DOCS.PAGE_ASSIST.STEP_4_TITLE",
        bodyKey: "DOCS.PAGE_ASSIST.STEP_4_DESC",
      },
    ],
    gotchaKeys: ["DOCS.PAGE_ASSIST.TS_1_DESC", "DOCS.PAGE_ASSIST.TS_2_DESC"],
  },
  {
    slug: "chatbox",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "chatbox" },
    },
    i18nPrefix: "DOCS.CHATBOX",
    kind: "general",
    category: "general",
    titleKey: "DOCS.CHATBOX.TITLE",
    subtitleKey: "DOCS.CHATBOX.SUBTITLE",
    badgeKey: "DOCS.CHATBOX.BADGE",
    iconKey: "chatbox",
    logoSrc: "/images/icons/chatbox.png",
    color: guideColor("fuchsia"),
    baseUrl: `${env.apiUrl}/v1`,
    apiPath: "/chat/completions",
    compatibility: {
      chatCompletions: true,
      streaming: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.CHATBOX.STEP_1_TITLE",
        bodyKey: "DOCS.CHATBOX.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.CHATBOX.STEP_2_TITLE",
        bodyKey: "DOCS.CHATBOX.STEP_2_DESC",
      },
      {
        titleKey: "DOCS.CHATBOX.STEP_3_TITLE",
        bodyKey: "DOCS.CHATBOX.STEP_3_DESC",
        code: {
          lang: "text",
          value: `Name: ${env.appName}
API Mode: OpenAI API Compatible
API Host: ${env.apiUrl}/v1
API Path: /chat/completions
API Key: YOUR_API_KEY`,
        },
      },
      {
        titleKey: "DOCS.CHATBOX.STEP_4_TITLE",
        bodyKey: "DOCS.CHATBOX.STEP_4_DESC",
      },
    ],
    gotchaKeys: ["DOCS.CHATBOX.TS_1_DESC", "DOCS.CHATBOX.TS_2_DESC"],
  },
  {
    slug: "big-agi",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "big-agi" },
    },
    i18nPrefix: "DOCS.BIG_AGI",
    kind: "general",
    category: "general",
    titleKey: "DOCS.BIG_AGI.TITLE",
    subtitleKey: "DOCS.BIG_AGI.SUBTITLE",
    badgeKey: "DOCS.BIG_AGI.BADGE",
    iconKey: "big-agi",
    logoSrc: "/images/icons/big-agi.svg",
    logoMono: true,
    color: guideColor("lime"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      streaming: true,
      toolCalling: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.BIG_AGI.STEP_1_TITLE",
        bodyKey: "DOCS.BIG_AGI.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.BIG_AGI.STEP_2_TITLE",
        bodyKey: "DOCS.BIG_AGI.STEP_2_DESC",
        code: {
          lang: "text",
          value: `API Endpoint: ${env.apiUrl}/v1
API Key: YOUR_API_KEY`,
        },
      },
      {
        titleKey: "DOCS.BIG_AGI.STEP_3_TITLE",
        bodyKey: "DOCS.BIG_AGI.STEP_3_DESC",
      },
    ],
    gotchaKeys: ["DOCS.BIG_AGI.TS_1_DESC", "DOCS.BIG_AGI.TS_2_DESC"],
  },
  {
    slug: "jan",
    href: { pathname: "/docs/integrations/[slug]", params: { slug: "jan" } },
    i18nPrefix: "DOCS.JAN",
    kind: "general",
    category: "general",
    titleKey: "DOCS.JAN.TITLE",
    subtitleKey: "DOCS.JAN.SUBTITLE",
    badgeKey: "DOCS.JAN.BADGE",
    iconKey: "jan",
    logoSrc: "/images/icons/jan.png",
    color: guideColor("amber"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      streaming: true,
      toolCalling: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.JAN.STEP_1_TITLE",
        bodyKey: "DOCS.JAN.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.JAN.STEP_2_TITLE",
        bodyKey: "DOCS.JAN.STEP_2_DESC",
        code: {
          lang: "text",
          value: `API format: OpenAI-compatible
Name: ${env.appName}
Base URL: ${env.apiUrl}/v1
API key: YOUR_API_KEY`,
        },
      },
      {
        titleKey: "DOCS.JAN.STEP_3_TITLE",
        bodyKey: "DOCS.JAN.STEP_3_DESC",
      },
      {
        titleKey: "DOCS.JAN.STEP_4_TITLE",
        bodyKey: "DOCS.JAN.STEP_4_DESC",
        code: { lang: "text", value: GUIDE_MODEL_IDS },
      },
    ],
    gotchaKeys: ["DOCS.JAN.GOTCHA_1", "DOCS.JAN.GOTCHA_2"],
  },
  {
    slug: "msty",
    href: { pathname: "/docs/integrations/[slug]", params: { slug: "msty" } },
    i18nPrefix: "DOCS.MSTY",
    kind: "general",
    category: "general",
    titleKey: "DOCS.MSTY.TITLE",
    subtitleKey: "DOCS.MSTY.SUBTITLE",
    badgeKey: "DOCS.MSTY.BADGE",
    iconKey: "msty",
    logoSrc: "/images/icons/msty.png",
    color: guideColor("cyan"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      streaming: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.MSTY.STEP_1_TITLE",
        bodyKey: "DOCS.MSTY.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.MSTY.STEP_2_TITLE",
        bodyKey: "DOCS.MSTY.STEP_2_DESC",
        code: {
          lang: "text",
          value: `Provider: OpenAI-compatible
API Key: YOUR_API_KEY
Endpoint: ${env.apiUrl}/v1`,
        },
      },
      {
        titleKey: "DOCS.MSTY.STEP_3_TITLE",
        bodyKey: "DOCS.MSTY.STEP_3_DESC",
        code: { lang: "text", value: GUIDE_MODEL_IDS },
      },
      {
        titleKey: "DOCS.MSTY.STEP_4_TITLE",
        bodyKey: "DOCS.MSTY.STEP_4_DESC",
      },
    ],
    gotchaKeys: ["DOCS.MSTY.GOTCHA_1", "DOCS.MSTY.GOTCHA_2"],
  },
  {
    slug: "obsidian-copilot",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "obsidian-copilot" },
    },
    i18nPrefix: "DOCS.OBSIDIAN_COPILOT",
    kind: "general",
    category: "general",
    titleKey: "DOCS.OBSIDIAN_COPILOT.TITLE",
    subtitleKey: "DOCS.OBSIDIAN_COPILOT.SUBTITLE",
    badgeKey: "DOCS.OBSIDIAN_COPILOT.BADGE",
    iconKey: "obsidian-copilot",
    color: guideColor("violet"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      streaming: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.OBSIDIAN_COPILOT.STEP_1_TITLE",
        bodyKey: "DOCS.OBSIDIAN_COPILOT.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.OBSIDIAN_COPILOT.STEP_2_TITLE",
        bodyKey: "DOCS.OBSIDIAN_COPILOT.STEP_2_DESC",
        code: {
          lang: "text",
          value: `Display name: ${env.appName}
API key: YOUR_API_KEY
Base URL: ${env.apiUrl}/v1`,
        },
      },
      {
        titleKey: "DOCS.OBSIDIAN_COPILOT.STEP_3_TITLE",
        bodyKey: "DOCS.OBSIDIAN_COPILOT.STEP_3_DESC",
        code: { lang: "text", value: GUIDE_MODEL_IDS },
      },
      {
        titleKey: "DOCS.OBSIDIAN_COPILOT.STEP_4_TITLE",
        bodyKey: "DOCS.OBSIDIAN_COPILOT.STEP_4_DESC",
      },
    ],
    gotchaKeys: [
      "DOCS.OBSIDIAN_COPILOT.GOTCHA_1",
      "DOCS.OBSIDIAN_COPILOT.GOTCHA_2",
    ],
  },
  {
    slug: "n8n",
    href: { pathname: "/docs/integrations/[slug]", params: { slug: "n8n" } },
    i18nPrefix: "DOCS.N8N",
    kind: "general",
    category: "general",
    titleKey: "DOCS.N8N.TITLE",
    subtitleKey: "DOCS.N8N.SUBTITLE",
    badgeKey: "DOCS.N8N.BADGE",
    iconKey: "n8n",
    color: guideColor("rose"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      toolCalling: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.N8N.STEP_1_TITLE",
        bodyKey: "DOCS.N8N.STEP_1_DESC",
        code: {
          lang: "text",
          value: `API Key: YOUR_API_KEY
Base URL: ${env.apiUrl}/v1`,
        },
      },
      {
        titleKey: "DOCS.N8N.STEP_2_TITLE",
        bodyKey: "DOCS.N8N.STEP_2_DESC",
      },
      {
        titleKey: "DOCS.N8N.STEP_3_TITLE",
        bodyKey: "DOCS.N8N.STEP_3_DESC",
        code: { lang: "text", value: GUIDE_MODEL_IDS },
      },
      {
        titleKey: "DOCS.N8N.STEP_4_TITLE",
        bodyKey: "DOCS.N8N.STEP_4_DESC",
      },
    ],
    gotchaKeys: ["DOCS.N8N.GOTCHA_1", "DOCS.N8N.GOTCHA_2"],
  },
  {
    slug: "dify",
    href: { pathname: "/docs/integrations/[slug]", params: { slug: "dify" } },
    i18nPrefix: "DOCS.DIFY",
    kind: "general",
    category: "general",
    titleKey: "DOCS.DIFY.TITLE",
    subtitleKey: "DOCS.DIFY.SUBTITLE",
    badgeKey: "DOCS.DIFY.BADGE",
    iconKey: "dify",
    color: guideColor("blue"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      streaming: true,
      toolCalling: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.DIFY.STEP_1_TITLE",
        bodyKey: "DOCS.DIFY.STEP_1_DESC",
        code: {
          lang: "text",
          value: "https://marketplace.dify.ai/plugins/unorouter/unorouter",
        },
      },
      {
        titleKey: "DOCS.DIFY.STEP_2_TITLE",
        bodyKey: "DOCS.DIFY.STEP_2_DESC",
      },
      {
        titleKey: "DOCS.DIFY.STEP_3_TITLE",
        bodyKey: "DOCS.DIFY.STEP_3_DESC",
        code: {
          lang: "text",
          value: `Model Name: ${FREE_AGENT_MODEL}
API Key: YOUR_API_KEY
API Base URL: ${env.apiUrl}/v1
Model context size: 128000
Upper bound for max tokens: 16000
Function Call Type: Tool Call`,
        },
      },
      {
        titleKey: "DOCS.DIFY.STEP_4_TITLE",
        bodyKey: "DOCS.DIFY.STEP_4_DESC",
      },
    ],
    gotchaKeys: ["DOCS.DIFY.GOTCHA_1", "DOCS.DIFY.GOTCHA_2"],
  },
  {
    slug: "sillytavern",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "sillytavern" },
    },
    i18nPrefix: "DOCS.SILLYTAVERN",
    kind: "rp",
    category: "roleplay",
    titleKey: "DOCS.SILLYTAVERN.TITLE",
    subtitleKey: "DOCS.SILLYTAVERN.SUBTITLE",
    badgeKey: "DOCS.SILLYTAVERN.BADGE",
    iconKey: "sillytavern",
    color: guideColor("pink"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      messages: true,
      streaming: true,
      toolCalling: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.SILLYTAVERN.STEP_1_TITLE",
        bodyKey: "DOCS.SILLYTAVERN.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.SILLYTAVERN.STEP_2_TITLE",
        bodyKey: "DOCS.SILLYTAVERN.STEP_2_DESC",
      },
      {
        titleKey: "DOCS.SILLYTAVERN.STEP_3_TITLE",
        bodyKey: "DOCS.SILLYTAVERN.STEP_3_DESC",
      },
      {
        titleKey: "DOCS.SILLYTAVERN.STEP_4_TITLE",
        bodyKey: "DOCS.SILLYTAVERN.STEP_4_DESC",
        code: {
          lang: "text",
          value: `Custom Endpoint (Base URL): ${env.apiUrl}/v1`,
        },
      },
      {
        titleKey: "DOCS.SILLYTAVERN.STEP_5_TITLE",
        bodyKey: "DOCS.SILLYTAVERN.STEP_5_DESC",
      },
      {
        titleKey: "DOCS.SILLYTAVERN.STEP_6_TITLE",
        bodyKey: "DOCS.SILLYTAVERN.STEP_6_DESC",
      },
    ],
    extension: {
      titleKey: "DOCS.SILLYTAVERN.EXTENSION.TITLE",
      descKey: "DOCS.SILLYTAVERN.EXTENSION.DESC",
      href: "https://github.com/unorouter/sillytavern-unorouter",
      steps: [
        {
          titleKey: "DOCS.SILLYTAVERN.EXTENSION.STEP_1_TITLE",
          bodyKey: "DOCS.SILLYTAVERN.EXTENSION.STEP_1_DESC",
          code: {
            lang: "text",
            value: "https://github.com/unorouter/sillytavern-unorouter",
          },
        },
        {
          titleKey: "DOCS.SILLYTAVERN.EXTENSION.STEP_2_TITLE",
          bodyKey: "DOCS.SILLYTAVERN.EXTENSION.STEP_2_DESC",
        },
        {
          titleKey: "DOCS.SILLYTAVERN.EXTENSION.STEP_3_TITLE",
          bodyKey: "DOCS.SILLYTAVERN.EXTENSION.STEP_3_DESC",
        },
      ],
    },
    install: {
      titleKey: "DOCS.SILLYTAVERN.TERMUX_TITLE",
      descKey: "DOCS.SILLYTAVERN.TERMUX_DESC",
      guideSlug: "tauritavern",
      steps: [
        {
          titleKey: "DOCS.SILLYTAVERN.TERMUX_STEP_1_TITLE",
          bodyKey: "DOCS.SILLYTAVERN.TERMUX_STEP_1_DESC",
        },
        {
          titleKey: "DOCS.SILLYTAVERN.TERMUX_STEP_2_TITLE",
          bodyKey: "DOCS.SILLYTAVERN.TERMUX_STEP_2_DESC",
          code: {
            lang: "bash",
            value: "termux-change-repo\npkg update && pkg upgrade",
          },
        },
        {
          titleKey: "DOCS.SILLYTAVERN.TERMUX_STEP_3_TITLE",
          bodyKey: "DOCS.SILLYTAVERN.TERMUX_STEP_3_DESC",
          code: { lang: "bash", value: "pkg install git nodejs-lts nano" },
        },
        {
          titleKey: "DOCS.SILLYTAVERN.TERMUX_STEP_4_TITLE",
          bodyKey: "DOCS.SILLYTAVERN.TERMUX_STEP_4_DESC",
          code: {
            lang: "bash",
            value:
              "git clone https://github.com/SillyTavern/SillyTavern -b release",
          },
        },
        {
          titleKey: "DOCS.SILLYTAVERN.TERMUX_STEP_5_TITLE",
          bodyKey: "DOCS.SILLYTAVERN.TERMUX_STEP_5_DESC",
          code: { lang: "bash", value: "cd ~/SillyTavern\nbash start.sh" },
        },
        {
          titleKey: "DOCS.SILLYTAVERN.TERMUX_STEP_6_TITLE",
          bodyKey: "DOCS.SILLYTAVERN.TERMUX_STEP_6_DESC",
          code: {
            lang: "bash",
            value: "cd ~/SillyTavern\ngit pull --rebase --autostash",
          },
        },
      ],
    },
    picks: {
      titleKey: "DOCS.SILLYTAVERN.PICK.TITLE",
      measuredKey: "DOCS.SILLYTAVERN.PICK.MEASURED",
      columnKeys: [
        "DOCS.SILLYTAVERN.PICK.COL_USE",
        "DOCS.SILLYTAVERN.PICK.COL_MODEL",
        "DOCS.SILLYTAVERN.PICK.COL_COST",
        "DOCS.SILLYTAVERN.PICK.COL_TIME",
        "DOCS.SILLYTAVERN.PICK.COL_SUCCESS",
      ],
      rows: [
        {
          useKey: "DOCS.SILLYTAVERN.PICK.USE_EVERYDAY",
          model: "glm-5.3-flash",
          usdPer100: 0.04,
          seconds: 41,
          successPct: 98,
        },
        {
          useKey: "DOCS.SILLYTAVERN.PICK.USE_QUICK",
          model: "glm-5.4",
          usdPer100: 0.2,
          seconds: 12,
          successPct: 99,
        },
        {
          useKey: "DOCS.SILLYTAVERN.PICK.USE_BIG",
          model: "gemini-4-argon",
          usdPer100: 2.6,
          seconds: 48,
          successPct: 92,
        },
        {
          useKey: "DOCS.SILLYTAVERN.PICK.USE_STEADY",
          model: "gemini-4-hydrogen",
          usdPer100: 1.2,
          seconds: 40,
          successPct: 99,
        },
        {
          useKey: "DOCS.SILLYTAVERN.PICK.USE_FREE",
          model: "gemini-3.6-flash:free",
          usdPer100: 0,
          seconds: 11,
          successPct: 88,
        },
        {
          useKey: "DOCS.SILLYTAVERN.PICK.USE_FREE_FAST",
          model: "k2-horizon:free",
          usdPer100: 0,
          seconds: 4,
          successPct: 95,
        },
      ],
      adviceKeys: [
        "DOCS.SILLYTAVERN.PICK.START",
        "DOCS.SILLYTAVERN.PICK.SCENES",
        "DOCS.SILLYTAVERN.PICK.CONTEXT",
        "DOCS.SILLYTAVERN.PICK.FREE_LIMIT",
      ],
    },
    gotchaKeys: [
      "DOCS.SILLYTAVERN.GOTCHA_1",
      "DOCS.SILLYTAVERN.GOTCHA_2",
      "DOCS.SILLYTAVERN.GOTCHA_3",
      "DOCS.SILLYTAVERN.GOTCHA_4",
    ],
  },
  {
    slug: "tauritavern",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "tauritavern" },
    },
    i18nPrefix: "DOCS.TAURITAVERN",
    kind: "rp",
    category: "roleplay",
    titleKey: "DOCS.TAURITAVERN.TITLE",
    subtitleKey: "DOCS.TAURITAVERN.SUBTITLE",
    badgeKey: "DOCS.TAURITAVERN.BADGE",
    iconKey: "tauritavern",
    logoSrc: "/images/icons/tauritavern.png",
    color: guideColor("cyan"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      streaming: true,
      toolCalling: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.TAURITAVERN.STEP_1_TITLE",
        bodyKey: "DOCS.TAURITAVERN.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.TAURITAVERN.STEP_2_TITLE",
        bodyKey: "DOCS.TAURITAVERN.STEP_2_DESC",
        code: {
          lang: "text",
          value: "https://tauritavern.github.io/en/downloads/",
        },
      },
      {
        titleKey: "DOCS.TAURITAVERN.STEP_3_TITLE",
        bodyKey: "DOCS.TAURITAVERN.STEP_3_DESC",
      },
      {
        titleKey: "DOCS.TAURITAVERN.STEP_4_TITLE",
        bodyKey: "DOCS.TAURITAVERN.STEP_4_DESC",
      },
      {
        titleKey: "DOCS.TAURITAVERN.STEP_5_TITLE",
        bodyKey: "DOCS.TAURITAVERN.STEP_5_DESC",
        code: {
          lang: "text",
          value: `Custom Endpoint (Base URL): ${env.apiUrl}/v1`,
        },
      },
      {
        titleKey: "DOCS.TAURITAVERN.STEP_6_TITLE",
        bodyKey: "DOCS.TAURITAVERN.STEP_6_DESC",
      },
    ],
    gotchaKeys: [
      "DOCS.TAURITAVERN.GOTCHA_1",
      "DOCS.TAURITAVERN.GOTCHA_2",
      "DOCS.TAURITAVERN.GOTCHA_3",
      "DOCS.TAURITAVERN.GOTCHA_4",
      "DOCS.TAURITAVERN.GOTCHA_5",
    ],
  },
  {
    slug: "janitor-ai",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "janitor-ai" },
    },
    i18nPrefix: "DOCS.JANITOR_AI",
    kind: "rp",
    category: "roleplay",
    titleKey: "DOCS.JANITOR_AI.TITLE",
    subtitleKey: "DOCS.JANITOR_AI.SUBTITLE",
    badgeKey: "DOCS.JANITOR_AI.BADGE",
    iconKey: "janitor-ai",
    logoSrc: "/images/icons/janitor-ai.png",
    color: guideColor("teal"),
    baseUrl: `${env.apiUrl}/v1`,
    apiPath: "/chat/completions",
    compatibility: {
      chatCompletions: true,
      streaming: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.JANITOR_AI.STEP_1_TITLE",
        bodyKey: "DOCS.JANITOR_AI.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.JANITOR_AI.STEP_2_TITLE",
        bodyKey: "DOCS.JANITOR_AI.STEP_2_DESC",
      },
      {
        titleKey: "DOCS.JANITOR_AI.STEP_3_TITLE",
        bodyKey: "DOCS.JANITOR_AI.STEP_3_DESC",
        code: {
          lang: "text",
          value: `Proxy URL: ${env.apiUrl}/v1/chat/completions`,
        },
      },
      {
        titleKey: "DOCS.JANITOR_AI.STEP_4_TITLE",
        bodyKey: "DOCS.JANITOR_AI.STEP_4_DESC",
      },
      {
        titleKey: "DOCS.JANITOR_AI.STEP_5_TITLE",
        bodyKey: "DOCS.JANITOR_AI.STEP_5_DESC",
      },
      {
        titleKey: "DOCS.JANITOR_AI.STEP_6_TITLE",
        bodyKey: "DOCS.JANITOR_AI.STEP_6_DESC",
      },
    ],
    definition: {
      titleKey: "DOCS.JANITOR_AI.WHAT_TITLE",
      bodyKey: "DOCS.JANITOR_AI.WHAT_DESC",
    },
    errors: {
      titleKey: "DOCS.JANITOR_AI.ERRORS.TITLE",
      descKey: "DOCS.JANITOR_AI.ERRORS.DESC",
      hintKey: "DOCS.JANITOR_AI.ERRORS.HINT",
      items: [
        {
          id: "network-error",
          titleKey: "DOCS.JANITOR_AI.ERRORS.NETWORK_TITLE",
          bodyKey: "DOCS.JANITOR_AI.ERRORS.NETWORK_DESC",
        },
        {
          id: "failed-to-fetch",
          titleKey: "DOCS.JANITOR_AI.ERRORS.FETCH_TITLE",
          bodyKey: "DOCS.JANITOR_AI.ERRORS.FETCH_DESC",
        },
        {
          id: "401",
          titleKey: "DOCS.JANITOR_AI.ERRORS.E401_TITLE",
          bodyKey: "DOCS.JANITOR_AI.ERRORS.E401_DESC",
        },
        {
          id: "403",
          titleKey: "DOCS.JANITOR_AI.ERRORS.E403_TITLE",
          bodyKey: "DOCS.JANITOR_AI.ERRORS.E403_DESC",
        },
        {
          id: "404",
          titleKey: "DOCS.JANITOR_AI.ERRORS.E404_TITLE",
          bodyKey: "DOCS.JANITOR_AI.ERRORS.E404_DESC",
        },
        {
          id: "model-not-found",
          titleKey: "DOCS.JANITOR_AI.ERRORS.MODEL_TITLE",
          bodyKey: "DOCS.JANITOR_AI.ERRORS.MODEL_DESC",
        },
        {
          id: "429",
          titleKey: "DOCS.JANITOR_AI.ERRORS.E429_TITLE",
          bodyKey: "DOCS.JANITOR_AI.ERRORS.E429_DESC",
        },
        {
          id: "503",
          titleKey: "DOCS.JANITOR_AI.ERRORS.E503_TITLE",
          bodyKey: "DOCS.JANITOR_AI.ERRORS.E503_DESC",
        },
        {
          id: "context-too-long",
          titleKey: "DOCS.JANITOR_AI.ERRORS.CONTEXT_TITLE",
          bodyKey: "DOCS.JANITOR_AI.ERRORS.CONTEXT_DESC",
        },
        {
          id: "empty-replies",
          titleKey: "DOCS.JANITOR_AI.ERRORS.EMPTY_TITLE",
          bodyKey: "DOCS.JANITOR_AI.ERRORS.EMPTY_DESC",
        },
      ],
    },
    gotchaKeys: [
      "DOCS.JANITOR_AI.GOTCHA_1",
      "DOCS.JANITOR_AI.GOTCHA_2",
      "DOCS.JANITOR_AI.GOTCHA_3",
      "DOCS.JANITOR_AI.GOTCHA_4",
      "DOCS.JANITOR_AI.GOTCHA_5",
    ],
    faq: [
      {
        questionKey: "DOCS.JANITOR_AI.FAQ_1_Q",
        answerKey: "DOCS.JANITOR_AI.FAQ_1_A",
      },
      {
        questionKey: "DOCS.JANITOR_AI.FAQ_2_Q",
        answerKey: "DOCS.JANITOR_AI.FAQ_2_A",
      },
      {
        questionKey: "DOCS.JANITOR_AI.FAQ_3_Q",
        answerKey: "DOCS.JANITOR_AI.FAQ_3_A",
      },
      {
        questionKey: "DOCS.JANITOR_AI.FAQ_4_Q",
        answerKey: "DOCS.JANITOR_AI.FAQ_4_A",
      },
      {
        questionKey: "DOCS.JANITOR_AI.FAQ_5_Q",
        answerKey: "DOCS.JANITOR_AI.FAQ_5_A",
      },
      {
        questionKey: "DOCS.JANITOR_AI.FAQ_6_Q",
        answerKey: "DOCS.JANITOR_AI.FAQ_6_A",
      },
      {
        questionKey: "DOCS.JANITOR_AI.FAQ_7_Q",
        answerKey: "DOCS.JANITOR_AI.FAQ_7_A",
      },
      {
        questionKey: "DOCS.JANITOR_AI.FAQ_8_Q",
        answerKey: "DOCS.JANITOR_AI.FAQ_8_A",
      },
    ],
  },
  {
    slug: "risuai",
    href: { pathname: "/docs/integrations/[slug]", params: { slug: "risuai" } },
    i18nPrefix: "DOCS.RISUAI",
    kind: "rp",
    category: "roleplay",
    titleKey: "DOCS.RISUAI.TITLE",
    subtitleKey: "DOCS.RISUAI.SUBTITLE",
    badgeKey: "DOCS.RISUAI.BADGE",
    iconKey: "risuai",
    logoSrc: "/images/icons/risuai.png",
    color: guideColor("amber"),
    baseUrl: `${env.apiUrl}/v1`,
    apiPath: "/chat/completions",
    compatibility: {
      chatCompletions: true,
      streaming: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.RISUAI.STEP_1_TITLE",
        bodyKey: "DOCS.RISUAI.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.RISUAI.STEP_2_TITLE",
        bodyKey: "DOCS.RISUAI.STEP_2_DESC",
      },
      {
        titleKey: "DOCS.RISUAI.STEP_4_TITLE",
        bodyKey: "DOCS.RISUAI.STEP_4_DESC",
        code: {
          lang: "text",
          value: `${env.apiUrl}/v1/chat/completions`,
        },
      },
      {
        titleKey: "DOCS.RISUAI.STEP_5_TITLE",
        bodyKey: "DOCS.RISUAI.STEP_5_DESC",
      },
      {
        titleKey: "DOCS.RISUAI.STEP_6_TITLE",
        bodyKey: "DOCS.RISUAI.STEP_6_DESC",
      },
      {
        titleKey: "DOCS.RISUAI.STEP_7_TITLE",
        bodyKey: "DOCS.RISUAI.STEP_7_DESC",
      },
      {
        titleKey: "DOCS.RISUAI.STEP_8_TITLE",
        bodyKey: "DOCS.RISUAI.STEP_8_DESC",
      },
    ],
    extension: {
      titleKey: "DOCS.RISUAI.PLUGIN.TITLE",
      descKey: "DOCS.RISUAI.PLUGIN.DESC",
      href: "https://github.com/unorouter/risu-unorouter-plugin",
      steps: [
        {
          titleKey: "DOCS.RISUAI.PLUGIN.STEP_1_TITLE",
          bodyKey: "DOCS.RISUAI.PLUGIN.STEP_1_DESC",
          code: {
            lang: "text",
            value:
              "https://github.com/unorouter/risu-unorouter-plugin/raw/main/unorouter.js",
          },
        },
        {
          titleKey: "DOCS.RISUAI.PLUGIN.STEP_2_TITLE",
          bodyKey: "DOCS.RISUAI.PLUGIN.STEP_2_DESC",
        },
        {
          titleKey: "DOCS.RISUAI.PLUGIN.STEP_3_TITLE",
          bodyKey: "DOCS.RISUAI.PLUGIN.STEP_3_DESC",
        },
        {
          titleKey: "DOCS.RISUAI.PLUGIN.STEP_4_TITLE",
          bodyKey: "DOCS.RISUAI.PLUGIN.STEP_4_DESC",
        },
      ],
    },
    gotchaKeys: [
      "DOCS.RISUAI.GOTCHA_1",
      "DOCS.RISUAI.GOTCHA_2",
      "DOCS.RISUAI.GOTCHA_3",
      "DOCS.RISUAI.GOTCHA_4",
    ],
  },
  {
    slug: "chub",
    href: { pathname: "/docs/integrations/[slug]", params: { slug: "chub" } },
    i18nPrefix: "DOCS.CHUB",
    kind: "rp",
    category: "roleplay",
    titleKey: "DOCS.CHUB.TITLE",
    subtitleKey: "DOCS.CHUB.SUBTITLE",
    badgeKey: "DOCS.CHUB.BADGE",
    iconKey: "chub",
    logoSrc: "/images/icons/chub-ai.png",
    logoMono: true,
    color: guideColor("rose"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      streaming: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.CHUB.STEP_1_TITLE",
        bodyKey: "DOCS.CHUB.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.CHUB.STEP_2_TITLE",
        bodyKey: "DOCS.CHUB.STEP_2_DESC",
      },
      {
        titleKey: "DOCS.CHUB.STEP_3_TITLE",
        bodyKey: "DOCS.CHUB.STEP_3_DESC",
        code: {
          lang: "text",
          value: `Open AI Reverse Proxy: ${env.apiUrl}/v1`,
        },
      },
      {
        titleKey: "DOCS.CHUB.STEP_4_TITLE",
        bodyKey: "DOCS.CHUB.STEP_4_DESC",
      },
      {
        titleKey: "DOCS.CHUB.STEP_5_TITLE",
        bodyKey: "DOCS.CHUB.STEP_5_DESC",
      },
      {
        titleKey: "DOCS.CHUB.STEP_CONFIG_TITLE",
        bodyKey: "DOCS.CHUB.STEP_CONFIG_DESC",
      },
    ],
    gotchaKeys: [
      "DOCS.CHUB.GOTCHA_1",
      "DOCS.CHUB.GOTCHA_2",
      "DOCS.CHUB.GOTCHA_3",
      "DOCS.CHUB.GOTCHA_4",
    ],
  },
  {
    slug: "nevika",
    href: { pathname: "/docs/integrations/[slug]", params: { slug: "nevika" } },
    i18nPrefix: "DOCS.NEVIKA",
    kind: "rp",
    category: "roleplay",
    titleKey: "DOCS.NEVIKA.TITLE",
    subtitleKey: "DOCS.NEVIKA.SUBTITLE",
    badgeKey: "DOCS.NEVIKA.BADGE",
    iconKey: "nevika",
    logoSrc: "/images/icons/nevika.png",
    color: guideColor("violet"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      streaming: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.NEVIKA.STEP_1_TITLE",
        bodyKey: "DOCS.NEVIKA.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.NEVIKA.STEP_2_TITLE",
        bodyKey: "DOCS.NEVIKA.STEP_2_DESC",
      },
      {
        titleKey: "DOCS.NEVIKA.STEP_3_TITLE",
        bodyKey: "DOCS.NEVIKA.STEP_3_DESC",
        code: {
          lang: "text",
          value: `Base URL: ${env.apiUrl}/v1
API-Key: YOUR_API_KEY`,
        },
      },
      {
        titleKey: "DOCS.NEVIKA.STEP_4_TITLE",
        bodyKey: "DOCS.NEVIKA.STEP_4_DESC",
      },
    ],
    gotchaKeys: [
      "DOCS.NEVIKA.GOTCHA_1",
      "DOCS.NEVIKA.GOTCHA_2",
      "DOCS.NEVIKA.GOTCHA_3",
    ],
  },
  {
    slug: "agnai",
    href: { pathname: "/docs/integrations/[slug]", params: { slug: "agnai" } },
    i18nPrefix: "DOCS.AGNAI",
    kind: "rp",
    category: "roleplay",
    titleKey: "DOCS.AGNAI.TITLE",
    subtitleKey: "DOCS.AGNAI.SUBTITLE",
    badgeKey: "DOCS.AGNAI.BADGE",
    iconKey: "agnai",
    logoSrc: "/images/icons/agnai.png",
    color: guideColor("sky"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      streaming: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.AGNAI.STEP_1_TITLE",
        bodyKey: "DOCS.AGNAI.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.AGNAI.STEP_2_TITLE",
        bodyKey: "DOCS.AGNAI.STEP_2_DESC",
        code: {
          lang: "text",
          value: `Label: ${env.appName}
URL: ${env.apiUrl}/v1
API Key: YOUR_API_KEY
Request Format: OpenAI Compat (Chat)`,
        },
      },
      {
        titleKey: "DOCS.AGNAI.STEP_3_TITLE",
        bodyKey: "DOCS.AGNAI.STEP_3_DESC",
        code: { lang: "text", value: GUIDE_MODEL_IDS },
      },
    ],
    gotchaKeys: ["DOCS.AGNAI.GOTCHA_1"],
  },
  {
    slug: "tavo",
    href: { pathname: "/docs/integrations/[slug]", params: { slug: "tavo" } },
    i18nPrefix: "DOCS.TAVO",
    kind: "rp",
    category: "roleplay",
    titleKey: "DOCS.TAVO.TITLE",
    subtitleKey: "DOCS.TAVO.SUBTITLE",
    badgeKey: "DOCS.TAVO.BADGE",
    iconKey: "tavo",
    logoSrc: "/images/icons/tavo.png",
    color: guideColor("purple"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: { chatCompletions: true, streaming: true },
    recommendedModels: [],
    steps: [
      { titleKey: "DOCS.TAVO.STEP_1_TITLE", bodyKey: "DOCS.TAVO.STEP_1_DESC" },
      { titleKey: "DOCS.TAVO.STEP_2_TITLE", bodyKey: "DOCS.TAVO.STEP_2_DESC" },
      { titleKey: "DOCS.TAVO.STEP_3_TITLE", bodyKey: "DOCS.TAVO.STEP_3_DESC" },
      {
        titleKey: "DOCS.TAVO.STEP_4_TITLE",
        bodyKey: "DOCS.TAVO.STEP_4_DESC",
        code: { lang: "text", value: `API Base URL: ${env.apiUrl}/v1` },
      },
      { titleKey: "DOCS.TAVO.STEP_5_TITLE", bodyKey: "DOCS.TAVO.STEP_5_DESC" },
    ],
    errors: {
      titleKey: "DOCS.TAVO.ERRORS.TITLE",
      descKey: "DOCS.TAVO.ERRORS.DESC",
      hintKey: "DOCS.TAVO.ERRORS.HINT",
      items: [
        {
          id: "no-connection",
          titleKey: "DOCS.TAVO.ERRORS.NO_CONNECTION_TITLE",
          bodyKey: "DOCS.TAVO.ERRORS.NO_CONNECTION_DESC",
        },
        {
          id: "401",
          titleKey: "DOCS.TAVO.ERRORS.E401_TITLE",
          bodyKey: "DOCS.TAVO.ERRORS.E401_DESC",
        },
        {
          id: "403",
          titleKey: "DOCS.TAVO.ERRORS.E403_TITLE",
          bodyKey: "DOCS.TAVO.ERRORS.E403_DESC",
        },
        {
          id: "model-not-found",
          titleKey: "DOCS.TAVO.ERRORS.MODEL_TITLE",
          bodyKey: "DOCS.TAVO.ERRORS.MODEL_DESC",
        },
        {
          id: "429",
          titleKey: "DOCS.TAVO.ERRORS.E429_TITLE",
          bodyKey: "DOCS.TAVO.ERRORS.E429_DESC",
        },
        {
          id: "503",
          titleKey: "DOCS.TAVO.ERRORS.E503_TITLE",
          bodyKey: "DOCS.TAVO.ERRORS.E503_DESC",
        },
        {
          id: "empty-replies",
          titleKey: "DOCS.TAVO.ERRORS.EMPTY_TITLE",
          bodyKey: "DOCS.TAVO.ERRORS.EMPTY_DESC",
        },
        {
          id: "context-too-long",
          titleKey: "DOCS.TAVO.ERRORS.CONTEXT_TITLE",
          bodyKey: "DOCS.TAVO.ERRORS.CONTEXT_DESC",
        },
      ],
    },
    gotchaKeys: [
      "DOCS.TAVO.GOTCHA_1",
      "DOCS.TAVO.GOTCHA_2",
      "DOCS.TAVO.GOTCHA_3",
      "DOCS.TAVO.GOTCHA_4",
    ],
  },
  {
    slug: "chatterui",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "chatterui" },
    },
    i18nPrefix: "DOCS.CHATTERUI",
    kind: "rp",
    category: "roleplay",
    titleKey: "DOCS.CHATTERUI.TITLE",
    subtitleKey: "DOCS.CHATTERUI.SUBTITLE",
    badgeKey: "DOCS.CHATTERUI.BADGE",
    iconKey: "chatterui",
    logoSrc: "/images/icons/chatterui.png",
    logoMono: true,
    color: guideColor("slate"),
    baseUrl: `${env.apiUrl}/v1`,
    apiPath: "/chat/completions",
    compatibility: { chatCompletions: true, streaming: true },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.CHATTERUI.STEP_1_TITLE",
        bodyKey: "DOCS.CHATTERUI.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.CHATTERUI.STEP_2_TITLE",
        bodyKey: "DOCS.CHATTERUI.STEP_2_DESC",
      },
      {
        titleKey: "DOCS.CHATTERUI.STEP_3_TITLE",
        bodyKey: "DOCS.CHATTERUI.STEP_3_DESC",
      },
      {
        titleKey: "DOCS.CHATTERUI.STEP_4_TITLE",
        bodyKey: "DOCS.CHATTERUI.STEP_4_DESC",
        code: {
          lang: "text",
          value: `Completion URL: ${env.apiUrl}/v1/chat/completions
Model URL: ${env.apiUrl}/v1/models`,
        },
      },
      {
        titleKey: "DOCS.CHATTERUI.STEP_5_TITLE",
        bodyKey: "DOCS.CHATTERUI.STEP_5_DESC",
      },
      {
        titleKey: "DOCS.CHATTERUI.STEP_6_TITLE",
        bodyKey: "DOCS.CHATTERUI.STEP_6_DESC",
      },
    ],
    errors: {
      titleKey: "DOCS.CHATTERUI.ERRORS.TITLE",
      descKey: "DOCS.CHATTERUI.ERRORS.DESC",
      hintKey: "DOCS.CHATTERUI.ERRORS.HINT",
      items: [
        {
          id: "could-not-retrieve-models",
          titleKey: "DOCS.CHATTERUI.ERRORS.MODELS_TITLE",
          bodyKey: "DOCS.CHATTERUI.ERRORS.MODELS_DESC",
        },
        {
          id: "401",
          titleKey: "DOCS.CHATTERUI.ERRORS.E401_TITLE",
          bodyKey: "DOCS.CHATTERUI.ERRORS.E401_DESC",
        },
        {
          id: "403",
          titleKey: "DOCS.CHATTERUI.ERRORS.E403_TITLE",
          bodyKey: "DOCS.CHATTERUI.ERRORS.E403_DESC",
        },
        {
          id: "404",
          titleKey: "DOCS.CHATTERUI.ERRORS.E404_TITLE",
          bodyKey: "DOCS.CHATTERUI.ERRORS.E404_DESC",
        },
        {
          id: "429",
          titleKey: "DOCS.CHATTERUI.ERRORS.E429_TITLE",
          bodyKey: "DOCS.CHATTERUI.ERRORS.E429_DESC",
        },
        {
          id: "503",
          titleKey: "DOCS.CHATTERUI.ERRORS.E503_TITLE",
          bodyKey: "DOCS.CHATTERUI.ERRORS.E503_DESC",
        },
        {
          id: "empty-replies",
          titleKey: "DOCS.CHATTERUI.ERRORS.EMPTY_TITLE",
          bodyKey: "DOCS.CHATTERUI.ERRORS.EMPTY_DESC",
        },
      ],
    },
    gotchaKeys: [
      "DOCS.CHATTERUI.GOTCHA_1",
      "DOCS.CHATTERUI.GOTCHA_2",
      "DOCS.CHATTERUI.GOTCHA_3",
      "DOCS.CHATTERUI.GOTCHA_4",
    ],
  },
  {
    slug: "marinara-engine",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "marinara-engine" },
    },
    i18nPrefix: "DOCS.MARINARA_ENGINE",
    kind: "rp",
    category: "roleplay",
    titleKey: "DOCS.MARINARA_ENGINE.TITLE",
    subtitleKey: "DOCS.MARINARA_ENGINE.SUBTITLE",
    badgeKey: "DOCS.MARINARA_ENGINE.BADGE",
    iconKey: "marinara-engine",
    logoSrc: "/images/icons/marinara-engine.png",
    color: guideColor("orange"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: { chatCompletions: true, streaming: true },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.MARINARA_ENGINE.STEP_1_TITLE",
        bodyKey: "DOCS.MARINARA_ENGINE.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.MARINARA_ENGINE.STEP_2_TITLE",
        bodyKey: "DOCS.MARINARA_ENGINE.STEP_2_DESC",
      },
      {
        titleKey: "DOCS.MARINARA_ENGINE.STEP_3_TITLE",
        bodyKey: "DOCS.MARINARA_ENGINE.STEP_3_DESC",
      },
      {
        titleKey: "DOCS.MARINARA_ENGINE.STEP_4_TITLE",
        bodyKey: "DOCS.MARINARA_ENGINE.STEP_4_DESC",
        code: { lang: "text", value: `Server address: ${env.apiUrl}/v1` },
      },
      {
        titleKey: "DOCS.MARINARA_ENGINE.STEP_5_TITLE",
        bodyKey: "DOCS.MARINARA_ENGINE.STEP_5_DESC",
      },
      {
        titleKey: "DOCS.MARINARA_ENGINE.STEP_6_TITLE",
        bodyKey: "DOCS.MARINARA_ENGINE.STEP_6_DESC",
      },
    ],
    errors: {
      titleKey: "DOCS.MARINARA_ENGINE.ERRORS.TITLE",
      descKey: "DOCS.MARINARA_ENGINE.ERRORS.DESC",
      hintKey: "DOCS.MARINARA_ENGINE.ERRORS.HINT",
      items: [
        {
          id: "could-not-reach",
          titleKey: "DOCS.MARINARA_ENGINE.ERRORS.UNREACHABLE_TITLE",
          bodyKey: "DOCS.MARINARA_ENGINE.ERRORS.UNREACHABLE_DESC",
        },
        {
          id: "401",
          titleKey: "DOCS.MARINARA_ENGINE.ERRORS.E401_TITLE",
          bodyKey: "DOCS.MARINARA_ENGINE.ERRORS.E401_DESC",
        },
        {
          id: "403",
          titleKey: "DOCS.MARINARA_ENGINE.ERRORS.E403_TITLE",
          bodyKey: "DOCS.MARINARA_ENGINE.ERRORS.E403_DESC",
        },
        {
          id: "model-not-found",
          titleKey: "DOCS.MARINARA_ENGINE.ERRORS.MODEL_TITLE",
          bodyKey: "DOCS.MARINARA_ENGINE.ERRORS.MODEL_DESC",
        },
        {
          id: "429",
          titleKey: "DOCS.MARINARA_ENGINE.ERRORS.E429_TITLE",
          bodyKey: "DOCS.MARINARA_ENGINE.ERRORS.E429_DESC",
        },
        {
          id: "503",
          titleKey: "DOCS.MARINARA_ENGINE.ERRORS.E503_TITLE",
          bodyKey: "DOCS.MARINARA_ENGINE.ERRORS.E503_DESC",
        },
        {
          id: "empty-replies",
          titleKey: "DOCS.MARINARA_ENGINE.ERRORS.EMPTY_TITLE",
          bodyKey: "DOCS.MARINARA_ENGINE.ERRORS.EMPTY_DESC",
        },
      ],
    },
    gotchaKeys: [
      "DOCS.MARINARA_ENGINE.GOTCHA_1",
      "DOCS.MARINARA_ENGINE.GOTCHA_2",
      "DOCS.MARINARA_ENGINE.GOTCHA_3",
      "DOCS.MARINARA_ENGINE.GOTCHA_4",
    ],
  },
  {
    slug: "koboldai-lite",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "koboldai-lite" },
    },
    i18nPrefix: "DOCS.KOBOLDAI_LITE",
    kind: "rp",
    category: "roleplay",
    titleKey: "DOCS.KOBOLDAI_LITE.TITLE",
    subtitleKey: "DOCS.KOBOLDAI_LITE.SUBTITLE",
    badgeKey: "DOCS.KOBOLDAI_LITE.BADGE",
    iconKey: "koboldai-lite",
    logoSrc: "/images/icons/koboldai-lite.png",
    color: guideColor("red"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: { chatCompletions: true, streaming: true },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.KOBOLDAI_LITE.STEP_1_TITLE",
        bodyKey: "DOCS.KOBOLDAI_LITE.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.KOBOLDAI_LITE.STEP_2_TITLE",
        bodyKey: "DOCS.KOBOLDAI_LITE.STEP_2_DESC",
      },
      {
        titleKey: "DOCS.KOBOLDAI_LITE.STEP_3_TITLE",
        bodyKey: "DOCS.KOBOLDAI_LITE.STEP_3_DESC",
        code: { lang: "text", value: `OpenAI API URL: ${env.apiUrl}/v1` },
      },
      {
        titleKey: "DOCS.KOBOLDAI_LITE.STEP_4_TITLE",
        bodyKey: "DOCS.KOBOLDAI_LITE.STEP_4_DESC",
      },
      {
        titleKey: "DOCS.KOBOLDAI_LITE.STEP_5_TITLE",
        bodyKey: "DOCS.KOBOLDAI_LITE.STEP_5_DESC",
      },
    ],
    errors: {
      titleKey: "DOCS.KOBOLDAI_LITE.ERRORS.TITLE",
      descKey: "DOCS.KOBOLDAI_LITE.ERRORS.DESC",
      hintKey: "DOCS.KOBOLDAI_LITE.ERRORS.HINT",
      items: [
        {
          id: "failed-to-fetch",
          titleKey: "DOCS.KOBOLDAI_LITE.ERRORS.FETCH_TITLE",
          bodyKey: "DOCS.KOBOLDAI_LITE.ERRORS.FETCH_DESC",
        },
        {
          id: "401",
          titleKey: "DOCS.KOBOLDAI_LITE.ERRORS.E401_TITLE",
          bodyKey: "DOCS.KOBOLDAI_LITE.ERRORS.E401_DESC",
        },
        {
          id: "403",
          titleKey: "DOCS.KOBOLDAI_LITE.ERRORS.E403_TITLE",
          bodyKey: "DOCS.KOBOLDAI_LITE.ERRORS.E403_DESC",
        },
        {
          id: "404",
          titleKey: "DOCS.KOBOLDAI_LITE.ERRORS.E404_TITLE",
          bodyKey: "DOCS.KOBOLDAI_LITE.ERRORS.E404_DESC",
        },
        {
          id: "429",
          titleKey: "DOCS.KOBOLDAI_LITE.ERRORS.E429_TITLE",
          bodyKey: "DOCS.KOBOLDAI_LITE.ERRORS.E429_DESC",
        },
        {
          id: "503",
          titleKey: "DOCS.KOBOLDAI_LITE.ERRORS.E503_TITLE",
          bodyKey: "DOCS.KOBOLDAI_LITE.ERRORS.E503_DESC",
        },
        {
          id: "empty-replies",
          titleKey: "DOCS.KOBOLDAI_LITE.ERRORS.EMPTY_TITLE",
          bodyKey: "DOCS.KOBOLDAI_LITE.ERRORS.EMPTY_DESC",
        },
      ],
    },
    gotchaKeys: [
      "DOCS.KOBOLDAI_LITE.GOTCHA_1",
      "DOCS.KOBOLDAI_LITE.GOTCHA_2",
      "DOCS.KOBOLDAI_LITE.GOTCHA_3",
      "DOCS.KOBOLDAI_LITE.GOTCHA_4",
    ],
  },
  {
    slug: "opencode",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "opencode" },
    },
    i18nPrefix: "DOCS.OPENCODE",
    kind: "general",
    category: "coding",
    titleKey: "DOCS.OPENCODE.TITLE",
    subtitleKey: "DOCS.OPENCODE.SUBTITLE",
    badgeKey: "DOCS.OPENCODE.BADGE",
    iconKey: "opencode",
    color: guideColor("cyan"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      streaming: true,
      toolCalling: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.OPENCODE.STEP_1_TITLE",
        bodyKey: "DOCS.OPENCODE.STEP_1_DESC",
        osCode: {
          windows: {
            lang: "powershell",
            value: `$f = "$env:USERPROFILE\\.config\\opencode\\opencode.json"
md -Force (Split-Path $f) | Out-Null; New-Item $f -ea 0 | Out-Null; Invoke-Item $f`,
          },
          macos: {
            lang: "bash",
            value: `mkdir -p ~/.config/opencode && touch ~/.config/opencode/opencode.json
open -t ~/.config/opencode/opencode.json`,
          },
          linux: {
            lang: "bash",
            value: `mkdir -p ~/.config/opencode && touch ~/.config/opencode/opencode.json
xdg-open ~/.config/opencode/opencode.json`,
          },
        },
      },
      {
        titleKey: "DOCS.OPENCODE.STEP_2_TITLE",
        bodyKey: "DOCS.OPENCODE.STEP_2_DESC",
        code: {
          lang: "json",
          value: `{
  "$schema": "https://opencode.ai/config.json",
  "provider": {
    "${env.appName.toLowerCase()}-live": {
      "name": "${env.appName}",
      "npm": "@ai-sdk/openai-compatible",
      "options": {
        "apiKey": "YOUR_API_KEY",
        "baseURL": "${env.apiUrl}/v1"
      },
      "models": {
__FREE_MODEL_KEYS__
      }
    }
  }
}`,
        },
      },
      {
        titleKey: "DOCS.OPENCODE.STEP_3_TITLE",
        bodyKey: "DOCS.OPENCODE.STEP_3_DESC",
        code: { lang: "bash", value: "opencode models" },
      },
      {
        titleKey: "DOCS.OPENCODE.STEP_4_TITLE",
        bodyKey: "DOCS.OPENCODE.STEP_4_DESC",
      },
      {
        titleKey: "DOCS.OPENCODE.STEP_5_TITLE",
        bodyKey: "DOCS.OPENCODE.STEP_5_DESC",
        code: {
          lang: "json",
          value: `{
  "providers": {
    "litellm": {
      "name": "${env.appName}",
      "settings": {
        "apiKey": "YOUR_API_KEY",
        "baseURL": "${env.apiUrl}/v1"
      }
    }
  }
}`,
        },
      },
    ],
    gotchaKeys: [
      "DOCS.OPENCODE.GOTCHA_1",
      "DOCS.OPENCODE.GOTCHA_2",
      "DOCS.OPENCODE.GOTCHA_3",
      "DOCS.OPENCODE.GOTCHA_4",
    ],
  },
  {
    slug: "deepseek-harness",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "deepseek-harness" },
    },
    i18nPrefix: "DOCS.DEEPSEEK_HARNESS",
    kind: "general",
    category: "coding",
    titleKey: "DOCS.DEEPSEEK_HARNESS.TITLE",
    subtitleKey: "DOCS.DEEPSEEK_HARNESS.SUBTITLE",
    badgeKey: "DOCS.DEEPSEEK_HARNESS.BADGE",
    iconKey: "deepseek-harness",
    color: guideColor("blue"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      streaming: true,
      toolCalling: true,
      images: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.DEEPSEEK_HARNESS.STEP_1_TITLE",
        bodyKey: "DOCS.DEEPSEEK_HARNESS.STEP_1_DESC",
        code: { lang: "bash", value: "npx @deepseek-ai/dsh web" },
      },
      {
        titleKey: "DOCS.DEEPSEEK_HARNESS.STEP_2_TITLE",
        bodyKey: "DOCS.DEEPSEEK_HARNESS.STEP_2_DESC",
      },
      {
        titleKey: "DOCS.DEEPSEEK_HARNESS.STEP_3_TITLE",
        bodyKey: "DOCS.DEEPSEEK_HARNESS.STEP_3_DESC",
        code: {
          lang: "text",
          value: `Provider ID: ${env.appName.toLowerCase()}
Display name: ${env.appName}
API protocol: OpenAI Chat Completions
Base URL: ${env.apiUrl}/v1
API key: YOUR_API_KEY`,
        },
      },
      {
        titleKey: "DOCS.DEEPSEEK_HARNESS.STEP_4_TITLE",
        bodyKey: "DOCS.DEEPSEEK_HARNESS.STEP_4_DESC",
        code: {
          lang: "text",
          value: `${HARNESS_GUIDE_MODEL}
${FREE_AGENT_MODEL}`,
        },
      },
      {
        titleKey: "DOCS.DEEPSEEK_HARNESS.STEP_5_TITLE",
        bodyKey: "DOCS.DEEPSEEK_HARNESS.STEP_5_DESC",
      },
      {
        titleKey: "DOCS.DEEPSEEK_HARNESS.STEP_6_TITLE",
        bodyKey: "DOCS.DEEPSEEK_HARNESS.STEP_6_DESC",
        code: {
          lang: "yaml",
          value: `# ~/.dsh/profiles/web/cordis.patch.yml
- id: llm-pi-ai
  config:
    providers:
      ${env.appName.toLowerCase()}:
        # keep the lines that are already here
        retryPolicy:
          mode: normal
          maxRetries: 10
          backoff:
            maxDelayMs: 90000

- id: session-title-llm
  disabled: true`,
        },
      },
      {
        titleKey: "DOCS.DEEPSEEK_HARNESS.STEP_7_TITLE",
        bodyKey: "DOCS.DEEPSEEK_HARNESS.STEP_7_DESC",
        code: {
          lang: "yaml",
          value: `# ~/.dsh/profiles/headless/cordis.patch.yml
- id: llm-pi-ai
  config:
    providers:
      ${env.appName.toLowerCase()}:
        displayName: ${env.appName}
        apiKeyEnv: UNOROUTER_API_KEY
        api: openai-completions
        baseURL: ${env.apiUrl}/v1
        models:
          - id: ${HARNESS_GUIDE_MODEL}
            contextWindow: 1000000

- id: agent-default-model
  config:
    provider: ${env.appName.toLowerCase()}
    model: ${HARNESS_GUIDE_MODEL}`,
        },
      },
      {
        titleKey: "DOCS.DEEPSEEK_HARNESS.STEP_8_TITLE",
        bodyKey: "DOCS.DEEPSEEK_HARNESS.STEP_8_DESC",
        osCode: {
          windows: {
            lang: "powershell",
            value: `$env:UNOROUTER_API_KEY="YOUR_API_KEY"
npx @deepseek-ai/dsh headless "Summarize this repository"`,
          },
          macos: {
            lang: "bash",
            value: `export UNOROUTER_API_KEY="YOUR_API_KEY"
npx @deepseek-ai/dsh headless "Summarize this repository"`,
          },
          linux: {
            lang: "bash",
            value: `export UNOROUTER_API_KEY="YOUR_API_KEY"
npx @deepseek-ai/dsh headless "Summarize this repository"`,
          },
        },
      },
    ],
    gotchaKeys: [
      "DOCS.DEEPSEEK_HARNESS.GOTCHA_1",
      "DOCS.DEEPSEEK_HARNESS.GOTCHA_2",
      "DOCS.DEEPSEEK_HARNESS.GOTCHA_3",
      "DOCS.DEEPSEEK_HARNESS.GOTCHA_4",
    ],
  },
  {
    slug: "kilo-code",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "kilo-code" },
    },
    i18nPrefix: "DOCS.KILO_CODE",
    kind: "general",
    category: "coding",
    titleKey: "DOCS.KILO_CODE.TITLE",
    subtitleKey: "DOCS.KILO_CODE.SUBTITLE",
    badgeKey: "DOCS.KILO_CODE.BADGE",
    iconKey: "kilo-code",
    color: guideColor("fuchsia"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      streaming: true,
      toolCalling: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.KILO_CODE.STEP_1_TITLE",
        bodyKey: "DOCS.KILO_CODE.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.KILO_CODE.STEP_2_TITLE",
        bodyKey: "DOCS.KILO_CODE.STEP_2_DESC",
      },
      {
        titleKey: "DOCS.KILO_CODE.STEP_3_TITLE",
        bodyKey: "DOCS.KILO_CODE.STEP_3_DESC",
      },
      {
        titleKey: "DOCS.KILO_CODE.STEP_4_TITLE",
        bodyKey: "DOCS.KILO_CODE.STEP_4_DESC",
        code: {
          lang: "text",
          value: `Provider ID: ${env.appName.toLowerCase()}
Display name: ${env.appName}
Provider API: OpenAI Compatible
Base URL: ${env.apiUrl}/v1
API key: YOUR_API_KEY
Model ID: YOUR_MODEL_ID
Model Name: YOUR_MODEL_ID`,
        },
      },
      {
        titleKey: "DOCS.KILO_CODE.STEP_5_TITLE",
        bodyKey: "DOCS.KILO_CODE.STEP_5_DESC",
      },
    ],
    gotchaKeys: [
      "DOCS.KILO_CODE.GOTCHA_1",
      "DOCS.KILO_CODE.GOTCHA_2",
      "DOCS.KILO_CODE.GOTCHA_3",
    ],
  },
  {
    slug: "zed",
    href: { pathname: "/docs/integrations/[slug]", params: { slug: "zed" } },
    i18nPrefix: "DOCS.ZED",
    kind: "general",
    category: "coding",
    titleKey: "DOCS.ZED.TITLE",
    subtitleKey: "DOCS.ZED.SUBTITLE",
    badgeKey: "DOCS.ZED.BADGE",
    iconKey: "zed",
    logoSrc: "/images/icons/zed.svg",
    logoMono: true,
    color: guideColor("sky"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      streaming: true,
      toolCalling: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.ZED.STEP_1_TITLE",
        bodyKey: "DOCS.ZED.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.ZED.STEP_2_TITLE",
        bodyKey: "DOCS.ZED.STEP_2_DESC",
      },
      {
        titleKey: "DOCS.ZED.STEP_3_TITLE",
        bodyKey: "DOCS.ZED.STEP_3_DESC",
        code: {
          lang: "text",
          value: `Provider Name: ${env.appName}
API URL: ${env.apiUrl}/v1
API Key: YOUR_API_KEY
Model Name: YOUR_MODEL_ID`,
        },
      },
      {
        titleKey: "DOCS.ZED.STEP_4_TITLE",
        bodyKey: "DOCS.ZED.STEP_4_DESC",
      },
    ],
    gotchaKeys: ["DOCS.ZED.GOTCHA_1", "DOCS.ZED.GOTCHA_2"],
  },
  {
    slug: "cline",
    href: { pathname: "/docs/integrations/[slug]", params: { slug: "cline" } },
    i18nPrefix: "DOCS.CLINE",
    kind: "general",
    category: "coding",
    titleKey: "DOCS.CLINE.TITLE",
    subtitleKey: "DOCS.CLINE.SUBTITLE",
    badgeKey: "DOCS.CLINE.BADGE",
    iconKey: "cline",
    color: guideColor("blue"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      streaming: true,
      toolCalling: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.CLINE.STEP_1_TITLE",
        bodyKey: "DOCS.CLINE.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.CLINE.STEP_2_TITLE",
        bodyKey: "DOCS.CLINE.STEP_2_DESC",
      },
      {
        titleKey: "DOCS.CLINE.STEP_3_TITLE",
        bodyKey: "DOCS.CLINE.STEP_3_DESC",
      },
      {
        titleKey: "DOCS.CLINE.STEP_4_TITLE",
        bodyKey: "DOCS.CLINE.STEP_4_DESC",
        code: {
          lang: "text",
          value: `API Provider: ${env.appName}
Base URL: ${env.apiUrl}/v1
OpenAI Compatible API Key: YOUR_API_KEY
Model ID: YOUR_MODEL_ID`,
        },
      },
    ],
    gotchaKeys: [
      "DOCS.CLINE.GOTCHA_1",
      "DOCS.CLINE.GOTCHA_2",
      "DOCS.CLINE.GOTCHA_3",
      "DOCS.CLINE.GOTCHA_4",
    ],
  },
  {
    slug: "roo-code",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "roo-code" },
    },
    i18nPrefix: "DOCS.ROO_CODE",
    kind: "general",
    category: "coding",
    titleKey: "DOCS.ROO_CODE.TITLE",
    subtitleKey: "DOCS.ROO_CODE.SUBTITLE",
    badgeKey: "DOCS.ROO_CODE.BADGE",
    iconKey: "roo-code",
    color: guideColor("orange"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      streaming: true,
      toolCalling: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.ROO_CODE.STEP_1_TITLE",
        bodyKey: "DOCS.ROO_CODE.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.ROO_CODE.STEP_2_TITLE",
        bodyKey: "DOCS.ROO_CODE.STEP_2_DESC",
      },
      {
        titleKey: "DOCS.ROO_CODE.STEP_3_TITLE",
        bodyKey: "DOCS.ROO_CODE.STEP_3_DESC",
      },
      {
        titleKey: "DOCS.ROO_CODE.STEP_4_TITLE",
        bodyKey: "DOCS.ROO_CODE.STEP_4_DESC",
        code: {
          lang: "text",
          value: `Base URL: ${env.apiUrl}/v1
API Key: YOUR_API_KEY
Model: YOUR_MODEL_ID`,
        },
      },
    ],
    gotchaKeys: ["DOCS.ROO_CODE.GOTCHA_1", "DOCS.ROO_CODE.GOTCHA_2"],
  },
  {
    slug: "continue-dev",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "continue-dev" },
    },
    i18nPrefix: "DOCS.CONTINUE_DEV",
    kind: "general",
    category: "coding",
    titleKey: "DOCS.CONTINUE_DEV.TITLE",
    subtitleKey: "DOCS.CONTINUE_DEV.SUBTITLE",
    badgeKey: "DOCS.CONTINUE_DEV.BADGE",
    iconKey: "continue-dev",
    logoSrc: "/images/icons/continue-dev.svg",
    color: guideColor("slate"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      streaming: true,
      toolCalling: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.CONTINUE_DEV.STEP_1_TITLE",
        bodyKey: "DOCS.CONTINUE_DEV.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.CONTINUE_DEV.STEP_2_TITLE",
        bodyKey: "DOCS.CONTINUE_DEV.STEP_2_DESC",
        code: {
          lang: "yaml",
          value: `name: My Config
version: 1.0.0
schema: v1
models:
  - name: ${env.appName} model
    provider: openai
    model: YOUR_MODEL_ID
    apiBase: ${env.apiUrl}/v1
    apiKey: YOUR_API_KEY`,
        },
      },
      {
        titleKey: "DOCS.CONTINUE_DEV.STEP_3_TITLE",
        bodyKey: "DOCS.CONTINUE_DEV.STEP_3_DESC",
      },
    ],
    gotchaKeys: [
      "DOCS.CONTINUE_DEV.GOTCHA_1",
      "DOCS.CONTINUE_DEV.GOTCHA_2",
      "DOCS.CONTINUE_DEV.GOTCHA_3",
    ],
  },
  {
    slug: "aider",
    href: { pathname: "/docs/integrations/[slug]", params: { slug: "aider" } },
    i18nPrefix: "DOCS.AIDER",
    kind: "cli",
    category: "cli",
    titleKey: "DOCS.AIDER.TITLE",
    subtitleKey: "DOCS.AIDER.SUBTITLE",
    badgeKey: "DOCS.AIDER.BADGE",
    iconKey: "aider",
    logoSrc: "/images/icons/aider.svg",
    color: guideColor("green"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      streaming: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.AIDER.INSTALL_TITLE",
        bodyKey: "DOCS.AIDER.INSTALL_DESC",
        osCode: {
          windows: {
            lang: "powershell",
            value: `powershell -ExecutionPolicy ByPass -c "irm https://aider.chat/install.ps1 | iex"`,
          },
          macos: {
            lang: "bash",
            value: "curl -LsSf https://aider.chat/install.sh | sh",
          },
          linux: {
            lang: "bash",
            value: "curl -LsSf https://aider.chat/install.sh | sh",
          },
        },
      },
      {
        titleKey: "DOCS.AIDER.STEP_1_TITLE",
        bodyKey: "DOCS.AIDER.STEP_1_DESC",
        osCode: {
          windows: {
            lang: "powershell",
            value: `$env:OPENAI_API_BASE="${env.apiUrl}/v1"
$env:OPENAI_API_KEY="YOUR_API_KEY"`,
          },
          macos: {
            lang: "bash",
            value: `export OPENAI_API_BASE=${env.apiUrl}/v1
export OPENAI_API_KEY=YOUR_API_KEY`,
          },
          linux: {
            lang: "bash",
            value: `export OPENAI_API_BASE=${env.apiUrl}/v1
export OPENAI_API_KEY=YOUR_API_KEY`,
          },
        },
      },
      {
        titleKey: "DOCS.AIDER.STEP_2_TITLE",
        bodyKey: "DOCS.AIDER.STEP_2_DESC",
        code: {
          lang: "bash",
          value: "aider --model openai/YOUR_MODEL_ID",
        },
      },
      {
        titleKey: "DOCS.AIDER.STEP_3_TITLE",
        bodyKey: "DOCS.AIDER.STEP_3_DESC",
        code: {
          lang: "yaml",
          value: `openai-api-base: ${env.apiUrl}/v1
openai-api-key: YOUR_API_KEY
model: openai/YOUR_MODEL_ID`,
        },
      },
    ],
    gotchaKeys: ["DOCS.AIDER.GOTCHA_1", "DOCS.AIDER.GOTCHA_2"],
  },
  {
    slug: "cursor",
    href: { pathname: "/docs/integrations/[slug]", params: { slug: "cursor" } },
    i18nPrefix: "DOCS.CURSOR",
    kind: "general",
    category: "coding",
    titleKey: "DOCS.CURSOR.TITLE",
    subtitleKey: "DOCS.CURSOR.SUBTITLE",
    badgeKey: "DOCS.CURSOR.BADGE",
    iconKey: "cursor",
    color: guideColor("slate"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      streaming: true,
      toolCalling: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.CURSOR.STEP_1_TITLE",
        bodyKey: "DOCS.CURSOR.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.CURSOR.STEP_2_TITLE",
        bodyKey: "DOCS.CURSOR.STEP_2_DESC",
        code: {
          lang: "text",
          value: `OpenAI API Key: YOUR_API_KEY
Override OpenAI Base URL: ${env.apiUrl}/v1`,
        },
      },
      {
        titleKey: "DOCS.CURSOR.STEP_3_TITLE",
        bodyKey: "DOCS.CURSOR.STEP_3_DESC",
        // claude- and gemini- ids go to other key slots; GPT ids get a custom ApplyPatch tool.
        code: {
          lang: "text",
          value: `${FREE_AGENT_MODEL}\ndeepseek-v4.1-flash`,
        },
      },
      {
        titleKey: "DOCS.CURSOR.STEP_4_TITLE",
        bodyKey: "DOCS.CURSOR.STEP_4_DESC",
      },
    ],
    gotchaKeys: [
      "DOCS.CURSOR.GOTCHA_1",
      "DOCS.CURSOR.GOTCHA_2",
      "DOCS.CURSOR.GOTCHA_3",
      "DOCS.CURSOR.GOTCHA_4",
      "DOCS.CURSOR.GOTCHA_5",
    ],
  },
  {
    slug: "github-copilot",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "github-copilot" },
    },
    i18nPrefix: "DOCS.GITHUB_COPILOT",
    kind: "general",
    category: "coding",
    titleKey: "DOCS.GITHUB_COPILOT.TITLE",
    subtitleKey: "DOCS.GITHUB_COPILOT.SUBTITLE",
    badgeKey: "DOCS.GITHUB_COPILOT.BADGE",
    iconKey: "github-copilot",
    color: guideColor("purple"),
    baseUrl: `${env.apiUrl}/v1`,
    apiPath: "/chat/completions",
    compatibility: {
      chatCompletions: true,
      streaming: true,
      toolCalling: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.GITHUB_COPILOT.STEP_1_TITLE",
        bodyKey: "DOCS.GITHUB_COPILOT.STEP_1_DESC",
      },
      {
        titleKey: "DOCS.GITHUB_COPILOT.STEP_2_TITLE",
        bodyKey: "DOCS.GITHUB_COPILOT.STEP_2_DESC",
      },
      {
        titleKey: "DOCS.GITHUB_COPILOT.STEP_3_TITLE",
        bodyKey: "DOCS.GITHUB_COPILOT.STEP_3_DESC",
        code: {
          lang: "json",
          value: `"models": [
  {
    "id": "${FREE_AGENT_MODEL}",
    "name": "Nemotron 3.5 Lightning (free)",
    "url": "${env.apiUrl}/v1/chat/completions",
    "toolCalling": true,
    "vision": false,
    "maxInputTokens": 128000,
    "maxOutputTokens": 16000
  },
  {
    "id": "${PAID_GUIDE_MODEL}",
    "name": "Claude Sonnet 5.5",
    "url": "${env.apiUrl}/v1/chat/completions",
    "toolCalling": true,
    "vision": true,
    "maxInputTokens": 200000,
    "maxOutputTokens": 32000
  }
]`,
        },
      },
      {
        titleKey: "DOCS.GITHUB_COPILOT.STEP_4_TITLE",
        bodyKey: "DOCS.GITHUB_COPILOT.STEP_4_DESC",
      },
    ],
    gotchaKeys: [
      "DOCS.GITHUB_COPILOT.GOTCHA_1",
      "DOCS.GITHUB_COPILOT.GOTCHA_2",
      "DOCS.GITHUB_COPILOT.GOTCHA_3",
    ],
  },
  {
    slug: "cc-switch",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "cc-switch" },
    },
    i18nPrefix: "DOCS.CC_SWITCH",
    kind: "cli",
    category: "cli",
    titleKey: "DOCS.CC_SWITCH.TITLE",
    subtitleKey: "DOCS.CC_SWITCH.SUBTITLE",
    badgeKey: "DOCS.CC_SWITCH.BADGE",
    iconKey: "cc-switch",
    logoSrc: "/images/icons/cc-switch.png",
    color: guideColor("violet"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      messages: true,
      responses: true,
      streaming: true,
      toolCalling: true,
    },
    recommendedModels: [],
    steps: [],
    customComponent: "cc-switch",
  },
  {
    slug: "claude-code",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "claude-code" },
    },
    i18nPrefix: "DOCS.CLAUDE_CODE",
    kind: "cli",
    category: "cli",
    titleKey: "DOCS.CLAUDE_CODE.TITLE",
    subtitleKey: "DOCS.CLAUDE_CODE.SUBTITLE",
    badgeKey: "DOCS.CLAUDE_CODE.BADGE",
    iconKey: "claude-code",
    color: guideColor("orange"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      messages: true,
      streaming: true,
      toolCalling: true,
    },
    recommendedModels: [],
    steps: [],
    customComponent: "claude-code",
  },
  {
    slug: "codex",
    href: { pathname: "/docs/integrations/[slug]", params: { slug: "codex" } },
    i18nPrefix: "DOCS.CODEX",
    kind: "cli",
    category: "cli",
    titleKey: "DOCS.CODEX.TITLE",
    subtitleKey: "DOCS.CODEX.SUBTITLE",
    badgeKey: "DOCS.CODEX.BADGE",
    iconKey: "codex",
    color: guideColor("emerald"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      responses: true,
      streaming: true,
      toolCalling: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.CODEX.STEP_1_TITLE",
        bodyKey: "DOCS.CODEX.STEP_1_DESC",
        code: { lang: "bash", value: "npm install -g @openai/codex" },
      },
      {
        titleKey: "DOCS.CODEX.STEP_2_TITLE",
        bodyKey: "DOCS.CODEX.STEP_2_DESC",
        code: {
          lang: "toml",
          value: `# ~/.codex/config.toml
model = "YOUR_MODEL_ID"
model_provider = "unorouter"

[model_providers.unorouter]
name = "UnoRouter"
base_url = "${env.apiUrl}/v1"
wire_api = "responses"
env_key = "OPENAI_API_KEY"`,
        },
      },
      {
        titleKey: "DOCS.CODEX.STEP_3_TITLE",
        bodyKey: "DOCS.CODEX.STEP_3_DESC",
        osCode: {
          windows: {
            lang: "powershell",
            value: `$env:OPENAI_API_KEY="YOUR_API_KEY"`,
          },
          macos: {
            lang: "bash",
            value: `export OPENAI_API_KEY="YOUR_API_KEY"`,
          },
          linux: {
            lang: "bash",
            value: `export OPENAI_API_KEY="YOUR_API_KEY"`,
          },
        },
      },
      {
        titleKey: "DOCS.CODEX.STEP_4_TITLE",
        bodyKey: "DOCS.CODEX.STEP_4_DESC",
        code: { lang: "bash", value: "codex" },
      },
      {
        titleKey: "DOCS.CODEX.STEP_5_TITLE",
        bodyKey: "DOCS.CODEX.STEP_5_DESC",
        code: {
          lang: "toml",
          value: `# ~/.codex/config.toml
model = "YOUR_MODEL_ID"
model_provider = "unorouter"

[model_providers.unorouter]
name = "UnoRouter"
base_url = "${env.apiUrl}/v1"
wire_api = "responses"
experimental_bearer_token = "YOUR_API_KEY"`,
        },
      },
    ],
    gotchaKeys: [
      "DOCS.CODEX.TS_1_DESC",
      "DOCS.CODEX.TS_2_DESC",
      "DOCS.CODEX.TS_3_DESC",
      "DOCS.CODEX.TS_4_DESC",
    ],
  },
  {
    slug: "gemini-cli",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "gemini-cli" },
    },
    i18nPrefix: "DOCS.GEMINI_CLI",
    kind: "cli",
    category: "cli",
    titleKey: "DOCS.GEMINI_CLI.TITLE",
    subtitleKey: "DOCS.GEMINI_CLI.SUBTITLE",
    badgeKey: "DOCS.GEMINI_CLI.BADGE",
    iconKey: "gemini",
    color: guideColor("blue"),
    baseUrl: env.apiUrl,
    compatibility: {
      chatCompletions: true,
      streaming: true,
      toolCalling: true,
      images: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.GEMINI_CLI.STEP_1_TITLE",
        bodyKey: "DOCS.GEMINI_CLI.STEP_1_DESC",
        code: { lang: "bash", value: "npm install -g @google/gemini-cli" },
      },
      {
        titleKey: "DOCS.GEMINI_CLI.STEP_2_TITLE",
        bodyKey: "DOCS.GEMINI_CLI.STEP_2_DESC",
        code: {
          lang: "bash",
          value: `# ~/.gemini/.env
GEMINI_API_KEY=YOUR_API_KEY
GOOGLE_GEMINI_BASE_URL=${env.apiUrl}
GEMINI_MODEL=YOUR_MODEL_ID`,
        },
      },
      {
        titleKey: "DOCS.GEMINI_CLI.STEP_3_TITLE",
        bodyKey: "DOCS.GEMINI_CLI.STEP_3_DESC",
        code: { lang: "bash", value: "gemini" },
      },
    ],
    gotchaKeys: ["DOCS.GEMINI_CLI.TS_1_DESC", "DOCS.GEMINI_CLI.TS_2_DESC"],
    quickStart: {
      windows: `$env:GEMINI_API_KEY="YOUR_API_KEY"
$env:GOOGLE_GEMINI_BASE_URL="${env.apiUrl}"
$env:GEMINI_MODEL="YOUR_MODEL_ID"

gemini`,
      macos: `export GEMINI_API_KEY="YOUR_API_KEY"
export GOOGLE_GEMINI_BASE_URL="${env.apiUrl}"
export GEMINI_MODEL="YOUR_MODEL_ID"

gemini`,
      linux: `export GEMINI_API_KEY="YOUR_API_KEY"
export GOOGLE_GEMINI_BASE_URL="${env.apiUrl}"
export GEMINI_MODEL="YOUR_MODEL_ID"

gemini`,
    },
  },
  {
    slug: "openclaw",
    href: {
      pathname: "/docs/integrations/[slug]",
      params: { slug: "openclaw" },
    },
    i18nPrefix: "DOCS.OPENCLAW",
    kind: "cli",
    category: "cli",
    titleKey: "DOCS.OPENCLAW.TITLE",
    subtitleKey: "DOCS.OPENCLAW.SUBTITLE",
    badgeKey: "DOCS.OPENCLAW.BADGE",
    iconKey: "openclaw",
    logoSrc: "/images/icons/openclaw.svg",
    color: guideColor("red"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      streaming: true,
      toolCalling: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.OPENCLAW.STEP_1_TITLE",
        bodyKey: "DOCS.OPENCLAW.STEP_1_DESC",
        code: {
          lang: "bash",
          value: `# npm 11.15 or older: leave out --allow-scripts=openclaw
npm install -g openclaw@latest --allow-scripts=openclaw
openclaw onboard`,
        },
      },
      {
        titleKey: "DOCS.OPENCLAW.STEP_2_TITLE",
        bodyKey: "DOCS.OPENCLAW.STEP_2_DESC",
        code: {
          lang: "json",
          value: `// ~/.openclaw/openclaw.json
// Windows: %USERPROFILE%\\.openclaw\\openclaw.json
{
  "agents": {
    "defaults": { "model": { "primary": "unorouter/YOUR_MODEL_ID" } }
  },
  "models": {
    "providers": {
      "unorouter": {
        "baseUrl": "${env.apiUrl}/v1",
        "apiKey": "YOUR_API_KEY",
        "api": "openai-completions",
        "models": [{ "id": "YOUR_MODEL_ID", "name": "YOUR_MODEL_ID" }]
      }
    }
  }
}`,
        },
      },
      {
        titleKey: "DOCS.OPENCLAW.STEP_3_TITLE",
        bodyKey: "DOCS.OPENCLAW.STEP_3_DESC",
        code: {
          lang: "bash",
          value: `openclaw gateway install
openclaw gateway start`,
        },
      },
    ],
    gotchaKeys: ["DOCS.OPENCLAW.TS_1_DESC", "DOCS.OPENCLAW.TS_2_DESC"],
    quickStart: {
      windows: `# In the setup choose Custom Provider and enter
# API Base URL: ${env.apiUrl}/v1
# API Key: YOUR_API_KEY
# Endpoint compatibility: OpenAI-compatible
# Endpoint ID: unorouter
openclaw onboard`,
      macos: `# In the setup choose Custom Provider and enter
# API Base URL: ${env.apiUrl}/v1
# API Key: YOUR_API_KEY
# Endpoint compatibility: OpenAI-compatible
# Endpoint ID: unorouter
openclaw onboard`,
      linux: `# In the setup choose Custom Provider and enter
# API Base URL: ${env.apiUrl}/v1
# API Key: YOUR_API_KEY
# Endpoint compatibility: OpenAI-compatible
# Endpoint ID: unorouter
openclaw onboard`,
    },
  },
  {
    slug: "hermes",
    href: { pathname: "/docs/integrations/[slug]", params: { slug: "hermes" } },
    i18nPrefix: "DOCS.HERMES",
    kind: "cli",
    category: "cli",
    titleKey: "DOCS.HERMES.TITLE",
    subtitleKey: "DOCS.HERMES.SUBTITLE",
    badgeKey: "DOCS.HERMES.BADGE",
    iconKey: "hermes",
    color: guideColor("indigo"),
    baseUrl: `${env.apiUrl}/v1`,
    compatibility: {
      chatCompletions: true,
      streaming: true,
      toolCalling: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.HERMES.STEP_1_TITLE",
        bodyKey: "DOCS.HERMES.STEP_1_DESC",
        code: {
          lang: "bash",
          value: `# Linux, macOS, WSL2
curl -fsSL https://hermesagent.com/install.sh | bash

# Windows (PowerShell)
iex (irm https://hermesagent.com/install.ps1)`,
        },
      },
      {
        titleKey: "DOCS.HERMES.STEP_2_TITLE",
        bodyKey: "DOCS.HERMES.STEP_2_DESC",
        code: {
          lang: "yaml",
          value: `# ~/.hermes/config.yaml
model:
  provider: "custom"
  base_url: "${env.apiUrl}/v1"
  default: "YOUR_MODEL_ID"`,
        },
      },
      {
        titleKey: "DOCS.HERMES.STEP_3_TITLE",
        bodyKey: "DOCS.HERMES.STEP_3_DESC",
        code: {
          lang: "bash",
          value: `# ~/.hermes/.env
UNOROUTER_API_KEY=YOUR_API_KEY`,
        },
      },
      {
        titleKey: "DOCS.HERMES.STEP_4_TITLE",
        bodyKey: "DOCS.HERMES.STEP_4_DESC",
        code: { lang: "bash", value: "hermes --tui" },
      },
    ],
    gotchaKeys: ["DOCS.HERMES.TS_1_DESC", "DOCS.HERMES.TS_2_DESC"],
    quickStart: {
      windows: `iex (irm https://hermesagent.com/install.ps1)

# Press Esc in the setup menu, then open a new terminal.
# In $env:LOCALAPPDATA\\hermes\\config.yaml set model.provider: "custom",
# model.base_url: "${env.apiUrl}/v1"
# and model.default: "YOUR_MODEL_ID"
$env:UNOROUTER_API_KEY="YOUR_API_KEY"

hermes --tui`,
      macos: `curl -fsSL https://hermesagent.com/install.sh | bash

# Press Esc in the setup menu, then open a new terminal.
# In ~/.hermes/config.yaml set model.provider: "custom",
# model.base_url: "${env.apiUrl}/v1"
# and model.default: "YOUR_MODEL_ID"
export UNOROUTER_API_KEY="YOUR_API_KEY"

hermes --tui`,
      linux: `curl -fsSL https://hermesagent.com/install.sh | bash

# Press Esc in the setup menu, then open a new terminal.
# In ~/.hermes/config.yaml set model.provider: "custom",
# model.base_url: "${env.apiUrl}/v1"
# and model.default: "YOUR_MODEL_ID"
export UNOROUTER_API_KEY="YOUR_API_KEY"

hermes --tui`,
    },
  },
  {
    slug: "mcp",
    href: { pathname: "/docs/integrations/[slug]", params: { slug: "mcp" } },
    i18nPrefix: "DOCS.MCP",
    kind: "cli",
    category: "cli",
    titleKey: "DOCS.MCP.TITLE",
    subtitleKey: "DOCS.MCP.SUBTITLE",
    badgeKey: "DOCS.MCP.BADGE",
    iconKey: "mcp",
    color: guideColor("purple"),
    baseUrl: env.apiUrl,
    compatibility: {
      chatCompletions: true,
    },
    recommendedModels: [],
    steps: [
      {
        titleKey: "DOCS.MCP.STEP_1_TITLE",
        bodyKey: "DOCS.MCP.STEP_1_DESC",
        code: {
          lang: "bash",
          value: `UNOROUTER_API_KEY=YOUR_API_KEY
UNOROUTER_BASE_URL=${env.apiUrl}`,
        },
      },
      {
        titleKey: "DOCS.MCP.STEP_2_TITLE",
        bodyKey: "DOCS.MCP.STEP_2_DESC",
        code: {
          lang: "json",
          value: `{
  "mcpServers": {
    "unorouter": {
      "command": "npx",
      "args": ["-y", "unorouter-mcp"],
      "env": { "UNOROUTER_API_KEY": "YOUR_API_KEY" }
    }
  }
}`,
        },
      },
      {
        titleKey: "DOCS.MCP.STEP_3_TITLE",
        bodyKey: "DOCS.MCP.STEP_3_DESC",
        code: {
          lang: "bash",
          value:
            "claude mcp add unorouter -s user -e UNOROUTER_API_KEY=YOUR_API_KEY -- npx -y unorouter-mcp",
        },
      },
      {
        titleKey: "DOCS.MCP.STEP_4_TITLE",
        bodyKey: "DOCS.MCP.STEP_4_DESC",
        code: {
          lang: "text",
          value: `search_models  filter the live catalog (free_only option)
get_pricing    USD list prices per 1M tokens
chat           send a prompt to any model`,
        },
      },
    ],
    gotchaKeys: ["DOCS.MCP.GOTCHA_1", "DOCS.MCP.GOTCHA_2", "DOCS.MCP.GOTCHA_3"],
  },
];

export const CATEGORY_ORDER: SetupCategory[] = [
  "coding",
  "roleplay",
  "general",
  "cli",
];

export const CATEGORY_LABELS: Record<SetupCategory, TranslationKey> = {
  coding: "DOCS.SETUP_GUIDE.CATEGORY_CODING",
  roleplay: "DOCS.SETUP_GUIDE.CATEGORY_ROLEPLAY",
  general: "DOCS.SETUP_GUIDE.CATEGORY_GENERAL",
  cli: "DOCS.SETUP_GUIDE.CATEGORY_CLI",
};

export const CATEGORY_ICONS: Record<SetupCategory, IconName> = {
  coding: "code",
  roleplay: "drama",
  general: "message-circle",
  cli: "terminal",
};

export const CATEGORY_DESCRIPTIONS: Record<SetupCategory, TranslationKey> = {
  coding: "DOCS.SETUP_GUIDE.CATEGORY_CODING_DESC",
  roleplay: "DOCS.SETUP_GUIDE.CATEGORY_ROLEPLAY_DESC",
  general: "DOCS.SETUP_GUIDE.CATEGORY_GENERAL_DESC",
  cli: "DOCS.SETUP_GUIDE.CATEGORY_CLI_DESC",
};

export function setupGuidesByCategory(): Record<SetupCategory, SetupGuide[]> {
  const buckets: Record<SetupCategory, SetupGuide[]> = {
    coding: [],
    roleplay: [],
    general: [],
    cli: [],
  };
  for (const guide of SETUP_GUIDES) buckets[guide.category].push(guide);
  return buckets;
}

export function getSetupGuide(slug: string): SetupGuide | undefined {
  return SETUP_GUIDES.find((g) => g.slug === slug);
}

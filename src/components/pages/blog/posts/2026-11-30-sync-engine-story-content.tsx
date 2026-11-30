import { LINK_CHUNKS } from "@/components/pages/blog/post-sections";
import { Link } from "@/i18n/navigation";
import { APP_VALUES } from "@/lib/config/constants";
import { getTranslations } from "next-intl/server";

const P = "BLOG.POSTS.SYNC_ENGINE_STORY";
const SYNC_URL = "https://github.com/unorouter/new-api-sync";
const NPM_URL = "https://www.npmjs.com/package/ai-model-verifier";
const LM_DETECTOR_URL = "https://github.com/Ikaleio/lm-detector";

const external = (href: string) =>
  function ExternalLink(chunks: React.ReactNode) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer">
        {chunks}
      </a>
    );
  };

const VERIFIER_URL = "https://github.com/unorouter/ai-model-verifier";
const code = (path: string) => `${SYNC_URL}/blob/main/${path}`;
const tree = (path: string) => `${SYNC_URL}/tree/main/${path}`;

const GAPS = [
  { key: "GAP_WORKING", href: code("src/core/testing/runner.ts") },
  { key: "GAP_IDENTITY", href: VERIFIER_URL },
  { key: "GAP_PRICES", href: code("src/core/pricing/vote.ts") },
  { key: "GAP_CACHE", href: code("src/core/testing/verdict-cache.ts") },
  { key: "GAP_SWAPS", href: code("src/core/testing/authenticity.ts") },
  { key: "GAP_COST", href: code("src/core/pricing/compute.ts") },
  { key: "GAP_GRADER", href: tree("src/core/quality") },
  { key: "GAP_MAKERS", href: `${VERIFIER_URL}/tree/main/src/rules` },
  { key: "GAP_LEDGER", href: tree("src/core/sync/costs") },
] as const;

const TODAY = [
  "TODAY_DISCOVER",
  "TODAY_TEST",
  "TODAY_PRICE",
  "TODAY_WATCH",
  "TODAY_ACCOUNT",
] as const;

export async function SyncEngineStoryContent() {
  const t = await getTranslations();
  const marks = {
    ...LINK_CHUNKS,
    ...APP_VALUES,
    s: (chunks: React.ReactNode) => <strong>{chunks}</strong>,
    first: (chunks: React.ReactNode) => (
      <Link
        href={{
          pathname: "/blog/[slug]",
          params: { slug: "claude-authenticity" },
        }}
      >
        {chunks}
      </Link>
    ),
    lib: (chunks: React.ReactNode) => (
      <Link
        href={{
          pathname: "/blog/[slug]",
          params: { slug: "ai-model-verifier" },
        }}
      >
        {chunks}
      </Link>
    ),
    tester: (chunks: React.ReactNode) => (
      <Link href="/ai-api-model-tester">{chunks}</Link>
    ),
    sync: external(SYNC_URL),
    npm: external(NPM_URL),
    lmd: external(LM_DETECTOR_URL),
    verifier: external(VERIFIER_URL),
  };

  return (
    <>
      <p>{t.rich(`${P}.INTRO_P1`, marks)}</p>
      <p>{t.rich(`${P}.INTRO_P2`, marks)}</p>

      <h2 id="what-it-does">{t(`${P}.H_TODAY`)}</h2>
      <ul>
        {TODAY.map((key) => (
          <li key={key}>{t.rich(`${P}.${key}`, marks)}</li>
        ))}
      </ul>

      <h2 id="how-it-got-here">{t(`${P}.H_HISTORY`)}</h2>
      <p>{t.rich(`${P}.P_HISTORY_INTRO`, marks)}</p>
      {GAPS.map((gap) => (
        <p key={gap.key}>
          {t.rich(`${P}.${gap.key}`, marks)}{" "}
          <a href={gap.href} target="_blank" rel="noopener noreferrer">
            {t(`${P}.CODE_LINK`)}
          </a>
        </p>
      ))}

      <h2 id="still-open">{t(`${P}.H_OPEN`)}</h2>
      <p>{t.rich(`${P}.P_OPEN`, marks)}</p>

      <h2 id="use-it">{t(`${P}.H_USE_IT`)}</h2>
      <p>{t.rich(`${P}.P_USE`, marks)}</p>
      <p>{t.rich(`${P}.P_COMPAT`, marks)}</p>
    </>
  );
}

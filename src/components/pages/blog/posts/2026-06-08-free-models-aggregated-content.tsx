import { LINK_CHUNKS } from "@/components/pages/blog/post-sections";
import { Link } from "@/i18n/navigation";
import { APP_VALUES } from "@/lib/config/constants";
import { getTranslations } from "next-intl/server";

export async function FreeModelsAggregatedContent() {
  const t = await getTranslations();
  const code = { c: (chunks: React.ReactNode) => <code>{chunks}</code> };

  return (
    <>
      <p>
        {t.rich("BLOG.POSTS.FREE_MODELS_AGGREGATED.INTRO", {
          ...APP_VALUES,
          ...LINK_CHUNKS,
        })}
      </p>

      <h2 id="sources">{t("BLOG.POSTS.FREE_MODELS_AGGREGATED.H_SOURCES")}</h2>
      <p>{t("BLOG.POSTS.FREE_MODELS_AGGREGATED.P_SOURCES")}</p>

      <h2 id="limit">{t("BLOG.POSTS.FREE_MODELS_AGGREGATED.H_LIMIT")}</h2>
      <p>{t.rich("BLOG.POSTS.FREE_MODELS_AGGREGATED.P_LIMIT", code)}</p>

      <h2 id="failover">{t("BLOG.POSTS.FREE_MODELS_AGGREGATED.H_FAILOVER")}</h2>
      <p>{t("BLOG.POSTS.FREE_MODELS_AGGREGATED.P_FAILOVER")}</p>

      <h2 id="caveat">{t("BLOG.POSTS.FREE_MODELS_AGGREGATED.H_CAVEAT")}</h2>
      <p>{t("BLOG.POSTS.FREE_MODELS_AGGREGATED.P_CAVEAT")}</p>

      <h2 id="try">{t("BLOG.POSTS.FREE_MODELS_AGGREGATED.H_TRY")}</h2>
      <p>
        {t.rich("BLOG.POSTS.FREE_MODELS_AGGREGATED.CTA", {
          ...APP_VALUES,
          ...code,
          register: (chunks) => <Link href="/register">{chunks}</Link>,
          models: (chunks) => <Link href="/models">{chunks}</Link>,
        })}
      </p>
    </>
  );
}

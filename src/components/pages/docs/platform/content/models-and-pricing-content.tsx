import {
  DocAppLink,
  DocImage,
  DocKbd,
  DocPageLink,
  DocSection,
} from "@/components/pages/docs/doc-parts";
import { FREE_API_POSTS } from "@/components/pages/blog/free-api-posts";
import { APP_VALUES } from "@/lib/config/constants";
import { getTranslations } from "next-intl/server";
import { docKey } from "../../doc-template";

type DocHref = React.ComponentProps<typeof DocAppLink>["href"];

const P = "DOCS_PLATFORM.MODELS_AND_PRICING";

export async function ModelsAndPricingContent() {
  const t = await getTranslations();
  const k = (leaf: string) => t(docKey(P, leaf), APP_VALUES);
  const kLink = (leaf: string, href: DocHref) =>
    t.rich(docKey(P, leaf), {
      ...APP_VALUES,
      a: (chunks) => <DocAppLink href={href}>{chunks}</DocAppLink>,
    });

  return (
    <>
      <DocSection id="catalog" title={k("H_CATALOG")}>
        <p>{kLink("P_CATALOG_1", "/models")}</p>
        <DocImage
          src="/images/docs/platform-models-and-pricing-catalog.webp"
          alt={k("ALT_CATALOG")}
          width={2250}
          height={804}
        />
        <p>{kLink("P_CATALOG_2", "/rankings")}</p>
        <p>
          {k("P_CATALOG_SETUP")}{" "}
          <DocPageLink slug="quickstart">
            {t("DOCS_PLATFORM.QUICKSTART.TITLE")}
          </DocPageLink>
        </p>
      </DocSection>
      <DocSection id="free-vs-paid" title={k("H_FREE_VS_PAID")}>
        <p>
          {k("P_FREE_VS_PAID_1")} <DocKbd>gpt-oss-120b:free</DocKbd>
        </p>
        <p>{k("P_FREE_VS_PAID_2")}</p>
        <p>{k("P_FREE_VS_PAID_3")}</p>
        <p>
          {k("P_FREE_LIMITS_LINK")}{" "}
          <DocPageLink slug="errors-and-rate-limits">
            {t("DOCS_PLATFORM.ERRORS_AND_RATE_LIMITS.TITLE")}
          </DocPageLink>
        </p>
        <p>
          {k("P_CONSENT")}{" "}
          <DocPageLink slug="consents">
            {t("DOCS_PLATFORM.CONSENTS.TITLE")}
          </DocPageLink>
        </p>
        <p>{k("P_FREE_GUIDES")}</p>
        <ul>
          {FREE_API_POSTS.map((post) => (
            <li key={post.slug}>
              <DocAppLink
                href={{ pathname: "/blog/[slug]", params: { slug: post.slug } }}
              >
                {t(post.title, APP_VALUES)}
              </DocAppLink>
            </li>
          ))}
        </ul>
      </DocSection>
      <DocSection id="discounts" title={k("H_DISCOUNTS")}>
        <p>{k("P_DISCOUNTS_1")}</p>
        <DocImage
          src="/images/docs/pinning-group-prices.webp"
          alt={t("DOCS_PLATFORM.GROUP_PINNING.ALT_GROUP_PRICES")}
          width={1220}
          height={371}
        />
        <p>
          {k("P_DISCOUNTS_PIN")}{" "}
          <DocPageLink slug="group-pinning">
            {t("DOCS_PLATFORM.GROUP_PINNING.TITLE")}
          </DocPageLink>
        </p>
      </DocSection>
      <DocSection id="pricing" title={k("H_PRICING")}>
        <p>{k("P_PRICING_1")}</p>
        <p>{kLink("P_PRICING_2", "/pricing")}</p>
      </DocSection>
      <DocSection id="prompt-cache" title={k("H_PROMPT_CACHE")}>
        <p>{k("P_PROMPT_CACHE_1")}</p>
        <p>{k("P_PROMPT_CACHE_2")}</p>
      </DocSection>
      <DocSection id="availability" title={k("H_AVAILABILITY")}>
        <p>{k("P_AVAILABILITY_1")}</p>
        <p>{k("P_AVAILABILITY_2")}</p>
        <p>
          {k("P_AVAILABILITY_PIN")}{" "}
          <DocPageLink slug="group-pinning">
            {t("DOCS_PLATFORM.GROUP_PINNING.TITLE")}
          </DocPageLink>
        </p>
        <p>
          {k("P_AVAILABILITY_WATCH")}{" "}
          <DocPageLink slug="notifications">
            {t("DOCS_PLATFORM.NOTIFICATIONS.TITLE")}
          </DocPageLink>
        </p>
      </DocSection>
    </>
  );
}

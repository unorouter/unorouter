import { FREE_API_POSTS } from "@/components/pages/blog/free-api-posts";
import { Link } from "@/i18n/navigation";
import { APP_VALUES } from "@/lib/config/constants";
import { JsonLd } from "@/lib/seo/json-ld";
import { buildFAQPageSchema } from "@/lib/seo/structured-data";
import { getTranslations } from "next-intl/server";

const ENTRIES = [
  { q: "HOME.FAQ.Q5", a: "HOME.FAQ.A5", links: [] },
  { q: "HOME.FAQ.Q1", a: "HOME.FAQ.A1", links: [] },
  {
    q: "HOME.FAQ.Q2",
    a: "HOME.FAQ.A2",
    links: [
      { href: "/impressum", label: "IMPRESSUM.TITLE" },
      { href: "/privacy", label: "PRIVACY.TITLE" },
    ],
  },
  { q: "HOME.FAQ.Q3", a: "HOME.FAQ.A3", links: [] },
  {
    q: "HOME.FAQ.Q4",
    a: "HOME.FAQ.A4",
    links: [{ href: "/status", label: "STATUS.TITLE" }],
  },
] as const;

// Answers the questions people type next to the brand ("is it free", "is it
// safe", "is it down"), which otherwise landed on unrelated pages.
export async function FaqSection() {
  const t = await getTranslations();
  const entries = ENTRIES.map((e) => ({
    question: t(e.q, APP_VALUES),
    answer: t(e.a, APP_VALUES),
    links: e.links,
  }));

  const guides = [
    {
      key: "janitor",
      href: {
        pathname: "/docs/integrations/[slug]" as const,
        params: { slug: "janitor-ai" },
      },
      label: t("DOCS.JANITOR_AI.TITLE"),
    },
    {
      key: "docs",
      href: "/docs/platform" as const,
      label: t("DOCS_PLATFORM.INDEX.META.TITLE", APP_VALUES),
    },
    ...FREE_API_POSTS.map((post) => ({
      key: post.slug,
      href: { pathname: "/blog/[slug]" as const, params: { slug: post.slug } },
      label: t(post.title, APP_VALUES),
    })),
  ];

  return (
    <section className="relative z-10 mx-auto max-w-3xl px-6 py-16">
      <JsonLd id="home-faq" data={buildFAQPageSchema(entries)} />
      <h2 className="mb-8 text-2xl font-bold tracking-tight">
        {t("HOME.FAQ.TITLE", APP_VALUES)}
      </h2>
      <div className="border-border divide-border bg-background/60 divide-y border">
        {entries.map((e, i) => (
          // native details keeps every answer in the HTML for the FAQPage markup
          <details key={e.question} open={i === 0} className="group">
            <summary className="hover:bg-secondary/50 flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 font-medium transition-colors [&::-webkit-details-marker]:hidden">
              {e.question}
              <span className="text-muted-foreground font-mono text-lg leading-none transition-transform group-open:rotate-45">
                +
              </span>
            </summary>
            <div className="text-muted-foreground px-5 pb-5 text-sm leading-relaxed">
              {e.answer}
              {e.links.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-4">
                  {e.links.map((l) => (
                    <Link
                      key={l.href}
                      href={l.href}
                      className="text-foreground font-mono text-xs tracking-wide uppercase underline-offset-4 hover:underline"
                    >
                      {t(l.label)}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </details>
        ))}
      </div>
      <div className="mt-8 grid gap-3 sm:grid-cols-2">
        {guides.map((g) => (
          <Link
            key={g.key}
            href={g.href}
            className="border-border hover:border-foreground/40 hover:bg-secondary/50 flex items-center justify-between gap-3 border px-4 py-3 font-mono text-xs transition-colors"
          >
            <span>{g.label}</span>
            <span aria-hidden className="text-muted-foreground">
              &gt;
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}

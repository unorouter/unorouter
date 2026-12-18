import { localeUrl } from "@/i18n/navigation";
import { hasRealVendor, modelHref, vendorSlug } from "@/lib/utils/base";
import type { Locale } from "next-intl";

type DirectoryModel = { model_name: string; vendor: string };

// Mirrors the sitemap, a :free page with a paid sibling canonicalizes to it.
export function directoryModels(models: readonly DirectoryModel[]) {
  const names = new Set(models.map((m) => m.model_name));
  const byVendor = new Map<string, string[]>();
  const seen = new Set<string>();
  for (const m of models) {
    if (seen.has(m.model_name) || !hasRealVendor(m.vendor)) continue;
    const base = m.model_name.replace(/:free$/, "");
    if (base !== m.model_name && names.has(base)) continue;
    seen.add(m.model_name);
    const list = byVendor.get(m.vendor) ?? [];
    list.push(m.model_name);
    byVendor.set(m.vendor, list);
  }
  return [...byVendor.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map((entry) => ({
      vendor: entry[0],
      models: entry[1].sort((a, b) => a.localeCompare(b)),
    }));
}

// Over a thousand links for crawlers: plain anchors with the styling on the
// container, since a next-intl Link costs a lazy flight row per item.
export function ModelsDirectory(props: {
  locale: Locale;
  title: string;
  groups: ReturnType<typeof directoryModels>;
}) {
  if (props.groups.length === 0) return null;
  return (
    <section className="border-t border-border/50 px-4 py-8 md:px-6">
      <div className="mx-auto w-full max-w-360">
        <h2 className="mb-4 text-sm font-bold tracking-wider text-muted-foreground uppercase">
          {props.title}
        </h2>
        <div className="columns-2 gap-6 text-xs text-muted-foreground md:columns-3 lg:columns-4 xl:columns-5 [&_a:hover]:text-foreground [&_h3]:mb-1 [&_h3]:font-semibold [&_h3]:text-foreground [&_h3_a:hover]:underline [&_li]:mb-0.5 [&_li]:truncate [&_ul]:mb-4">
          {props.groups.map((group) => (
            <div key={group.vendor} className="break-inside-avoid">
              <h3>
                <a
                  href={localeUrl(props.locale, {
                    pathname: "/models/[...slug]",
                    params: { slug: [vendorSlug(group.vendor)] },
                  })}
                >
                  {group.vendor}
                </a>
              </h3>
              <ul>
                {group.models.map((name) => (
                  <li key={name}>
                    <a
                      href={localeUrl(
                        props.locale,
                        modelHref(name, group.vendor),
                      )}
                    >
                      {name}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

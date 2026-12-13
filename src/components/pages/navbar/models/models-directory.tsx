import { Link } from "@/i18n/navigation";
import { hasRealVendor, modelHref, vendorSlug } from "@/lib/utils/base";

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

export function ModelsDirectory(props: {
  title: string;
  groups: ReturnType<typeof directoryModels>;
}) {
  if (props.groups.length === 0) return null;
  return (
    <section className="border-border/50 border-t px-4 py-8 md:px-6">
      <div className="mx-auto w-full max-w-360">
        <h2 className="text-muted-foreground mb-4 text-sm font-bold tracking-wider uppercase">
          {props.title}
        </h2>
        <div className="columns-2 gap-6 md:columns-3 lg:columns-4 xl:columns-5">
          {props.groups.map((group) => (
            <div key={group.vendor} className="mb-4 break-inside-avoid">
              <h3 className="mb-1 text-xs font-semibold">
                <Link
                  href={{
                    pathname: "/models/[...slug]",
                    params: { slug: [vendorSlug(group.vendor)] },
                  }}
                  prefetch={false}
                  className="hover:underline"
                >
                  {group.vendor}
                </Link>
              </h3>
              <ul className="space-y-0.5">
                {group.models.map((name) => (
                  <li key={name} className="truncate">
                    <Link
                      href={modelHref(name, group.vendor)}
                      prefetch={false}
                      className="text-muted-foreground hover:text-foreground text-xs transition-colors"
                    >
                      {name}
                    </Link>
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

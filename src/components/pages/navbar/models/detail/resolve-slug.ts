import type { PricingCatalogDetail, PricingCatalogModel } from "@/openapi";
import { cache } from "react";
import type { ModelDetailData } from "@/lib/validation/data-policy";
import { rpc } from "@/lib/rpc";
import {
  getCatalog,
  getModelByName,
} from "@/server/models/pricing/pricing.service";
import {
  hasRealVendor,
  modelHref,
  modelMatchesSlug,
  vendorSlug,
} from "@/lib/utils/base";

export type ResolvedModel = {
  model: ModelDetailData;
  atCapacity: boolean;
  models: PricingCatalogModel[];
};

export const resolveSlug = cache(
  async (
    slug: string[],
  ): Promise<
    | { kind: "model"; model: ResolvedModel }
    | { kind: "vendor"; vendor: string }
    | { kind: "redirect"; model: PricingCatalogDetail }
    | { kind: "retired"; vendor: string }
    | null
  > => {
    if (slug.length === 0 || slug.length > 2) return null;
    if (slug.length === 1) {
      const vendor = await resolveVendor(slug[0]);
      if (vendor) return { kind: "vendor", vendor };
    }
    const segment = slug[slug.length - 1] ?? "";
    // Model ids are lowercase: a mistyped /DeepSeek/DeepSeek-V4-Pro link gets
    // the model page, not its vendor page or a 404.
    const lower = segment.toLowerCase();
    const hit =
      (await resolveModel(segment)) ??
      (lower === segment ? null : await resolveModel(lower));
    if (hit) {
      return isCanonical(slug, hit.model)
        ? { kind: "model", model: hit }
        : { kind: "redirect", model: hit.model };
    }
    // A model gone past its retire window under a vendor that still exists: send
    // its links and rankings to the vendor page instead of a 404. Only when the
    // catalog loaded, so an upstream blip never redirects a live model.
    if (slug.length === 2) {
      const catalog = await getCatalog().catch(() => null);
      const owner = catalog?.models.length
        ? await resolveVendor(slug[0] ?? "")
        : null;
      if (owner && hasRealVendor(owner))
        return { kind: "retired", vendor: owner };
    }
    return null;
  },
);

function isCanonical(
  slug: string[],
  model: { model_name: string; vendor: string },
): boolean {
  const canonical = canonicalHref(model).params.slug;
  if (canonical.length !== slug.length) return false;
  return canonical.every((part, i) =>
    i === canonical.length - 1
      ? modelMatchesSlug(model.model_name, slug[i] ?? "")
      : part === slug[i],
  );
}

async function resolveModel(slug: string): Promise<ResolvedModel | null> {
  if (!slug) return null;
  const catalog = await getCatalog().catch(() => null);
  const models = catalog?.models ?? [];
  const live = models.find((m) => modelMatchesSlug(m.model_name, slug));
  if (live) {
    const full = await getModelByName(live.model_name).catch(() => null);
    if (full) return { model: full, atCapacity: !live.online, models };
  }
  let name = slug;
  try {
    name = decodeURIComponent(slug);
  } catch {}
  const byName = await getModelByName(name).catch(() => null);
  if (byName) return { model: byName, atCapacity: true, models };
  return null;
}

async function resolveVendor(name: string): Promise<string | null> {
  if (!name) return null;
  const res = await rpc.api.models.pricing.vendor.get({
    query: { name },
  });
  return res.data?.[0]?.vendor ?? null;
}

export function canonicalHref(model: { model_name: string; vendor: string }) {
  return modelHref(model.model_name, model.vendor);
}

export function vendorHref(vendorName: string) {
  return {
    pathname: "/models/[...slug]" as const,
    params: { slug: [vendorSlug(vendorName)] },
  };
}

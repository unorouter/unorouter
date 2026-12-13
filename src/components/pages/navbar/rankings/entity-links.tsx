"use client";

import { vendorHref } from "@/components/pages/navbar/models/detail/resolve-slug";
import { usePricingCatalogQuery } from "@/hooks/models/pricing-hook";
import { Link } from "@/i18n/navigation";
import { hasRealVendor, modelHref } from "@/lib/utils/base";
import { cn } from "@/lib/utils";

type EntityLinkBaseProps = {
  className?: string;
  children?: React.ReactNode;
};

type ModelLinkProps = EntityLinkBaseProps & {
  modelName: string;
};

export function ModelLink(props: ModelLinkProps) {
  const catalog = usePricingCatalogQuery();
  // Usage logs carry context variants like "claude-opus-5[1m]" that have no page of their own.
  const name = props.modelName.replace(/\[[^\]]*\]$/, "");
  // Usage logs outlive the catalog, and a retired model's page is a 404.
  const live = catalog.data?.models.find((m) => m.model_name === name);
  if (!live) {
    return (
      <span className={props.className}>
        {props.children ?? props.modelName}
      </span>
    );
  }
  return (
    <Link
      href={modelHref(live.model_name, live.vendor)}
      // Every prefetch is a full server render of a model page. One open rankings tab fired
      // about 1,000 a minute (365,000 a day site wide) and took a gateway pod to its memory limit.
      prefetch={false}
      className={cn(
        "decoration-foreground/30 hover:decoration-foreground -my-1 inline-block py-1 underline decoration-1 underline-offset-4 transition-colors",
        props.className,
      )}
    >
      {props.children ?? props.modelName}
    </Link>
  );
}

type VendorLinkProps = EntityLinkBaseProps & {
  vendor: string;
};

export function VendorLink(props: VendorLinkProps) {
  if (!hasRealVendor(props.vendor)) {
    return (
      <span className={props.className}>{props.children ?? props.vendor}</span>
    );
  }
  return (
    <Link
      href={vendorHref(props.vendor)}
      prefetch={false}
      className={cn(
        "hover:text-foreground -my-1 inline-block py-1 underline decoration-current/40 decoration-1 underline-offset-2 transition-colors hover:decoration-current",
        props.className,
      )}
    >
      {props.children ?? props.vendor}
    </Link>
  );
}

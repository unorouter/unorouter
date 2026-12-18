import { Icon } from "@/components/ui/icon";
import { Link } from "@/i18n/navigation";
import { vendorDisplayName } from "@/lib/api/pricing";
import { getTranslations } from "next-intl/server";

interface ModelBreadcrumbProps {
  vendorName: string;
  vendorHref: string;
  modelName: string;
}

export async function ModelBreadcrumb(props: ModelBreadcrumbProps) {
  const t = await getTranslations();
  return (
    <nav
      aria-label="Breadcrumb"
      className="flex flex-wrap items-center gap-1.5 font-mono text-[11px] tracking-wide text-muted-foreground"
    >
      <Link href="/models" className="transition-colors hover:text-foreground">
        {t("NAV.MODELS")}
      </Link>
      <Icon name="chevron-right" className="h-3 w-3 shrink-0" />
      <a
        href={props.vendorHref}
        className="transition-colors hover:text-foreground"
      >
        {vendorDisplayName(props.vendorName)}
      </a>
      <Icon name="chevron-right" className="h-3 w-3 shrink-0" />
      <span className="max-w-[50vw] truncate text-foreground">
        {props.modelName}
      </span>
    </nav>
  );
}

"use client";

import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";

export function CompareBreadcrumb(props: { combo?: string }) {
  const t = useTranslations();
  return (
    <nav
      aria-label="Breadcrumb"
      className="mb-4 flex items-center gap-2 font-mono text-sm text-muted-foreground"
    >
      <Link href="/" className="transition-colors hover:text-foreground">
        {t("NAV.HOME")}
      </Link>
      <span>/</span>
      {props.combo ? (
        <>
          <Link
            href="/compare"
            className="transition-colors hover:text-foreground"
          >
            {t("MODELS.COMPARE.TITLE")}
          </Link>
          <span>/</span>
          <span className="truncate text-foreground">{props.combo}</span>
        </>
      ) : (
        <span className="text-foreground">{t("MODELS.COMPARE.TITLE")}</span>
      )}
    </nav>
  );
}

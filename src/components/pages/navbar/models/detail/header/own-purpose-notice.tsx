import { Icon } from "@/components/ui/icon";
import { Link } from "@/i18n/navigation";
import type { GroupDataPolicy } from "@/openapi";
import { getTranslations } from "next-intl/server";

// Mirrors the gateway: only a provider recorded as using inputs just to answer
// ("none") stays routable once the user objects.
export async function OwnPurposeNotice(props: {
  groupProviders: Record<string, GroupDataPolicy>;
}) {
  const t = await getTranslations();
  const answerOnly = Object.values(props.groupProviders).filter(
    (p) => p.prompts === "none",
  ).length;
  return (
    <div className="border-warning/40 bg-warning/10 mt-4 flex max-w-3xl items-start gap-2.5 rounded-md border px-3 py-2 text-left text-xs leading-relaxed">
      <Icon name="brain" className="text-warning mt-0.5 h-4 w-4 shrink-0" />
      <p className="text-foreground/75">
        <span className="text-foreground font-semibold">
          {t("MODEL_PAGE.OWN_PURPOSE_TITLE")}
        </span>{" "}
        {t("MODEL_PAGE.OWN_PURPOSE_BODY_SHORT")}{" "}
        <span className="text-foreground/90">
          {answerOnly > 0
            ? t("MODEL_PAGE.OWN_PURPOSE_OBJECT_OK", { count: answerOnly })
            : t("MODEL_PAGE.OWN_PURPOSE_OBJECT_BLOCKED")}
        </span>{" "}
        <Link
          href="/privacy"
          className="text-foreground hover:text-warning font-medium underline underline-offset-2"
        >
          {t("CONSENT.PRIVACY_LINK")}
        </Link>
      </p>
    </div>
  );
}

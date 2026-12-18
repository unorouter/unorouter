import { ConsentForm } from "@/components/pages/auth/consent-form";
import { CompanyName, LogoImage } from "@/components/elements/brand/brand";
import { Link, redirect } from "@/i18n/navigation";
import { APP_VALUES, AUTH_REDIRECT_QUERY } from "@/lib/config/constants";
import { env } from "@/lib/config/env";
import { rpc } from "@/lib/rpc";
import { getPageMetadata } from "@/lib/seo/metadata";
import { serverLocale, serverRequestHeaders } from "@/lib/utils/server";
import {
  authRequestInfoChecker,
  type AuthRequestInfo,
} from "@/lib/validation/auth";
import { safeParse } from "@/lib/validation/helpers";
import { getTranslations } from "next-intl/server";

export async function generateMetadata(props: {
  params: Promise<{ locale: string }>;
}) {
  const locale = await serverLocale(props);
  const t = await getTranslations({ locale });
  return getPageMetadata({
    locale,
    href: "/consent",
    title: t("AUTH.CONSENT.META_TITLE", APP_VALUES),
    description: t("AUTH.CONSENT.META_DESCRIPTION", APP_VALUES),
    keywords: "",
    robots: false,
  });
}

type ConsentSearchParams = {
  authRequestID?: string;
};

async function fetchAuthRequestInfo(
  id: string,
): Promise<AuthRequestInfo | null> {
  // fetch-ok: public API origin from env with an encoded id
  const res = await fetch(
    `${env.apiUrl}/oauth/v1/authorize/info?id=${encodeURIComponent(id)}`,
    { cache: "no-store" },
  );
  if (!res.ok) return null;
  const json: unknown = await res.json();
  const parsed = safeParse(authRequestInfoChecker, json);
  return parsed.success ? parsed.data : null;
}

type ConsentPageProps = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<ConsentSearchParams>;
};

export default async function ConsentPage(props: ConsentPageProps) {
  const params = await props.searchParams;
  const locale = await serverLocale(props);
  const t = await getTranslations();
  const authRequestID = params.authRequestID ?? "";

  const response = await rpc.api.auth.account.self.get(
    await serverRequestHeaders(),
  );
  if (response.status !== 200) {
    redirect({
      href: {
        pathname: "/login",
        query: {
          [AUTH_REDIRECT_QUERY]: `/consent${authRequestID ? `?authRequestID=${authRequestID}` : ""}`,
        },
      },
      locale,
    });
  }

  const info = authRequestID ? await fetchAuthRequestInfo(authRequestID) : null;

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-linear-to-br from-background via-muted to-background px-4 py-12">
      <div className="mb-8 flex animate-slide-up items-center gap-2">
        <Link href="/" className="flex items-center gap-2">
          <LogoImage width={36} height={36} />
          <CompanyName className="font-mono text-xl text-foreground" />
        </Link>
      </div>

      <ConsentForm
        callbackId={authRequestID}
        clientId={info?.client_id ?? ""}
        scope={info?.scope ?? ""}
      />

      <p className="mt-8 animate-fade-in text-center text-xs text-muted-foreground">
        <Link href="/terms" className="transition-colors hover:text-foreground">
          {t("FOOTER.LEGAL_TERMS")}
        </Link>
        {" · "}
        <Link
          href="/privacy"
          className="transition-colors hover:text-foreground"
        >
          {t("FOOTER.LEGAL_PRIVACY")}
        </Link>
      </p>
    </div>
  );
}

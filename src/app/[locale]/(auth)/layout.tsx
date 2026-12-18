import { LanguageProvider } from "@/components/provider/app/language-provider";
import { CompanyName, LogoImage } from "@/components/elements/brand/brand";
import { Link } from "@/i18n/navigation";
import getQueryClient from "@/lib/react-query/client";
import { queryKeys } from "@/lib/react-query/keys";
import { prefetchAuth, prefetchElysia } from "@/lib/react-query/prefetch";
import { rpc } from "@/lib/rpc";
import { redirectFromAuth } from "@/lib/utils/server";
import { HydrationBoundary, dehydrate } from "@tanstack/react-query";
import { getTranslations } from "next-intl/server";
import { ReactNode } from "react";

type Props = {
  children: ReactNode;
  params: Promise<{ locale: string }>;
};

export default async function AuthLayout(props: Props) {
  const t = await getTranslations();
  const queryClient = getQueryClient();

  await prefetchAuth(queryClient);
  if (queryClient.getQueryData(queryKeys.auth())) await redirectFromAuth();

  await prefetchElysia(queryClient, queryKeys.status(), () =>
    rpc.api.auth.account.status.get(),
  );

  return (
    <LanguageProvider scope="(auth)">
      <HydrationBoundary state={dehydrate(queryClient)}>
        <main className="flex min-h-dvh flex-col items-center justify-center bg-linear-to-br from-background via-muted to-background px-4 py-12">
          <div className="mb-8 flex animate-slide-up items-center gap-2">
            <Link href="/" className="flex items-center gap-2">
              <LogoImage width={36} height={36} priority />
              <CompanyName className="font-mono text-xl text-foreground" />
            </Link>
          </div>

          {props.children}

          <p className="mt-8 animate-fade-in text-center text-xs text-muted-foreground">
            <Link
              href="/terms"
              className="transition-colors hover:text-foreground"
            >
              {t("FOOTER.LEGAL_TERMS")}
            </Link>
            {" / "}
            <Link
              href="/privacy"
              className="transition-colors hover:text-foreground"
            >
              {t("FOOTER.LEGAL_PRIVACY")}
            </Link>
          </p>
        </main>
      </HydrationBoundary>
    </LanguageProvider>
  );
}

import { AffiliateCapture } from "@/components/pages/auth/affiliate-capture";
import { AuthRedirectCapture } from "@/components/pages/auth/auth-redirect-capture";
import { ClientRuntimeGuards } from "@/components/provider/app/client-runtime-guards";
import { InteractiveWidgetMeta } from "@/components/provider/app/interactive-widget-meta";
import { SwRegister } from "@/components/provider/app/sw-register";
import { Providers } from "@/components/provider/providers";
import { buildThemeCss, themeFontHrefs } from "@/lib/theme/build-css";
import { migrateTheme } from "@/lib/theme/migrate";
import { INITIAL_USER_THEME, USER_THEME_KEY } from "@/lib/theme/theme-types";
import { APP_VALUES } from "@/lib/config/constants";
import { JsonLd } from "@/lib/seo/json-ld";
import { getPageMetadata } from "@/lib/seo/metadata";
import {
  buildOrganizationSchema,
  buildWebSiteSchema,
} from "@/lib/seo/structured-data";
import { getCookieValue, serverLocale } from "@/lib/utils/server";
import { Viewport } from "next";
import { getTranslations } from "next-intl/server";
import dynamic from "next/dynamic";
import {
  JetBrains_Mono,
  Plus_Jakarta_Sans,
  Space_Grotesk,
} from "next/font/google";
import "../globals.css";

// interactive-widget is absent on purpose: see InteractiveWidgetMeta.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
};

const spaceGrotesk = Space_Grotesk({
  variable: "--font-sans",
  subsets: ["latin"],
  display: "swap",
  preload: false,
  // The generated Arial fallback fails where Arial is missing (Linux), which left only the browser's serif.
  fallback: ["ui-sans-serif", "system-ui", "sans-serif"],
});

// next/font sizes every fallback off Arial, and a proportional stand in wraps
// the mono chips differently, so the model header jumped when the font landed.
// "JetBrains Mono Local" in globals.css is a real 0.6em monospace with its metrics.
const jetbrainsMono = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  // "optional" kept the fallback (Courier New on Windows) for the whole visit.
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  fallback: ["JetBrains Mono Local", "monospace"],
});

const plusJakartaSans = Plus_Jakarta_Sans({
  variable: "--font-display",
  subsets: ["latin"],
  display: "swap",
  preload: false,
  // The generated Arial fallback fails where Arial is missing (Linux), which left only the browser's serif.
  fallback: ["ui-sans-serif", "system-ui", "sans-serif"],
});

export async function generateMetadata(props: {
  params: Promise<{ locale: string }>;
}) {
  const locale = await serverLocale(props);
  const t = await getTranslations({ locale });

  const metadata = getPageMetadata({
    locale,
    href: "/",
    title: t("METADATA.TITLE", APP_VALUES),
    description: t("METADATA.DESCRIPTION"),
    keywords: t("METADATA.KEYWORDS"),
  });
  // Site-wide fields only: a page without its own metadata (404s, detail pages)
  // inherited the home canonical and index,follow next to Next's 404 noindex.
  return {
    ...metadata,
    alternates: undefined,
    robots: undefined,
    openGraph: { ...metadata.openGraph, url: undefined },
  };
}

type Props = {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
};

const Toaster = dynamic(() =>
  import("@/components/ui/sonner").then((m) => ({ default: m.Toaster })),
);

const NotifyProvider = dynamic(() =>
  import("@/components/provider/app/notify-provider").then((m) => ({
    default: m.NotifyProvider,
  })),
);

const DEFAULT_THEME_CSS = buildThemeCss(INITIAL_USER_THEME);

export default async function LocaleLayout(props: Props) {
  const params = await props.params;
  const rawTheme = await getCookieValue<unknown>(USER_THEME_KEY);
  const userTheme = rawTheme === undefined ? undefined : migrateTheme(rawTheme);
  const themeCss = userTheme ? buildThemeCss(userTheme) : DEFAULT_THEME_CSS;
  const fontHrefs = userTheme ? themeFontHrefs(userTheme) : [];

  return (
    <html lang={params.locale} suppressHydrationWarning>
      <head>
        {/* A second head-level next-themes provider emits this script twice:
            next-themes does not dedupe across React trees. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem("theme");var d=t==="dark"||((!t||t==="system")&&matchMedia("(prefers-color-scheme: dark)").matches);var c=document.documentElement.classList;c.toggle("dark",d);c.toggle("light",!d)}catch(e){}`,
          }}
        />
        {/* Plain style, no href/precedence: React's float cache discards the
            textContent UserThemeProvider mutates for live edits. */}
        <style id="user-theme" dangerouslySetInnerHTML={{ __html: themeCss }} />
        {fontHrefs.map((href) => (
          <link key={href} rel="stylesheet" href={href} data-theme-font="" />
        ))}
      </head>
      <body
        className={`${plusJakartaSans.variable} ${jetbrainsMono.variable} ${spaceGrotesk.variable} flex min-h-dvh flex-col font-sans antialiased`}
      >
        <JsonLd id="organization-jsonld" data={buildOrganizationSchema()} />
        <JsonLd id="website-jsonld" data={buildWebSiteSchema(params.locale)} />
        <Providers userTheme={userTheme}>
          <Toaster richColors />
          <InteractiveWidgetMeta />
          <SwRegister />
          <NotifyProvider />
          <ClientRuntimeGuards />
          <AffiliateCapture />
          <AuthRedirectCapture />
          {props.children}
        </Providers>
      </body>
    </html>
  );
}

import { ClientIntlProvider } from "@/components/provider/app/client-intl-provider";
import {
  clientMessages,
  type ClientMessageScope,
} from "@/i18n/client-messages";
import { getLocale, getMessages, getTimeZone } from "next-intl/server";
import { ReactNode } from "react";

// A nested provider replaces its parent's messages, so `scope` names the
// directory whose routes it wraps and scripts/generate-client-messages.ts
// picks every key their client components can reach.
export async function LanguageProvider(props: {
  scope: ClientMessageScope;
  children: ReactNode;
}) {
  const [locale, timeZone, messages] = await Promise.all([
    getLocale(),
    getTimeZone(),
    getMessages(),
  ]);

  return (
    <ClientIntlProvider
      locale={locale}
      timeZone={timeZone}
      messages={clientMessages(messages, locale, props.scope)}
    >
      {props.children}
    </ClientIntlProvider>
  );
}

import { VoiceSettingsPage } from "@/components/pages/sidebar/chat/rp/voice/settings-page";
import { getPageMetadata, ogBadge } from "@/lib/seo/metadata";
import { serverLocale } from "@/lib/utils/server";
import { getTranslations } from "next-intl/server";

export async function generateMetadata(props: {
  params: Promise<{ locale: string }>;
}) {
  const locale = await serverLocale(props);
  const t = await getTranslations({ locale });
  return getPageMetadata({
    robots: false,
    locale,
    href: "/chat/voice",
    title: t("CHAT.VOICE.TITLE"),
    description: t("CHAT.VOICE.INTRO"),
    keywords: t("CHAT.VOICE.TITLE"),
    ogImage: ogBadge("chat", locale),
  });
}

export default function VoicePageRoute() {
  return <VoiceSettingsPage />;
}

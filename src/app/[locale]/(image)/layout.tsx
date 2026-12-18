import { LanguageProvider } from "@/components/provider/app/language-provider";
import { AuthHydration } from "@/components/provider/state/auth-hydration";
import { SidebarLayout } from "@/components/layout/sidebar/sidebar-layout";
import { ImageSessionList } from "@/components/pages/sidebar/image/history/image-gallery";
import { AuthSessionSync } from "@/components/provider/app/auth-session-sync";

export default async function ImageGroupLayout(props: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  return (
    <LanguageProvider scope="all">
      <AuthHydration>
        <SidebarLayout
          before={<AuthSessionSync />}
          navConfig="generate"
          chatContent={<ImageSessionList />}
        >
          {props.children}
        </SidebarLayout>
      </AuthHydration>
    </LanguageProvider>
  );
}

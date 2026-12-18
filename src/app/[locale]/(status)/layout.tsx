import { LanguageProvider } from "@/components/provider/app/language-provider";
import { ContentBoundary } from "@/components/elements/feedback/content-boundary";

type Props = {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
};

export default async function StatusLayout(props: Props) {
  return (
    <LanguageProvider scope="(status)">
      <main className="flex-1 bg-background">
        <ContentBoundary>{props.children}</ContentBoundary>
      </main>
    </LanguageProvider>
  );
}

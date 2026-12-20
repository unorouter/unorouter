import { PostSections } from "@/components/pages/blog/post-sections";
import { Link } from "@/i18n/navigation";
import type { ReactNode } from "react";

export function BuildSeries001ResultsContent() {
  return (
    <PostSections
      slug="build-series-001-results"
      chunks={{
        discord: (chunks: ReactNode) => <Link href="/discord">{chunks}</Link>,
        circuitfeed: (chunks: ReactNode) => (
          <a
            href="https://www.circuitfeed.tech/hackathon/build-with-unorouter?tab=results"
            target="_blank"
            rel="noopener"
          >
            {chunks}
          </a>
        ),
      }}
    />
  );
}

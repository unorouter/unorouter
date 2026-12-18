import { PostSections } from "@/components/pages/blog/post-sections";
import { CREEM_PARTNER_JOIN_URL } from "@/lib/config/constants";
import { Link } from "@/i18n/navigation";
import type { ReactNode } from "react";

export function PartnerProgramContent() {
  return (
    <PostSections
      slug="partner-program"
      chunks={{
        creem: (chunks: ReactNode) => (
          <a
            href={CREEM_PARTNER_JOIN_URL}
            rel="noopener noreferrer"
            target="_blank"
          >
            {chunks}
          </a>
        ),
        partner_docs: (chunks: ReactNode) => (
          <Link
            href={{
              pathname: "/docs/platform/[slug]",
              params: { slug: "partner-program" },
            }}
          >
            {chunks}
          </Link>
        ),
      }}
    />
  );
}

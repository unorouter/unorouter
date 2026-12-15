import { PostSections } from "@/components/pages/blog/post-sections";
import { APP_VALUES } from "@/lib/config/constants";
import { getTranslations } from "next-intl/server";

export async function LaunchContent() {
  const t = await getTranslations();

  return (
    <PostSections
      slug="launch"
      after={{ next: <p>{t("BLOG.POSTS.LAUNCH.P_SHIP", APP_VALUES)}</p> }}
    />
  );
}

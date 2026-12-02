import { Wrapped } from "@/components/pages/sidebar/wrapped/wrapped";
import getQueryClient from "@/lib/react-query/client";
import { prefetchAuth } from "@/lib/react-query/prefetch";
import { dehydrate, HydrationBoundary } from "@tanstack/react-query";

export default async function WrappedPage() {
  const queryClient = getQueryClient();
  await prefetchAuth(queryClient);

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <Wrapped />
    </HydrationBoundary>
  );
}

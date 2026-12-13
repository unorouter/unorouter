"use client";

import { useRef } from "react";
import { useNearViewport } from "@/hooks/ui/use-near-viewport";
import dynamic from "next/dynamic";

// A client module of its own: server components may not use ssr:false.
const FloatingIntegrationsMotion = dynamic(
  () =>
    import("@/components/pages/navbar/home/floating-integrations-motion").then(
      (m) => m.FloatingIntegrationsMotion,
    ),
  { ssr: false },
);

// The chips only show from lg up. The box is display none below that, never
// intersects, and so never loads or renders them on phones.
export function FloatingIntegrations(props: {
  titles: Record<string, string>;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const near = useNearViewport(ref, "0px");
  return (
    <div
      ref={ref}
      className="pointer-events-none absolute -inset-x-32 -inset-y-24 z-20 hidden motion-reduce:hidden lg:block"
    >
      {near && <FloatingIntegrationsMotion titles={props.titles} />}
    </div>
  );
}

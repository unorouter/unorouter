"use client";

import { useRef } from "react";
import { useNearViewport } from "@/hooks/ui/use-near-viewport";

// Mounts its children only once the box nears the viewport. The box keeps the
// caller's className from the first paint, so it must carry the final height
// or the late mount shifts the layout.
export function RenderNear(props: {
  className?: string;
  rootMargin?: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const near = useNearViewport(ref, props.rootMargin);
  return (
    <div ref={ref} className={props.className}>
      {near ? props.children : null}
    </div>
  );
}

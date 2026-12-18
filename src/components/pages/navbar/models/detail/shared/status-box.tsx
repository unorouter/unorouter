import type { ReactNode } from "react";

// Centered bordered box for loading / empty states in the detail tab sections.
export function StatusBox(props: { children: ReactNode }) {
  return (
    <div className="rounded-md border border-border p-4 text-center text-sm text-muted-foreground">
      {props.children}
    </div>
  );
}

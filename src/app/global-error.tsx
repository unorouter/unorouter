/* eslint-disable @next/next/no-location-assign-relative-destination */
"use client";

import type { RouteErrorProps } from "@/components/elements/feedback/error-fallback";
import { env } from "@/lib/config/env";
import { captureCaughtError } from "@/lib/utils/chat-debug-log";
import {
  clearAllClientStorage,
  formatError,
  isChunkLoadError,
  recoverChunkError,
} from "@/lib/utils/recovery";
import { useEffect, useState } from "react";

export default function GlobalError(props: RouteErrorProps) {
  const [clearing, setClearing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [recovering, setRecovering] = useState(false);

  useEffect(() => {
    console.error(props.error);
    const recovers = recoverChunkError(props.error);
    setRecovering(recovers);
    if (!recovers)
      captureCaughtError({ source: "global.error", error: props.error });
  }, [props.error]);

  const details = formatError(props.error);

  const reset = async () => {
    if (
      !window.confirm(
        "This deletes every chat, character and setting stored in this browser. Continue?",
      )
    )
      return;
    setClearing(true);
    await clearAllClientStorage();
    location.reload();
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(details);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  // The chunk repair waits out a rollout, so the reset button stays out of reach meanwhile.
  if (recovering) {
    return (
      <html>
        <body className="flex min-h-screen items-center justify-center bg-background p-4 font-sans text-sm text-muted-foreground">
          Loading the new version
        </body>
      </html>
    );
  }

  return (
    <html>
      <body className="flex min-h-screen items-center justify-center bg-background p-4 font-sans text-foreground">
        <div className="w-full max-w-lg space-y-4 text-center">
          <h2 className="text-2xl font-bold">Something went wrong</h2>
          <p className="text-sm text-muted-foreground">
            {isChunkLoadError(props.error)
              ? "A new version was released while this page was open. Try again or reload the page."
              : "An unexpected error occurred. If retrying does not help, reset the app data below to clear corrupt local state."}
          </p>

          <details className="text-left" open>
            <summary className="cursor-pointer text-sm font-medium text-muted-foreground hover:text-foreground">
              Error details
            </summary>
            <pre className="mt-2 max-h-64 overflow-auto rounded-md bg-muted p-3 text-left font-mono text-xs whitespace-pre-wrap">
              {details}
            </pre>
            <button
              onClick={copy}
              className="mt-2 rounded-md border border-border px-3 py-1.5 text-xs transition-colors hover:bg-muted"
            >
              {copied ? "Copied" : "Copy error"}
            </button>
          </details>

          <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
            <button
              onClick={props.reset}
              className="rounded-md bg-primary px-4 py-2 text-primary-foreground transition-colors hover:bg-primary/90"
            >
              Try again
            </button>
            {/* A missing chunk is a deploy race, never corrupt data, so wiping chats cannot fix it. */}
            {!isChunkLoadError(props.error) && (
              <button
                onClick={reset}
                disabled={clearing}
                className="rounded-md border border-destructive/50 px-4 py-2 text-destructive transition-colors hover:bg-destructive/10 disabled:opacity-50"
              >
                {clearing ? "Resetting..." : "Reset app data & reload"}
              </button>
            )}
            <button
              onClick={() => (window.location.href = "/")}
              className="rounded-md border border-border px-4 py-2 transition-colors hover:bg-muted"
            >
              Go home
            </button>
            {env.discordUrl && (
              <a
                href={env.discordUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-md border border-border px-4 py-2 text-center transition-colors hover:bg-muted"
              >
                Get help on Discord
              </a>
            )}
          </div>
        </div>
      </body>
    </html>
  );
}

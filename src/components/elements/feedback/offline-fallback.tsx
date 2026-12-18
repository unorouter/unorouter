"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { useTranslations } from "next-intl";

export function OfflineFallback() {
  const t = useTranslations();

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-muted">
            <Icon name="wifi-off" className="h-6 w-6 text-muted-foreground" />
          </div>
          <CardTitle className="text-xl font-semibold">
            {t("MAIN.OFFLINE.TITLE")}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-center">
          <p className="text-sm text-muted-foreground">
            {t("MAIN.OFFLINE.DESCRIPTION")}
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            <Button
              onClick={() => window.location.reload()}
              className="flex items-center gap-2"
            >
              <Icon name="refresh-cw" className="h-4 w-4" />
              {t("MAIN.ACTIONS.TRY_AGAIN")}
            </Button>
            {/* A plain element by id: the inline script on the offline page
                wires it, so it works while no chunk can load and React never
                hydrates. Not a <Button>, whose handler would need React. */}
            <button
              id="uno-repair"
              type="button"
              className="inline-flex h-9 items-center gap-2 rounded-md border border-input bg-background px-4 text-sm font-medium hover:bg-accent"
            >
              {t("MAIN.ACTIONS.REPAIR")}
            </button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

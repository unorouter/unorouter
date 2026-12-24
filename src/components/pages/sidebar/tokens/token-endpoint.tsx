"use client";

import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { ApiKeyActions } from "@/components/elements/code/api-key-actions";
import { useApiKey } from "@/hooks/ui/use-api-key";
import { env } from "@/lib/config/env";
import { copyText } from "@/lib/utils/client";
import { apiKeyRevealedAtom, obfuscateApiKey } from "@/store/client-store";
import { useAtomValue } from "jotai";
import { useTranslations } from "next-intl";
import ShikiHighlighter from "react-shiki";

const KEY_PLACEHOLDER = "YOUR_API_KEY";

export function TokenEndpoint() {
  const t = useTranslations();
  const apiKey = useApiKey().apiKey;
  const revealed = useAtomValue(apiKeyRevealedAtom);
  const endpoint = `${env.apiUrl}/v1/chat/completions`;
  const shownKey = apiKey
    ? revealed
      ? apiKey
      : obfuscateApiKey(apiKey)
    : KEY_PLACEHOLDER;
  const curlExample = `curl ${endpoint} \\
  -H "Authorization: Bearer ${KEY_PLACEHOLDER}" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "free-auto",
    "messages": [{"role": "user", "content": "Hello!"}],
    "stream": true
  }'`;

  const handleCopy = () => {
    void copyText(t, endpoint, t("TOKEN.ENDPOINT.COPIED"));
  };

  return (
    <div className="mb-6 rounded-lg border bg-muted/40 p-4">
      <div className="mb-2 flex items-center gap-2">
        <Icon name="link" className="h-4 w-4 text-muted-foreground" />
        <span className="font-mono text-[10px] tracking-widest text-muted-foreground uppercase">
          {t("TOKEN.ENDPOINT.LABEL")}
        </span>
      </div>
      <div className="flex min-w-0 items-center gap-1.5">
        <code className="block min-w-0 flex-1 truncate overflow-hidden rounded border bg-background px-2 py-1.5 font-mono text-xs text-foreground">
          {endpoint}
        </code>
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger
              render={
                <Button variant="ghost" size="icon-sm" onClick={handleCopy} />
              }
            >
              <Icon name="copy" className="h-3.5 w-3.5" />
            </TooltipTrigger>
            <TooltipContent>{t("TOKEN.ENDPOINT.COPY")}</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        {t("TOKEN.ENDPOINT.HINT")}
      </p>

      <div className="mt-4">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="font-mono text-[10px] tracking-widest text-muted-foreground uppercase">
            {t("TOKEN.ENDPOINT.CURL_EXAMPLE")}
          </span>
          <div className="flex items-center gap-1">
            <ApiKeyActions
              copyText={curlExample.replace(
                KEY_PLACEHOLDER,
                apiKey ?? KEY_PLACEHOLDER,
              )}
              showReveal={!!apiKey}
            />
          </div>
        </div>
        <ShikiHighlighter
          engine="javascript"
          language="bash"
          theme={{ dark: "vitesse-dark", light: "vitesse-light" }}
          addDefaultStyles={false}
          showLanguage={false}
          defaultColor="light-dark()"
          className="[&_pre]:overflow-x-auto [&_pre]:rounded [&_pre]:border [&_pre]:border-border/50 [&_pre]:bg-background [&_pre]:p-3 [&_pre]:font-mono [&_pre]:text-xs [&_pre]:leading-relaxed [&_pre]:whitespace-pre"
        >
          {curlExample.replace(KEY_PLACEHOLDER, shownKey)}
        </ShikiHighlighter>
      </div>
    </div>
  );
}

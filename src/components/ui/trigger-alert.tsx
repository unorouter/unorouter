"use client";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { chatStore } from "@/store/chat-store";
import { atom, useAtomValue } from "jotai";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";

type AlertRequest = {
  // network: text is the host, "allow" is the only answer that lets the request out
  kind: "input" | "select" | "network";
  text: string;
  options?: string[];
  resolve: (value: string) => void;
};

const alertRequestAtom = atom<AlertRequest | null>(null);

export function triggerAlert(
  kind: "normal" | "error" | "input" | "select",
  text: string,
  options?: string[],
): Promise<string> {
  if (kind === "normal") {
    toast.info(text);
    return Promise.resolve("");
  }
  if (kind === "error") {
    toast.error(text);
    return Promise.resolve("");
  }
  chatStore.get(alertRequestAtom)?.resolve("");
  return new Promise<string>((resolve) => {
    chatStore.set(alertRequestAtom, { kind, text, options, resolve });
  });
}

const NETWORK_KEY = "script-network:";
const networkAnswers = new Map<string, Promise<boolean>>();

function rememberedNetwork(host: string): boolean {
  try {
    return localStorage.getItem(NETWORK_KEY + host) === "allow";
  } catch {
    return false;
  }
}

// An allowed website stays allowed, a refused one is not asked about again until the
// page reloads, so a script cannot nag its way through.
export function askScriptNetwork(host: string): Promise<boolean> {
  if (rememberedNetwork(host)) return Promise.resolve(true);
  const known = networkAnswers.get(host);
  if (known) return known;
  chatStore.get(alertRequestAtom)?.resolve("");
  const answer = new Promise<string>((resolve) => {
    chatStore.set(alertRequestAtom, { kind: "network", text: host, resolve });
  }).then((value) => {
    if (value !== "allow") return false;
    try {
      localStorage.setItem(NETWORK_KEY + host, "allow");
    } catch {
      // storage blocked: the answer lasts until the reload
    }
    return true;
  });
  networkAnswers.set(host, answer);
  return answer;
}

function settle(value: string) {
  const request = chatStore.get(alertRequestAtom);
  if (!request) return;
  request.resolve(value);
  chatStore.set(alertRequestAtom, null);
}

export function TriggerAlertProvider() {
  const t = useTranslations();
  const request = useAtomValue(alertRequestAtom);
  const [value, setValue] = useState("");

  return (
    <AlertDialog
      open={request != null}
      onOpenChange={(open) => {
        if (!open) {
          settle("");
          setValue("");
        }
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {request?.kind === "network"
              ? t("CHAT.SCRIPT_NETWORK_TITLE", { host: request.text })
              : request?.text}
          </AlertDialogTitle>
          {request?.kind === "network" && (
            <AlertDialogDescription>
              {t("CHAT.SCRIPT_NETWORK_DESC")}
            </AlertDialogDescription>
          )}
          {request?.kind === "select" && (
            <AlertDialogDescription>
              {t("CHAT.TRIGGER_ALERT_SELECT_DESC")}
            </AlertDialogDescription>
          )}
        </AlertDialogHeader>
        {request?.kind === "input" && (
          <Input
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                settle(value);
                setValue("");
              }
            }}
          />
        )}
        {request?.kind === "select" && (
          <div className="flex flex-col gap-2">
            {(request.options ?? []).map((opt) => (
              <Button
                key={opt}
                variant="outline"
                className="justify-start"
                onClick={() => settle(opt)}
              >
                {opt}
              </Button>
            ))}
          </div>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel
            onClick={() => {
              settle("");
              setValue("");
            }}
          >
            {request?.kind === "network"
              ? t("CHAT.SCRIPT_NETWORK_BLOCK")
              : t("COMMON.CANCEL")}
          </AlertDialogCancel>
          {request?.kind === "network" && (
            <AlertDialogAction onClick={() => settle("allow")}>
              {t("CHAT.SCRIPT_NETWORK_ALLOW")}
            </AlertDialogAction>
          )}
          {request?.kind === "input" && (
            <AlertDialogAction
              onClick={() => {
                settle(value);
                setValue("");
              }}
            >
              {t("CHAT.TRIGGER_ALERT_OK")}
            </AlertDialogAction>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

"use client";

import { MyFormInput } from "@/components/elements/form/my-form-input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { confirm } from "@/components/ui/confirm";
import { Form } from "@/components/ui/form";
import { Icon } from "@/components/ui/icon";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useAuthQuery } from "@/hooks/auth/auth-hook";
import {
  useBindEmailMutation,
  useSendSettingsVerificationMutation,
  useUnbindOAuthMutation,
} from "@/hooks/auth/settings-hook";
import { useOAuthBind } from "@/hooks/auth/oauth-bind-hook";
import { useStatusQuery } from "@/hooks/ops/status-hook";
import {
  emailBindSchema,
  type EmailBindSchema,
} from "@/lib/validation/settings";
import { typeboxResolver } from "@hookform/resolvers/typebox";
import { Turnstile, type TurnstileInstance } from "@marsidev/react-turnstile";
import { copyText } from "@/lib/utils/client";
import { useTranslations } from "next-intl";
import { useQueryState } from "nuqs";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { formDefaults } from "@/lib/validation/helpers";

export function AccountCard() {
  const t = useTranslations();
  const authQuery = useAuthQuery();
  const user = authQuery.data;
  const statusQuery = useStatusQuery();
  const bindEmailMutation = useBindEmailMutation();
  const sendVerificationMutation = useSendSettingsVerificationMutation();
  const unbindOAuthMutation = useUnbindOAuthMutation();
  const [bindError, setBindError] = useQueryState("bind_error");
  const oauthBind = useOAuthBind();
  const connectionsRef = useRef<HTMLDivElement>(null);
  const sectionState = useQueryState("section");
  const focused = sectionState[0] === "connections";
  const setSection = sectionState[1];
  const hasUser = !!user;

  const [countdown, setCountdown] = useState(0);
  const [showEmailForm, setShowEmailForm] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState<string | undefined>();
  const turnstileRef = useRef<TurnstileInstance>(null);

  const turnstileEnabled = !!statusQuery.data?.turnstile_check;
  const turnstileSiteKey = statusQuery.data?.turnstile_site_key;

  const form = useForm({
    resolver: typeboxResolver(emailBindSchema),
    defaultValues: formDefaults(emailBindSchema),
  });

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
    return () => clearTimeout(timer);
  }, [countdown]);

  // OAuth bind returns land on this section. The card renders nothing until the user loads.
  useEffect(() => {
    if (!focused || !hasUser) return;
    connectionsRef.current?.scrollIntoView({ block: "center" });
    void setSection(null);
  }, [focused, hasUser, setSection]);

  useEffect(() => {
    if (!bindError) return;
    toast.error(bindError);
    void setBindError(null);
  }, [bindError, setBindError]);

  if (!user) return null;

  const emailBound = !!user.email;
  const emailValue = form.watch("email");

  function handleSendCode() {
    if (!emailValue) return;
    if (turnstileEnabled && !turnstileToken) return;
    sendVerificationMutation.mutate(
      { query: { email: emailValue, turnstile: turnstileToken } },
      {
        onSuccess: () => {
          toast.success(t("SETTINGS.ACCOUNT.CODE_SENT", { seconds: 60 }));
          setCountdown(60);
        },
        onError: () => {
          turnstileRef.current?.reset();
          setTurnstileToken(undefined);
        },
      },
    );
  }

  function onSubmitEmail(data: EmailBindSchema) {
    bindEmailMutation.mutate(
      {
        body: { email: data.email, code: data.verification_code },
      },
      {
        onSuccess: () => {
          toast.success(t("SETTINGS.ACCOUNT.EMAIL_BOUND"));
          setShowEmailForm(false);
          form.reset(formDefaults(emailBindSchema));
          turnstileRef.current?.reset();
          setTurnstileToken(undefined);
        },
      },
    );
  }

  async function handleOAuthUnbind(
    provider: "github" | "discord" | "google",
    label: string,
  ) {
    const ok = await confirm({
      title: t("SETTINGS.ACCOUNT.UNBIND_CONFIRM_TITLE", { provider: label }),
      description: t("SETTINGS.ACCOUNT.UNBIND_CONFIRM_DESCRIPTION", {
        provider: label,
      }),
      confirmLabel: t("SETTINGS.ACCOUNT.UNBIND"),
      cancelLabel: t("COMMON.CANCEL"),
      destructive: true,
    });
    if (!ok) return;
    unbindOAuthMutation.mutate(
      { bindingType: provider },
      {
        onSuccess: () => {
          toast.success(t("SETTINGS.ACCOUNT.UNBOUND", { provider: label }));
        },
      },
    );
  }

  function renderOAuthBinding(
    icon: React.ReactNode,
    label: string,
    boundId: string | undefined,
    idLabel: string,
    provider: "github" | "discord" | "google",
  ) {
    return (
      <div className="flex items-center justify-between rounded-md border p-3">
        <div className="flex items-center gap-2">
          {icon}
          <div>
            <span className="text-sm font-medium">{label}</span>
            <p className="text-xs text-muted-foreground">
              {boundId ? (
                <Tooltip>
                  <TooltipTrigger
                    onClick={() => {
                      void copyText(t, boundId, t("COMMON.COPIED_CLIPBOARD"));
                    }}
                    className="flex items-center gap-1 transition-colors hover:text-foreground"
                  >
                    {boundId}
                    <Icon name="copy" className="h-3 w-3" />
                  </TooltipTrigger>
                  <TooltipContent>{idLabel}</TooltipContent>
                </Tooltip>
              ) : (
                t("SETTINGS.ACCOUNT.NOT_BOUND")
              )}
            </p>
          </div>
        </div>
        {boundId ? (
          <Button
            variant="outline"
            size="sm"
            disabled={unbindOAuthMutation.isPending}
            onClick={() => handleOAuthUnbind(provider, label)}
          >
            {t("SETTINGS.ACCOUNT.UNBIND")}
          </Button>
        ) : (
          <Button
            variant="outline"
            size="sm"
            disabled={oauthBind.pending !== null}
            onClick={() => void oauthBind.bind(provider)}
          >
            {oauthBind.pending === provider
              ? "..."
              : t("SETTINGS.ACCOUNT.BIND")}
          </Button>
        )}
      </div>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("SETTINGS.ACCOUNT.TITLE")}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Icon name="mail" className="h-4 w-4 text-muted-foreground" />
            <span className="font-medium">
              {t("SETTINGS.ACCOUNT.EMAIL_BINDING")}
            </span>
          </div>

          {!showEmailForm ? (
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">
                {emailBound
                  ? user.email
                  : t("SETTINGS.ACCOUNT.EMAIL_NOT_BOUND")}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setShowEmailForm(true);
                  if (emailBound) form.setValue("email", user.email);
                }}
              >
                {emailBound
                  ? t("SETTINGS.ACCOUNT.MODIFY_EMAIL")
                  : t("SETTINGS.ACCOUNT.BIND_EMAIL")}
              </Button>
            </div>
          ) : (
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmitEmail)}>
                <div className="space-y-3">
                  <div className="flex gap-2">
                    <div className="flex-1">
                      <MyFormInput
                        control={form.control}
                        name="email"
                        schema={emailBindSchema}
                        type="email"
                        placeholder={t("SETTINGS.ACCOUNT.EMAIL_PLACEHOLDER")}
                      />
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="mt-0.5 shrink-0"
                      disabled={
                        !emailValue ||
                        countdown > 0 ||
                        sendVerificationMutation.isPending ||
                        (turnstileEnabled && !turnstileToken)
                      }
                      onClick={handleSendCode}
                    >
                      {countdown > 0
                        ? `${countdown}s`
                        : t("SETTINGS.ACCOUNT.SEND_CODE")}
                    </Button>
                  </div>
                  {turnstileEnabled && turnstileSiteKey && (
                    <div className="flex justify-center">
                      <Turnstile
                        ref={turnstileRef}
                        siteKey={turnstileSiteKey}
                        onSuccess={setTurnstileToken}
                      />
                    </div>
                  )}
                  <div className="flex gap-2">
                    <div className="flex-1">
                      <MyFormInput
                        control={form.control}
                        name="verification_code"
                        schema={emailBindSchema}
                        placeholder={t("SETTINGS.ACCOUNT.CODE_PLACEHOLDER")}
                      />
                    </div>
                    <Button
                      type="submit"
                      size="sm"
                      className="mt-0.5 shrink-0"
                      disabled={bindEmailMutation.isPending}
                    >
                      {t("SETTINGS.ACCOUNT.BIND")}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="mt-0.5"
                      onClick={() => {
                        setShowEmailForm(false);
                        form.reset(formDefaults(emailBindSchema));
                        turnstileRef.current?.reset();
                        setTurnstileToken(undefined);
                      }}
                    >
                      {t("COMMON.CANCEL")}
                    </Button>
                  </div>
                </div>
              </form>
            </Form>
          )}
        </div>

        <Separator />

        <div
          id="connections"
          ref={connectionsRef}
          className="scroll-mt-20 space-y-3"
        >
          <div className="space-y-1">
            <Label>{t("SETTINGS.ACCOUNT.OAUTH_BINDINGS")}</Label>
            {user.free_verified === false && (
              <p className="text-xs text-muted-foreground">
                {t("SETTINGS.ACCOUNT.LINK_HINT")}
              </p>
            )}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {renderOAuthBinding(
              <Icon name="github" className="h-5 w-5" />,
              t("SETTINGS.ACCOUNT.GITHUB"),
              user.github_id,
              "GitHub ID",
              "github",
            )}
            {renderOAuthBinding(
              <Icon name="brand-discord-si" className="h-5 w-5" />,
              t("SETTINGS.ACCOUNT.DISCORD"),
              user.discord_id,
              "Discord ID",
              "discord",
            )}
            {renderOAuthBinding(
              <Icon name="brand-google" className="h-5 w-5" />,
              t("SETTINGS.ACCOUNT.GOOGLE"),
              user.google_id,
              "Google ID",
              "google",
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

"use client";

import { PageContent } from "@/components/layout/sidebar/sidebar-layout";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Skeleton } from "@/components/ui/skeleton";
import { useWrappedQuery } from "@/hooks/billing/dashboard-hook";
import { Link } from "@/i18n/navigation";
import { dayjs } from "@/lib/utils/format/date";
import { motion } from "motion/react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { WrappedShareCard } from "./wrapped-share-card";
import { WrappedStory } from "./wrapped-story";

export function Wrapped() {
  const t = useTranslations();
  const year = dayjs().year();
  const query = useWrappedQuery({ year, offset_minutes: dayjs().utcOffset() });
  const data = query.data;
  const [open, setOpen] = useState(false);
  const [watched, setWatched] = useState(false);
  const autoplayed = useRef(false);

  useEffect(() => {
    if (!data || data.requests === 0 || autoplayed.current) return;
    autoplayed.current = true;
    setOpen(true);
  }, [data]);

  return (
    <PageContent>
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-fuchsia-600 via-violet-700 to-indigo-950 p-8 text-white sm:p-12">
        <motion.div
          className="absolute -top-24 -right-24 size-72 rounded-full bg-pink-400/40 blur-3xl"
          animate={{ scale: [1, 1.2, 1], opacity: [0.6, 0.9, 0.6] }}
          transition={{ duration: 6, repeat: Infinity }}
        />
        <motion.div
          className="absolute -bottom-32 -left-16 size-80 rounded-full bg-cyan-400/30 blur-3xl"
          animate={{ scale: [1.1, 0.9, 1.1] }}
          transition={{ duration: 8, repeat: Infinity }}
        />
        <div className="relative flex flex-col gap-4">
          <p className="font-mono text-xs tracking-[0.3em] text-white/75 uppercase">
            UnoRouter
          </p>
          <h1 className="text-6xl font-black tracking-tighter sm:text-8xl">
            {t("WRAPPED.HERO_TITLE", { year })}
          </h1>
          <p className="max-w-md text-lg text-white/85">
            {t("WRAPPED.HERO_TEXT")}
          </p>
          <div className="pt-2">
            {query.isError ? (
              <p className="text-white/90">{t("WRAPPED.ERROR")}</p>
            ) : !data ? (
              <p className="flex items-center gap-2 text-white/90">
                <Icon name="loader" className="size-4 animate-spin" />
                {t("WRAPPED.LOADING")}
              </p>
            ) : data.requests === 0 ? (
              <div className="flex flex-col items-start gap-3">
                <p className="font-semibold">{t("WRAPPED.EMPTY_TITLE")}</p>
                <p className="text-white/85">
                  {t("WRAPPED.EMPTY_TEXT", { year })}
                </p>
                <Button
                  variant="secondary"
                  nativeButton={false}
                  render={<Link href="/token" />}
                >
                  {t("WRAPPED.EMPTY_CTA")}
                </Button>
              </div>
            ) : (
              <Button
                size="lg"
                variant="secondary"
                className="rounded-full px-6"
                onClick={() => setOpen(true)}
              >
                <Icon name="play" />
                {watched ? t("WRAPPED.REPLAY") : t("WRAPPED.START")}
              </Button>
            )}
          </div>
        </div>
      </div>

      {!data && !query.isError && (
        <Skeleton className="mx-auto mt-8 aspect-[4/5] w-full max-w-sm rounded-2xl" />
      )}
      {data && data.requests > 0 && (
        <div className="mx-auto mt-8 w-full max-w-sm">
          <WrappedShareCard data={data} year={year} />
        </div>
      )}

      {open && data && (
        <WrappedStory
          data={data}
          year={year}
          onClose={() => {
            setOpen(false);
            setWatched(true);
          }}
        />
      )}
    </PageContent>
  );
}

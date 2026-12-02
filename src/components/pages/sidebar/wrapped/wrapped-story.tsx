"use client";

import { Icon } from "@/components/ui/icon";
import { dayjs } from "@/lib/utils/format/date";
import { formatTokens, quotaToDollars } from "@/lib/utils/format/number";
import type { Wrapped } from "@/openapi";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { hourPersonaKey, PERSONA_ICONS, pickPersona } from "./wrapped-persona";
import { WrappedShareCard } from "./wrapped-share-card";

const SLIDE_MS = 6500;

// A novel runs about 90,000 words, roughly 120,000 tokens.
export const TOKENS_PER_NOVEL = 120_000;

const GRADIENTS = [
  "from-fuchsia-600 via-purple-700 to-indigo-900",
  "from-emerald-500 via-teal-600 to-cyan-900",
  "from-orange-500 via-rose-600 to-purple-900",
  "from-sky-500 via-blue-700 to-indigo-950",
  "from-lime-400 via-emerald-600 to-teal-900",
  "from-pink-500 via-fuchsia-700 to-violet-950",
  "from-amber-400 via-orange-600 to-red-900",
  "from-cyan-400 via-sky-600 to-blue-950",
  "from-violet-500 via-purple-700 to-fuchsia-950",
  "from-zinc-800 via-zinc-900 to-black",
];

function useCountUp(target: number, active: boolean, ms = 1600) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!active) return;
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / ms);
      setValue(target * (1 - Math.pow(1 - p, 3)));
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, active, ms]);
  return value;
}

function Rise(props: {
  delay?: number;
  children: ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      className={props.className}
      initial={{ opacity: 0, y: 28 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: props.delay ?? 0, duration: 0.6, ease: "easeOut" }}
    >
      {props.children}
    </motion.div>
  );
}

function Eyebrow(props: { children: ReactNode }) {
  return (
    <p className="font-mono text-xs tracking-[0.3em] text-white/70 uppercase">
      {props.children}
    </p>
  );
}

function Big(props: { children: ReactNode }) {
  return (
    <p className="text-6xl leading-none font-black tracking-tighter break-words text-white tabular-nums sm:text-8xl">
      {props.children}
    </p>
  );
}

export function WrappedStory(props: {
  data: Wrapped;
  year: number;
  onClose: () => void;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const data = props.data;
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const holdStart = useRef(0);

  const number = (n: number) => Math.round(n).toLocaleString(locale);
  const topModels = data.top_models ?? [];
  const top = topModels[0];
  const topShare = top ? Math.round((top.requests / data.requests) * 100) : 0;
  const novels = Math.max(1, Math.round(data.tokens / TOKENS_PER_NOVEL));
  const months = data.months ?? [];
  const peakMonth = months.indexOf(Math.max(...months, 0));
  const monthName = (m: number, style: "long" | "narrow") =>
    new Intl.DateTimeFormat(locale, { month: style }).format(
      dayjs().year(props.year).month(m).date(1).toDate(),
    );
  const longDate = (day: string) =>
    new Intl.DateTimeFormat(locale, { dateStyle: "long" }).format(
      dayjs(day).toDate(),
    );
  const hourLabel = new Intl.DateTimeFormat(locale, { hour: "numeric" }).format(
    dayjs().hour(data.favorite_hour).minute(0).toDate(),
  );
  const persona = pickPersona(data);
  const freeShare = Math.round(
    ((data.free_requests ?? 0) / data.requests) * 100,
  );
  const perDay = Math.max(
    1,
    Math.round(data.requests / Math.max(1, data.active_days)),
  );
  const percent =
    data.top_percent < 1
      ? data.top_percent.toFixed(1)
      : String(Math.ceil(data.top_percent));

  const requestsCount = useCountUp(data.requests, index === 1);
  const tokensCount = useCountUp(data.tokens, index === 2);
  const streakCount = useCountUp(data.longest_streak, index === 6);

  const personaText = {
    EXPLORER: t("WRAPPED.PERSONA_EXPLORER_TEXT", { models: data.models }),
    LOYALIST: t("WRAPPED.PERSONA_LOYALIST_TEXT", {
      model: top?.name ?? "",
      share: topShare,
    }),
    FREE: t("WRAPPED.PERSONA_FREE_TEXT", { share: freeShare }),
    POWER: t("WRAPPED.PERSONA_POWER_TEXT", {
      spent: `$${quotaToDollars(data.quota).toFixed(0)}`,
    }),
    REGULAR: t("WRAPPED.PERSONA_REGULAR_TEXT"),
  }[persona];

  const slides: ReactNode[] = [
    <div key="intro" className="flex flex-col gap-6">
      <Rise>
        <p className="text-8xl font-black tracking-tighter text-white sm:text-9xl">
          {props.year}
        </p>
      </Rise>
      <Rise delay={0.3}>
        <p className="text-3xl font-bold text-white">
          {t("WRAPPED.S_INTRO_TITLE")}
        </p>
      </Rise>
      <Rise delay={0.6}>
        <p className="text-lg text-white/80">{t("WRAPPED.S_INTRO_TEXT")}</p>
      </Rise>
    </div>,
    <div key="requests" className="flex flex-col gap-4">
      <Rise>
        <Eyebrow>{t("WRAPPED.S_REQUESTS_PRE")}</Eyebrow>
      </Rise>
      <Big>{number(requestsCount)}</Big>
      <Rise delay={0.2}>
        <p className="text-3xl font-bold text-white">
          {t("WRAPPED.S_REQUESTS_POST")}
        </p>
      </Rise>
      <Rise delay={1.4}>
        <p className="text-lg text-white/80">
          {t("WRAPPED.S_REQUESTS_TEXT", {
            models: data.models,
            perDay: number(perDay),
          })}
        </p>
      </Rise>
    </div>,
    <div key="tokens" className="flex flex-col gap-4">
      <Rise>
        <Eyebrow>{t("WRAPPED.S_TOKENS_PRE")}</Eyebrow>
      </Rise>
      <Big>{formatTokens(tokensCount, locale)}</Big>
      <Rise delay={0.2}>
        <p className="text-3xl font-bold text-white">
          {t("WRAPPED.S_TOKENS_POST")}
        </p>
      </Rise>
      <Rise delay={1.2} className="flex flex-wrap gap-1.5 pt-2">
        {Array.from({ length: Math.min(novels, 40) }, (_, i) => (
          <motion.span
            key={i}
            className="inline-block h-8 w-2.5 rounded-sm bg-white/80"
            initial={{ scaleY: 0 }}
            animate={{ scaleY: 1 }}
            transition={{ delay: 1.3 + i * 0.03 }}
          />
        ))}
      </Rise>
      <Rise delay={1.6}>
        <p className="text-lg text-white/80">
          {t("WRAPPED.S_TOKENS_TEXT", { novels })}
        </p>
      </Rise>
    </div>,
    <div key="months" className="flex flex-col gap-6">
      <Rise>
        <Eyebrow>{t("WRAPPED.S_MONTHS_TITLE")}</Eyebrow>
      </Rise>
      <div className="flex h-56 items-end gap-1.5 sm:gap-2">
        {months.map((n, i) => (
          <div
            key={i}
            className="flex h-full flex-1 flex-col items-center justify-end gap-2"
          >
            <motion.div
              className={
                i === peakMonth
                  ? "w-full rounded-t-md bg-white"
                  : "w-full rounded-t-md bg-white/40"
              }
              initial={{ height: 0 }}
              animate={{
                height: `${Math.max(2, (n / Math.max(1, months[peakMonth] ?? 1)) * 100)}%`,
              }}
              transition={{
                delay: 0.3 + i * 0.08,
                duration: 0.6,
                ease: "easeOut",
              }}
            />
            <span className="text-[10px] text-white/70 uppercase">
              {monthName(i, "narrow")}
            </span>
          </div>
        ))}
      </div>
      <Rise delay={1.4}>
        <p className="text-2xl font-bold text-white">
          {t("WRAPPED.S_MONTHS_TEXT", {
            month: monthName(Math.max(0, peakMonth), "long"),
          })}
        </p>
      </Rise>
    </div>,
    <div key="top" className="flex flex-col gap-5">
      <Rise>
        <Eyebrow>{t("WRAPPED.S_TOP_PRE")}</Eyebrow>
      </Rise>
      <motion.p
        className="text-5xl leading-tight font-black tracking-tight break-all text-white sm:text-7xl"
        initial={{ opacity: 0, scale: 0.6, filter: "blur(12px)" }}
        animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
        transition={{ delay: 0.5, duration: 0.8, ease: "easeOut" }}
      >
        {top?.name}
      </motion.p>
      <Rise delay={1.1}>
        <p className="text-lg text-white/80">
          {t("WRAPPED.S_TOP_TEXT", {
            requests: number(top?.requests ?? 0),
            share: topShare,
          })}
        </p>
      </Rise>
      {topModels.length > 1 && (
        <div className="flex flex-col gap-2 pt-2">
          <Rise delay={1.6}>
            <Eyebrow>{t("WRAPPED.S_TOP_REST")}</Eyebrow>
          </Rise>
          {topModels.slice(1).map((m, i) => (
            <Rise key={m.name} delay={1.8 + i * 0.2}>
              <p className="truncate text-xl font-semibold text-white">
                <span className="text-white/60">{i + 2}.</span> {m.name}
              </p>
            </Rise>
          ))}
        </div>
      )}
    </div>,
    <div key="persona" className="flex flex-col gap-5">
      <Rise>
        <Eyebrow>{t("WRAPPED.S_PERSONA_PRE")}</Eyebrow>
      </Rise>
      <motion.div
        className="flex size-24 items-center justify-center rounded-full bg-white/15"
        initial={{ scale: 0, rotate: -90 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ delay: 0.3, type: "spring", stiffness: 160 }}
      >
        <Icon name={PERSONA_ICONS[persona]} className="size-12 text-white" />
      </motion.div>
      <Rise delay={0.6}>
        <p className="text-5xl font-black tracking-tight text-white sm:text-6xl">
          {t(`WRAPPED.PERSONA_${persona}`)}
        </p>
      </Rise>
      <Rise delay={1}>
        <p className="text-xl text-white/85">{personaText}</p>
      </Rise>
      <Rise delay={1.8} className="flex items-center gap-3 pt-4">
        <Icon
          name={
            data.favorite_hour < 5 || data.favorite_hour >= 18 ? "moon" : "sun"
          }
          className="size-6 text-white"
        />
        <p className="text-lg text-white">
          <span className="font-bold">{hourLabel}</span>
          <span className="text-white/70">
            {" "}
            {t(hourPersonaKey(data.favorite_hour))}
          </span>
        </p>
      </Rise>
    </div>,
    <div key="days" className="flex flex-col gap-4">
      <Rise>
        <Eyebrow>{t("WRAPPED.BUSIEST_DAY_LABEL")}</Eyebrow>
      </Rise>
      <Rise delay={0.2}>
        <p className="text-4xl font-black tracking-tight text-white sm:text-6xl">
          {longDate(data.busiest_day)}
        </p>
      </Rise>
      <Rise delay={0.5}>
        <p className="text-lg text-white/80">
          {t("WRAPPED.BUSIEST_DAY_CAPTION", {
            requests: number(data.busiest_day_requests),
          })}
        </p>
      </Rise>
      <Rise delay={1.2} className="pt-6">
        <Eyebrow>{t("WRAPPED.STREAK_LABEL")}</Eyebrow>
      </Rise>
      <Big>{t("WRAPPED.STREAK_VALUE", { days: Math.round(streakCount) })}</Big>
      <Rise delay={1.6}>
        <p className="text-lg text-white/80">
          {t("WRAPPED.STREAK_CAPTION", {
            active: number(data.active_days),
            date: longDate(data.first_day),
          })}
        </p>
      </Rise>
    </div>,
    <div key="rank" className="relative flex flex-col gap-4">
      {Array.from({ length: 18 }, (_, i) => (
        <motion.span
          key={i}
          className="absolute size-2 rounded-full bg-white"
          style={{ left: `${(i * 37) % 100}%`, top: `${(i * 53) % 100}%` }}
          initial={{ opacity: 0, scale: 0 }}
          animate={{ opacity: [0, 1, 0], scale: [0, 1.6, 0] }}
          transition={{
            delay: 0.8 + (i % 6) * 0.15,
            duration: 1.6,
            repeat: Infinity,
            repeatDelay: 1,
          }}
        />
      ))}
      <Rise>
        <p className="text-lg text-white/80">
          {t("WRAPPED.S_RANK_PRE", { users: number(data.users) })}
        </p>
      </Rise>
      <motion.p
        className="text-7xl leading-none font-black tracking-tighter text-white sm:text-9xl"
        initial={{ opacity: 0, scale: 2.2 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 0.5, duration: 0.7, ease: "backOut" }}
      >
        {t("WRAPPED.RANK_VALUE", { percent })}
      </motion.p>
      <Rise delay={1.4}>
        <p className="text-xl font-semibold text-white">
          {t("WRAPPED.S_RANK_TEXT")}
        </p>
      </Rise>
    </div>,
    <div key="outro" className="flex flex-col items-center gap-6">
      <Rise>
        <p className="text-center text-3xl font-black text-white">
          {t("WRAPPED.S_OUTRO_TITLE", { year: props.year })}
        </p>
      </Rise>
      <Rise delay={0.3} className="w-full max-w-sm">
        <WrappedShareCard data={data} year={props.year} />
      </Rise>
    </div>,
  ];

  const last = slides.length - 1;
  const go = (next: number) => {
    if (next > last) return;
    setIndex(Math.max(0, next));
  };

  useEffect(() => {
    if (paused || index === last) return;
    const timer = setTimeout(
      () => setIndex((i) => Math.min(i + 1, last)),
      SLIDE_MS,
    );
    return () => clearTimeout(timer);
  }, [index, paused, last]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") props.onClose();
      if (e.key === "ArrowRight" || e.key === " ")
        setIndex((i) => Math.min(i + 1, last));
      if (e.key === "ArrowLeft") setIndex((i) => Math.max(i - 1, 0));
    };
    window.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [last, props]);

  return (
    <MotionConfig reducedMotion="user">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t("WRAPPED.HERO_TITLE", { year: props.year })}
        className="fixed inset-0 z-50 bg-black"
      >
        <AnimatePresence mode="wait">
          <motion.div
            key={index}
            className={`absolute inset-0 bg-gradient-to-br ${GRADIENTS[index % GRADIENTS.length]}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4 }}
          >
            <div className="mx-auto flex h-full max-w-2xl flex-col justify-center px-6 py-24 sm:px-10">
              {slides[index]}
            </div>
          </motion.div>
        </AnimatePresence>

        {index < last && (
          <div
            className="absolute inset-0 z-10 flex"
            onPointerDown={() => {
              holdStart.current = performance.now();
              setPaused(true);
            }}
            onPointerUp={(e) => {
              setPaused(false);
              if (performance.now() - holdStart.current > 300) return;
              const rect = e.currentTarget.getBoundingClientRect();
              go(
                e.clientX - rect.left < rect.width / 3 ? index - 1 : index + 1,
              );
            }}
            onPointerLeave={() => setPaused(false)}
          />
        )}

        <div className="absolute inset-x-0 top-0 z-20 flex flex-col gap-3 px-4 pt-[max(env(safe-area-inset-top),1rem)]">
          <div className="flex gap-1">
            {slides.map((_, i) => (
              <div
                key={i}
                className="h-1 flex-1 overflow-hidden rounded-full bg-white/25"
              >
                {i < index && <div className="h-full w-full bg-white" />}
                {i === index && (
                  <motion.div
                    key={`${index}-${paused}`}
                    className="h-full bg-white"
                    initial={{ width: i === last ? "100%" : "0%" }}
                    animate={{ width: paused ? undefined : "100%" }}
                    transition={{ duration: SLIDE_MS / 1000, ease: "linear" }}
                  />
                )}
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] tracking-[0.3em] text-white/80 uppercase">
              {t("WRAPPED.HERO_TITLE", { year: props.year })}
            </span>
            <div className="flex items-center gap-1">
              {index > 0 && (
                <button
                  type="button"
                  onClick={() => go(index - 1)}
                  className="flex size-9 items-center justify-center rounded-full text-white hover:bg-white/15"
                  aria-label={t("WRAPPED.PREV")}
                >
                  <Icon name="chevron-left" className="size-5" />
                </button>
              )}
              {index < last && (
                <button
                  type="button"
                  onClick={() => go(index + 1)}
                  className="flex size-9 items-center justify-center rounded-full text-white hover:bg-white/15"
                  aria-label={t("WRAPPED.NEXT")}
                >
                  <Icon name="chevron-right" className="size-5" />
                </button>
              )}
              <button
                type="button"
                onClick={props.onClose}
                className="flex size-9 items-center justify-center rounded-full text-white hover:bg-white/15"
                aria-label={t("WRAPPED.CLOSE")}
              >
                <Icon name="x" className="size-5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </MotionConfig>
  );
}

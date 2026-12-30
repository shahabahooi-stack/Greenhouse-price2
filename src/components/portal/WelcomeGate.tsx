import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { LogIn } from "lucide-react";
import { dailyQuote } from "@/lib/daily-quote";

/**
 * صفحهٔ اول سامانه (قبل از ورود): تیتر اصلی سامانه، جملهٔ روزانه،
 * تاریخ و ساعت زندهٔ ایران و دکمهٔ ورود. سامانه فعلاً عمومی نیست.
 * زبان بصری: خاکستری مات مینیمال، کارت بسیار روشن و لهجه ذغالی.
 */
export function WelcomeGate() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const dateLabel = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
    timeZone: "Asia/Tehran",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(now);
  const timeLabel = new Intl.DateTimeFormat("fa-IR", {
    timeZone: "Asia/Tehran",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(now);

  return (
    <main
      dir="rtl"
      lang="fa"
      className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#e8e8ea] px-4 py-10 text-[#232326]"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div
          className="absolute inset-0 opacity-60"
          style={{
            backgroundImage:
              "linear-gradient(to left, rgba(35,35,38,0.045) 1px, transparent 1px), linear-gradient(to bottom, rgba(35,35,38,0.045) 1px, transparent 1px)",
            backgroundSize: "58px 58px",
            WebkitMaskImage:
              "radial-gradient(ellipse 62% 55% at 50% 0%, #000 30%, transparent 100%)",
            maskImage:
              "radial-gradient(ellipse 62% 55% at 50% 0%, #000 30%, transparent 100%)",
          }}
        />
        <div className="absolute -top-40 right-1/4 size-[34rem] rounded-full bg-[radial-gradient(circle,rgba(255,255,255,0.85),transparent_68%)] opacity-60 blur-[90px]" />
        <div className="absolute -left-32 top-48 size-[22rem] rounded-full bg-[radial-gradient(circle,rgba(35,35,38,0.12),transparent_70%)] opacity-50 blur-[90px]" />
      </div>

      <div className="relative z-10 w-full max-w-2xl rounded-[2rem] border border-white/70 bg-white/80 px-6 py-10 text-center shadow-[0_36px_80px_-44px_rgba(35,35,38,0.45)] backdrop-blur-md sm:px-10">
        <img
          src="/icons/kk-emblem-192.png"
          alt="کیان کشت یاران توس"
          className="mx-auto h-16 w-32 object-contain"
        />
        <p className="mt-4 text-sm font-semibold text-[#5c5c60]">کیان کشت یاران توس</p>

        <h1 className="mt-3 text-balance font-display text-3xl font-extrabold leading-[1.45] tracking-tight text-[#232326] sm:text-4xl">
          قیمت گلخانه را دقیق و شفاف برآورد کنید
        </h1>

        <p className="mx-auto mt-6 max-w-xl text-pretty text-base leading-8 text-[#55555a] sm:text-lg">
          {dailyQuote(now)}
        </p>

        <div className="mt-8 flex flex-col items-center justify-center gap-1.5 text-sm text-[#6b6b70]">
          <p>{dateLabel}</p>
          <p className="tabular-nums font-semibold text-[#232326]">{timeLabel}</p>
        </div>

        <div className="mt-10">
          <Link
            to="/login"
            search={{ next: "/" }}
            className="inline-flex items-center gap-2 rounded-full bg-[#232326] px-8 py-3.5 text-base font-bold text-white shadow-[0_18px_36px_-18px_rgba(35,35,38,0.7)] transition hover:bg-[#343438] hover:shadow-[0_20px_40px_-18px_rgba(35,35,38,0.75)]"
          >
            <LogIn className="size-5" aria-hidden="true" />
            ورود به سامانه
          </Link>
        </div>
      </div>
    </main>
  );
}

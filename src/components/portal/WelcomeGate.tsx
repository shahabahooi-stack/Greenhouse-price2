import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { LogIn } from "lucide-react";
import { dailyQuote } from "@/lib/daily-quote";

/**
 * صفحهٔ اول سامانه (قبل از ورود): تیتر اصلی سامانه، جملهٔ روزانه،
 * تاریخ و ساعت زندهٔ ایران و دکمهٔ ورود. سامانه فعلاً عمومی نیست.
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
      className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#080a14] px-4 py-10 text-[#eef2ec]"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div
          className="absolute inset-0 opacity-70"
          style={{
            backgroundImage:
              "linear-gradient(to left, rgba(16,185,129,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(16,185,129,0.08) 1px, transparent 1px)",
            backgroundSize: "58px 58px",
            WebkitMaskImage:
              "radial-gradient(ellipse 62% 55% at 50% 0%, #000 30%, transparent 100%)",
            maskImage:
              "radial-gradient(ellipse 62% 55% at 50% 0%, #000 30%, transparent 100%)",
          }}
        />
        <div className="absolute -top-40 right-1/4 size-[34rem] rounded-full bg-[radial-gradient(circle,rgba(16,185,129,0.5),transparent_68%)] opacity-50 blur-[90px]" />
        <div className="absolute -left-32 top-48 size-[22rem] rounded-full bg-[radial-gradient(circle,rgba(232,179,75,0.3),transparent_70%)] opacity-50 blur-[90px]" />
      </div>

      <div className="relative z-10 w-full max-w-2xl text-center">
        <p className="text-sm font-medium text-[#6ee7b7]">کیان کشت یاران توس</p>

        <h1 className="mt-4 text-balance font-display text-3xl font-extrabold leading-[1.4] tracking-tight text-white sm:text-4xl">
          قیمت گلخانه را{" "}
          <span className="bg-gradient-to-l from-[#6ee7b7] via-[#a7f3d0] to-[#e8b34b] bg-clip-text text-transparent">
            دقیق و شفاف
          </span>{" "}
          برآورد کنید
        </h1>

        <p className="mx-auto mt-6 max-w-xl text-pretty text-base leading-8 text-[#c4cec8] sm:text-lg">
          {dailyQuote(now)}
        </p>

        <div className="mt-8 flex flex-col items-center justify-center gap-1.5 text-sm text-[#a7b3ab]">
          <p>{dateLabel}</p>
          <p className="tabular-nums text-[#6ee7b7]">{timeLabel}</p>
        </div>

        <div className="mt-10">
          <Link
            to="/login"
            search={{ next: "/" }}
            className="inline-flex items-center gap-2 rounded-full bg-gradient-to-l from-[#10b981] via-[#6ee7b7] to-[#e8b34b] p-[1px] transition hover:brightness-110"
          >
            <span className="inline-flex items-center gap-2 rounded-full bg-[#0a1017] px-8 py-3.5 text-base font-bold text-[#eafff6]">
              <LogIn className="size-5" aria-hidden="true" />
              ورود به سامانه
            </span>
          </Link>
        </div>
      </div>
    </main>
  );
}

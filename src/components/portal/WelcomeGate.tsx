import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  CalendarDays,
  Clock,
  DraftingCompass,
  Layers,
  LogIn,
  Ruler,
  ThermometerSun,
} from "lucide-react";
import { dailyQuote } from "@/lib/daily-quote";

/**
 * صفحهٔ اول سامانه (قبل از ورود): لندینگ گلخانه با هدر سفید، هیروی عکس
 * گلخانه (تیتر اصلی سامانه، جملهٔ روزانه، تاریخ و ساعت زندهٔ ایران و
 * دکمهٔ ورود به سامانه) و کارت‌های توانمندی شرکت. سامانه فعلاً عمومی
 * نیست؛ همهٔ مسیرها به /login می‌روند و ثبت‌نام عمومی ندارد.
 */

const CAPABILITIES = [
  {
    icon: DraftingCompass,
    title: "طراحی و ساخت گلخانه",
    text: "طراحی سازه متناسب با محصول و اقلیم هر منطقه؛ از نقشهٔ پایه تا اجرای کامل اسکلت و پوشش.",
  },
  {
    icon: Ruler,
    title: "متره و برآورد دقیق",
    text: "محاسبهٔ شفاف متراژ و قیمت هر قلم، از اسکلت و پوشش تا تجهیزات، پیش از شروع ساخت.",
  },
  {
    icon: ThermometerSun,
    title: "سرمایش و گرمایش",
    text: "پد و فن، فوگر و کوره‌های هوای گرم متناسب با اقلیم گرم و خشک یا گرم و مرطوب منطقهٔ شما.",
  },
  {
    icon: Layers,
    title: "پوشش و تجهیزات",
    text: "پوشش پلاستیکی و پلی‌کربنات، آبیاری و مه‌پاش با مشخصات دقیق و قابل استعلام در پیش‌فاکتور.",
  },
] as const;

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
    <div dir="rtl" lang="fa" className="welcome-landing">
      <header className="welcome-header">
        <div className="welcome-header-inner">
          <div className="welcome-brand">
            <img src="/icons/kk-emblem-192.png" alt="نشان کیان کشت یاران توس" />
            <span className="welcome-brand-name">کیان کشت یاران توس</span>
          </div>
          <nav className="welcome-nav" aria-label="پیمایش صفحهٔ اول">
            <a href="#top">خانه</a>
            <a href="#services">توانمندی‌ها</a>
            <Link to="/login" search={{ next: "/" }} className="welcome-nav-login">
              ورود به سامانه
            </Link>
          </nav>
        </div>
      </header>

      <main id="top">
        <section className="welcome-hero" aria-label="معرفی سامانهٔ گلخانه">
          <div className="welcome-hero-media">
            <img
              className="welcome-hero-img"
              src="/images/hero-greenhouse.jpg"
              alt="راهروی مرکزی یک گلخانهٔ سرسبز با پوشش شیشه‌ای"
            />
            <div className="welcome-hero-shade" aria-hidden="true" />
            <div className="welcome-hero-content">
              <h1 className="welcome-hero-title">قیمت گلخانه را دقیق و شفاف برآورد کنید</h1>
              <p className="welcome-hero-quote">{dailyQuote(now)}</p>
              <div className="welcome-hero-meta">
                <span className="inline-flex items-center gap-2">
                  <CalendarDays aria-hidden="true" />
                  {dateLabel}
                </span>
                <span className="welcome-clock">
                  <Clock aria-hidden="true" />
                  {timeLabel}
                </span>
              </div>
              <Link to="/login" search={{ next: "/" }} className="welcome-hero-cta">
                <LogIn className="size-5" aria-hidden="true" />
                ورود به سامانه
                <ArrowLeft className="size-5" aria-hidden="true" />
              </Link>
            </div>
            <div className="welcome-hero-wave" aria-hidden="true">
              <svg viewBox="0 0 1440 96" preserveAspectRatio="none" focusable="false">
                <path
                  d="M0,0 L1440,0 L1440,26 C1100,72 900,96 720,96 C540,96 340,72 0,26 Z"
                  fill="#eef4ef"
                />
              </svg>
            </div>
          </div>
        </section>

        <section className="welcome-cards" id="services" aria-label="توانمندی‌های شرکت">
          <h2 className="welcome-cards-title">توانمندی‌های کیان کشت</h2>
          <p className="welcome-cards-sub">
            از طراحی و ساخت سازه تا مترهٔ دقیق و انتخاب تجهیزات؛ همه در یک سامانهٔ یکپارچه.
          </p>
          <div className="welcome-cards-grid">
            {CAPABILITIES.map((item) => {
              const Icon = item.icon;
              return (
                <article key={item.title} className="welcome-card">
                  <div className="welcome-card-icon">
                    <Icon aria-hidden="true" />
                  </div>
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                </article>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="welcome-footer">
        سامانهٔ داخلی کیان کشت یاران توس؛ ورود فقط با حساب کاربری سازمانی انجام می‌شود.
      </footer>
    </div>
  );
}

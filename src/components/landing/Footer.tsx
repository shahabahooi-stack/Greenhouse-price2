import { ArrowLeft } from "lucide-react";
import { footerGroups } from "./data";

/** Footer: brand, section links, a professional disclaimer and the portal entry. */
export function Footer() {
  return (
    <footer className="border-t border-white/[0.07] bg-[#060910]/90">
      <div className="mx-auto max-w-6xl px-4 py-14">
        <div className="grid gap-10 lg:grid-cols-[1.6fr_repeat(2,minmax(0,1fr))]">
          <div className="max-w-sm">
            <div className="flex items-center gap-2.5">
              <span className="kk-logo-tile size-10 p-1">
                <img
                  src="/icons/kk-emblem-192.png"
                  alt="نشان کیان کشت یاران توس"
                  width={40}
                  height={40}
                  className="size-full object-contain"
                />
              </span>
              <div className="leading-tight">
                <p className="font-display text-sm font-extrabold text-white">کیان کشت یاران توس</p>
                <p className="text-[11px] text-[#8fa096]">سامانهٔ متره و پیش‌فاکتور گلخانه</p>
              </div>
            </div>

            <p className="mt-4 text-[13px] leading-7 text-[#a7b3ab]">
              طراحی و ساخت گلخانه، همراه با سامانه‌ای که ابعاد پروژه را به مترهٔ شفاف، قیمت روز و
              پیش‌فاکتور رسمی تبدیل می‌کند.
            </p>

            <a
              href="/login"
              className="kk-gradient-border mt-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6ee7b7] focus-visible:ring-offset-2 focus-visible:ring-offset-[#080a14]"
            >
              <span className="kk-gradient-border-inner">
                ورود به سامانه
                <ArrowLeft className="size-3.5" aria-hidden="true" />
              </span>
            </a>
          </div>

          {footerGroups.map((group) => (
            <nav key={group.title} aria-label={group.title}>
              <h2 className="text-[11px] font-bold tracking-[0.1em] text-white">{group.title}</h2>
              <ul className="mt-3 space-y-2">
                {group.links.map((link) => (
                  <li key={link.label}>
                    <a
                      href={link.href}
                      className="text-[13px] text-[#8fa096] transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6ee7b7]"
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="mt-12 rounded-xl border border-[#e8b34b]/15 bg-[#e8b34b]/[0.04] p-4">
          <p className="text-[11px] leading-6 text-[#c4cec8]">
            <strong className="font-bold text-[#f3cf86]">توجه:</strong> اعداد این سامانه برآورد
            فنی و مالی است و جایگزین تأیید مهندسی، بازدید محل، شرایط قرارداد یا فاکتور رسمی نیست.
            قیمت‌ها تا زمان ثبت قیمت روز اعتبار دارند و موارد نامشخص در متره به‌صورت هشدار باقی
            می‌مانند.
          </p>
        </div>

        <div className="mt-6 flex flex-col gap-3 border-t border-white/[0.07] pt-6 text-[11px] text-[#8fa096] sm:flex-row sm:items-center sm:justify-between">
          <p>© کیان کشت یاران توس — همهٔ حقوق محفوظ است.</p>
          <ul className="flex flex-wrap gap-x-4 gap-y-2">
            <li>
              <a href="#trust" className="transition-colors hover:text-white">
                شفافیت محاسبات
              </a>
            </li>
            <li>
              <a href="#modules" className="transition-colors hover:text-white">
                بخش‌های سامانه
              </a>
            </li>
            <li>
              <a href="/login" className="transition-colors hover:text-white">
                ورود کاربران
              </a>
            </li>
          </ul>
        </div>
      </div>
    </footer>
  );
}

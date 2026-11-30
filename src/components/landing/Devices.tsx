import { SectionHeading } from "./primitives";
import { deviceChips, deviceFacts } from "./data";

/** Delivery facts: browser-only start, printable documents, installable on phones. */
export function Devices() {
  return (
    <section id="access" aria-labelledby="access-title" className="scroll-mt-24 py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-4">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:items-center">
          <div>
            <SectionHeading
              id="access-title"
              eyebrow="دسترسی"
              title="روی موبایل کارگاه و رایانهٔ دفتر، یکسان"
              description="برای شروع نصب لازم نیست؛ فقط وارد شوید. سند نهایی هم روی A4 چاپ می‌شود یا به‌صورت PDF تحویل داده می‌شود."
            />

            <dl className="mt-8 grid grid-cols-2 gap-x-4 gap-y-6">
              {deviceFacts.map((fact) => (
                <div key={fact.label}>
                  <dt className="text-[10px] tracking-[0.1em] text-[#8fa096] sm:text-[11px]">
                    {fact.label}
                  </dt>
                  <dd className="mt-1 font-mono text-2xl font-semibold text-white">{fact.value}</dd>
                  <p className="mt-1 text-[11px] text-[#7f8d85]">{fact.note}</p>
                </div>
              ))}
            </dl>

            <ul className="mt-8 flex flex-wrap gap-2">
              {deviceChips.map((chip) => (
                <li
                  key={chip}
                  className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-[11px] text-[#c4cec8]"
                >
                  {chip}
                </li>
              ))}
            </ul>
          </div>

          {/* A compact visual of the portal on a phone frame. */}
          <div className="kk-panel kk-hairline relative mx-auto w-full max-w-[19rem] rounded-[2rem] p-3">
            <div className="kk-inset rounded-[1.6rem] p-4">
              <div className="flex items-center gap-2 border-b border-white/[0.07] pb-3">
                <span className="kk-logo-tile size-7 p-1">
                  <img
                    src="/icons/kk-emblem-192.png"
                    alt=""
                    width={28}
                    height={28}
                    className="size-full object-contain"
                  />
                </span>
                <span className="text-[11px] font-bold text-white">متره و محاسبات</span>
                <span className="mr-auto font-mono text-[10px] text-[#6ee7b7]">۳ × ۹ × ۳۰</span>
              </div>

              <div className="mt-3 space-y-2">
                {[
                  ["مساحت سازه", "۸۱۰ متر مربع"],
                  ["سازه و پوشش", "۲ گروه کاری"],
                  ["اقلام بدون قیمت", "۰"],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    className="flex items-center justify-between rounded-lg bg-white/[0.03] px-3 py-2"
                  >
                    <span className="text-[10px] text-[#8fa096]">{label}</span>
                    <span className="font-mono text-[11px] text-white">{value}</span>
                  </div>
                ))}
              </div>

              <div className="mt-3 rounded-lg border border-[#10b981]/25 bg-[#10b981]/10 px-3 py-2">
                <p className="text-[10px] text-[#8fa096]">پیش‌فاکتور</p>
                <p className="mt-0.5 font-mono text-xs text-[#6ee7b7]">آمادهٔ چاپ · A4</p>
              </div>

              <div aria-hidden="true" className="mt-3 space-y-1.5">
                <span className="block h-1.5 w-full rounded-full bg-white/[0.07]" />
                <span className="block h-1.5 w-4/5 rounded-full bg-white/[0.05]" />
                <span className="block h-1.5 w-2/3 rounded-full bg-white/[0.04]" />
              </div>
            </div>
            <p className="mt-2 text-center text-[9px] text-[#6f7c74]">نمای نمونه از سامانه</p>
          </div>
        </div>
      </div>
    </section>
  );
}

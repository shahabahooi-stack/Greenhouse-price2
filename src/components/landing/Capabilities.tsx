import { capabilities } from "./data";

/** Four product facts drawn from the portal's real configuration. */
export function Capabilities() {
  return (
    <section
      id="features"
      aria-labelledby="features-title"
      className="scroll-mt-24 border-y border-white/[0.06] bg-[#060910]/70 py-14 sm:py-16"
    >
      <div className="mx-auto max-w-6xl px-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold tracking-[0.16em] text-[#6ee7b7]">امکانات</p>
            <h2
              id="features-title"
              className="mt-2 font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl"
            >
              ساخته‌شده برای کار واقعی گلخانه
            </h2>
          </div>
          <p className="text-[11px] text-[#8fa096]">همهٔ بخش‌ها روی یک پایگاه دادهٔ مشترک</p>
        </div>

        <dl className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
          {capabilities.map((item) => (
            <div key={item.label} className="kk-panel kk-panel-hover rounded-2xl p-4 sm:p-5">
              <dt className="text-[10px] leading-relaxed tracking-[0.1em] text-[#8fa096] sm:text-[11px]">
                {item.label}
              </dt>
              <dd className="mt-2.5 font-mono text-3xl font-semibold text-white">{item.value}</dd>
              <p className="mt-1.5 text-[11px] leading-relaxed text-[#7f8d85]">{item.note}</p>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

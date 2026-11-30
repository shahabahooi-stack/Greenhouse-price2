import { ClipboardCheck, Layers, ShieldCheck } from "lucide-react";
import { EstimateCard } from "./EstimateCard";

/** Hero: value proposition plus the live area estimator. */
export function Hero() {
  return (
    <section
      id="hero"
      aria-labelledby="hero-title"
      className="relative isolate overflow-hidden pb-14 pt-12 sm:pb-20 sm:pt-16"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="kk-grid kk-anim-drift absolute inset-0 opacity-70" />
        <div className="kk-orb kk-orb-emerald kk-anim-float absolute -top-40 right-1/4 size-[34rem]" />
        <div className="kk-orb kk-orb-gold kk-anim-float-slow absolute -left-32 top-48 size-[22rem]" />
        <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-b from-transparent to-[#080a14]" />
      </div>

      <div className="mx-auto max-w-6xl px-4">
        <div className="mx-auto max-w-3xl text-center">
          <p className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs text-[#c4cec8]">
            <span className="kk-anim-live size-1.5 rounded-full bg-[#34d399]" aria-hidden="true" />
            سامانهٔ متره، قیمت‌گذاری و پیش‌فاکتور گلخانه
          </p>

          <h1
            id="hero-title"
            className="mx-auto mt-6 max-w-3xl text-balance font-display text-[1.9rem] font-extrabold leading-[1.35] tracking-tight text-white sm:text-4xl lg:text-[2.9rem]"
          >
            قیمت گلخانه را{" "}
            <span className="bg-gradient-to-l from-[#6ee7b7] via-[#a7f3d0] to-[#e8b34b] bg-clip-text text-transparent">
              دقیق و شفاف
            </span>{" "}
            برآورد کنید
          </h1>

          <p className="mx-auto mt-5 max-w-2xl text-pretty text-sm leading-8 text-[#a7b3ab] sm:text-base">
            کیان کشت یاران توس ابعاد سازه را به مترهٔ اقلام، قیمت روز و پیش‌فاکتور رسمی تبدیل
            می‌کند؛ همه در یک سامانهٔ واحد که هر عددش تا مرجع محاسبه قابل ردیابی است.
          </p>
        </div>

        <EstimateCard />

        <ul className="mx-auto mt-8 flex max-w-2xl flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[11px] text-[#8fa096] sm:text-xs">
          <li className="flex items-center gap-2">
            <Layers className="size-4 text-[#6ee7b7]" aria-hidden="true" />
            متره بر پایهٔ مرجع محاسبهٔ شرکت
          </li>
          <li className="flex items-center gap-2">
            <ShieldCheck className="size-4 text-[#6ee7b7]" aria-hidden="true" />
            قیمت‌های تاریخ‌دار و مشترک
          </li>
          <li className="flex items-center gap-2">
            <ClipboardCheck className="size-4 text-[#e8b34b]" aria-hidden="true" />
            پیش‌فاکتور رسمی A4
          </li>
        </ul>
      </div>
    </section>
  );
}

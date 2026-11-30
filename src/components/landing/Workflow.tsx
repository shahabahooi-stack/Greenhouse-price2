import { ArrowLeft } from "lucide-react";
import { SectionHeading } from "./primitives";
import { steps } from "./data";
import { fa } from "./format";

/** Three-step workflow with a static stepper (no invented progress numbers). */
export function Workflow() {
  return (
    <section
      id="how"
      aria-labelledby="how-title"
      className="scroll-mt-24 border-t border-white/[0.06] py-16 sm:py-20"
    >
      <div className="mx-auto max-w-6xl px-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <SectionHeading
            id="how-title"
            eyebrow="روش کار"
            title="سه گام تا پیش‌فاکتور"
            description="هر گام خروجی مشخصی دارد و گام بعدی روی همان خروجی ساخته می‌شود؛ چیزی دوباره وارد نمی‌شود."
          />
          <a
            href="/login"
            className="inline-flex items-center gap-2 rounded-full border border-white/10 px-4 py-2 text-xs font-semibold text-[#d5ded8] transition-colors hover:border-[#6ee7b7]/50 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6ee7b7]"
          >
            شروع کنید
            <ArrowLeft className="size-3.5" aria-hidden="true" />
          </a>
        </div>

        <ol className="mt-8 grid gap-4 md:grid-cols-3">
          {steps.map((step, index) => (
            <li key={step.title} className="kk-panel kk-panel-hover rounded-2xl p-5">
              <div className="flex items-center justify-between gap-3">
                <span
                  aria-hidden="true"
                  className="grid size-9 place-items-center rounded-lg border border-[#e8b34b]/30 bg-[#e8b34b]/10 font-mono text-sm font-bold text-[#f3cf86]"
                >
                  {fa(index + 1)}
                </span>
                <span className="font-mono text-[10px] text-[#8fa096]">
                  گام {fa(index + 1)} از {fa(steps.length)}
                </span>
              </div>

              <h3 className="mt-4 text-sm font-bold text-white">{step.title}</h3>
              <p className="mt-2 text-[13px] leading-7 text-[#a7b3ab]">{step.body}</p>

              <div aria-hidden="true" className="mt-4 flex gap-1">
                {steps.map((_, barIndex) => (
                  <span
                    key={barIndex}
                    className={
                      barIndex <= index
                        ? "h-1 flex-1 rounded-full bg-gradient-to-l from-[#10b981] to-[#6ee7b7]"
                        : "h-1 flex-1 rounded-full bg-white/[0.07]"
                    }
                  />
                ))}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

import { ArrowLeft, Check } from "lucide-react";
import { Panel, SectionHeading } from "./primitives";
import { trustPoints } from "./data";

/** Transparency guarantees: dated prices, role-based access, printable documents. */
export function Trust() {
  return (
    <section
      id="trust"
      aria-labelledby="trust-title"
      className="scroll-mt-24 border-t border-white/[0.06] py-16 sm:py-20"
    >
      <div className="mx-auto max-w-6xl px-4">
        <SectionHeading
          id="trust-title"
          eyebrow="اعتماد و شفافیت"
          title="عددی که نمی‌توانی ردیابی کنی، به کار نمی‌آید"
          description="در برآورد گلخانه، تفاوت یک قیمت قدیمی با قیمت روز یعنی تفاوت یک قرارداد. سامانه برای همین ساخته شده است."
          align="center"
        />

        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {trustPoints.map((point) => (
            <Panel key={point.title} as="article" hover className="flex flex-col p-6">
              <div className="flex items-center gap-3">
                <span
                  aria-hidden="true"
                  className="grid size-9 shrink-0 place-items-center rounded-lg border border-[#10b981]/25 bg-[#10b981]/10"
                >
                  <Check className="size-4 text-[#6ee7b7]" />
                </span>
                <h3 className="text-sm font-bold text-white">{point.title}</h3>
              </div>
              <p className="mt-4 flex-1 text-[13px] leading-7 text-[#a7b3ab]">{point.body}</p>
            </Panel>
          ))}
        </div>

        <Panel className="mt-4 flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-bold text-white">هر قلم متره، تا مرجع محاسبه‌اش</p>
            <p className="mt-1 max-w-xl text-xs leading-6 text-[#a7b3ab]">
              کنار هر ردیف فهرست اقلام، مرجع محاسبه نمایش داده می‌شود تا بررسی مهندسی و تأیید
              کارفرما سریع‌تر انجام شود. موارد نامشخص هم به‌جای حدس زدن، به‌صورت هشدار می‌مانند.
            </p>
          </div>
          <a
            href="/login"
            className="kk-gradient-border shrink-0 self-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6ee7b7] focus-visible:ring-offset-2 focus-visible:ring-offset-[#080a14] sm:self-auto"
          >
            <span className="kk-gradient-border-inner">
              ورود به سامانه
              <ArrowLeft className="size-3.5" aria-hidden="true" />
            </span>
          </a>
        </Panel>
      </div>
    </section>
  );
}

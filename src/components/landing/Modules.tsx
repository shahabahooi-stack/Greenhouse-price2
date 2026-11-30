import { SectionHeading } from "./primitives";
import { modules, otherModules } from "./data";

/** Table of the portal's main modules, kept honest about who each serves. */
export function Modules() {
  return (
    <section id="modules" aria-labelledby="modules-title" className="scroll-mt-24 py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-4">
        <SectionHeading
          id="modules-title"
          eyebrow="بخش‌های سامانه"
          title="از ابعاد تا پیش‌فاکتور، در یک جریان"
          description="هر بخش برای یک نقش مشخص نوشته شده و داده‌اش را با بقیهٔ سامانه شریک می‌کند؛ لازم نیست عددی را دوباره وارد کنید."
        />

        <div className="kk-panel mt-8 overflow-hidden rounded-2xl">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[34rem] border-collapse text-right">
              <caption className="sr-only">
                بخش‌های سامانه، نقش‌هایی که از آن استفاده می‌کنند و کاری که انجام می‌دهد
              </caption>
              <thead>
                <tr className="border-b border-white/[0.07] text-[10px] text-[#8fa096] sm:text-[11px]">
                  <th scope="col" className="px-4 py-3.5 font-semibold sm:px-5">
                    بخش
                  </th>
                  <th scope="col" className="hidden px-4 py-3.5 font-semibold sm:table-cell">
                    برای چه کسی
                  </th>
                  <th scope="col" className="px-4 py-3.5 font-semibold">
                    چه کاری انجام می‌دهد
                  </th>
                </tr>
              </thead>
              <tbody>
                {modules.map((item) => (
                  <tr
                    key={item.name}
                    className="border-b border-white/[0.05] transition-colors last:border-0 hover:bg-white/[0.025]"
                  >
                    <th
                      scope="row"
                      className="whitespace-nowrap px-4 py-4 text-right text-sm font-bold text-white sm:px-5"
                    >
                      {item.name}
                    </th>
                    <td className="hidden px-4 py-4 text-xs text-[#a7b3ab] sm:table-cell">
                      {item.audience}
                    </td>
                    <td className="px-4 py-4 text-[13px] leading-relaxed text-[#a7b3ab]">
                      {item.job}
                      <span className="mt-1 block text-[11px] text-[#8fa096] sm:hidden">
                        {item.audience}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <p className="mt-3 text-[11px] leading-relaxed text-[#7f8d85]">{otherModules}</p>
      </div>
    </section>
  );
}

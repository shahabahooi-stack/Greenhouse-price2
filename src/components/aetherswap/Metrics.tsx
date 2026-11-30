import { metrics } from "./data";

/** Protocol metrics — four figures, two columns on phones, four from lg. */
export function Metrics() {
  return (
    <section
      id="analytics"
      aria-labelledby="metrics-title"
      className="scroll-mt-24 border-y border-white/[0.06] bg-[#060810]/70 py-14 sm:py-16"
    >
      <div className="mx-auto max-w-6xl px-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#a78bfa]">
              Protocol
            </p>
            <h2
              id="metrics-title"
              className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl"
            >
              Live metrics, straight from the chain
            </h2>
          </div>
          <p className="flex items-center gap-2 font-mono text-[11px] text-[#8b93a7]">
            <span className="ax-anim-live size-1.5 rounded-full bg-[#34d399]" aria-hidden="true" />
            Updated 12s ago
          </p>
        </div>

        <dl className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
          {metrics.map((metric) => (
            <div key={metric.label} className="ax-panel ax-panel-hover rounded-2xl p-4 sm:p-5">
              <dt className="text-[10px] uppercase leading-relaxed tracking-[0.14em] text-[#8b93a7] sm:text-[11px]">
                {metric.label}
              </dt>
              <dd className="mt-2.5 font-mono text-2xl font-medium tracking-tight text-white sm:text-3xl">
                {metric.value}
              </dd>
              <p className="mt-1.5 text-[11px] text-[#7d8698]">{metric.note}</p>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

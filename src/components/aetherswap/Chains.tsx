import { SectionHeading } from "./primitives";
import { ChainMark } from "./icons";
import { chains } from "./data";

const highlights = [
  { label: "Median settlement", value: "0.4s" },
  { label: "Networks", value: "14" },
  { label: "Bridge routes", value: "38" },
  { label: "Failed fills", value: "0.02%" },
] as const;

/** Supported L1/L2 rails with sub-second finality highlights. */
export function Chains() {
  return (
    <section aria-labelledby="chains-title" className="scroll-mt-24 py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-4">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-center">
          <div>
            <SectionHeading
              id="chains-title"
              eyebrow="Cross-chain compatibility"
              title="One balance across every chain you use"
              description="A shared router settles on L1 and L2 rails, then bridges the remainder through audited message relays. Funds never sit in a custodial pool."
            />

            <dl className="mt-8 grid grid-cols-2 gap-x-4 gap-y-6">
              {highlights.map((item) => (
                <div key={item.label}>
                  <dt className="text-[10px] uppercase tracking-[0.14em] text-[#8b93a7] sm:text-[11px]">
                    {item.label}
                  </dt>
                  <dd className="mt-1 font-mono text-2xl text-white">{item.value}</dd>
                </div>
              ))}
            </dl>

            <p className="mt-8 inline-flex items-center gap-2 rounded-full border border-[#34d399]/25 bg-[#10b981]/[0.07] px-3 py-1.5 font-mono text-[11px] text-[#6ee7b7]">
              <span className="ax-anim-live size-1.5 rounded-full bg-[#34d399]" aria-hidden="true" />
              Sub-second finality on 6 of 8 networks
            </p>
          </div>

          <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-2">
            {chains.map((chain) => (
              <li
                key={chain.id}
                className="ax-panel ax-panel-hover flex items-center gap-3 rounded-xl p-3.5"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-white/[0.04] ring-1 ring-white/[0.06]">
                  <ChainMark id={chain.id} color={chain.accent} />
                </span>
                <span className="min-w-0">
                  <span className="flex items-center gap-1.5">
                    <span className="truncate text-sm font-medium text-white">{chain.name}</span>
                    <span className="rounded border border-white/10 px-1 py-px font-mono text-[9px] leading-relaxed text-[#8b93a7]">
                      {chain.tier}
                    </span>
                  </span>
                  <span className="mt-0.5 block font-mono text-[10px] text-[#6ee7b7]">
                    {chain.finality} finality
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

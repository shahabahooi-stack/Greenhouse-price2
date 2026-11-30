import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { SectionHeading } from "./primitives";
import { TokenPair } from "./icons";
import { pools } from "./data";

/** Top five pools. The table scrolls horizontally on narrow phones. */
export function Pools() {
  const [notice, setNotice] = useState("");

  return (
    <section
      id="liquidity"
      aria-labelledby="pools-title"
      className="scroll-mt-24 py-16 sm:py-20"
    >
      <div className="mx-auto max-w-6xl px-4">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <SectionHeading
            id="pools-title"
            eyebrow="Yield farming"
            title="Pools earning right now"
            description="Top five pools by liquidity. APY blends trading fees with AETH reward emissions and refreshes every 30 seconds."
          />
          <a
            href="#farms"
            className="inline-flex items-center gap-2 rounded-full border border-white/10 px-4 py-2 text-xs font-medium text-[#d5daea] transition-colors hover:border-[#a78bfa]/50 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a78bfa]"
          >
            View all pools
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </a>
        </div>

        <div id="farms" className="ax-panel mt-8 scroll-mt-24 overflow-hidden rounded-2xl">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[34rem] border-collapse text-left">
              <caption className="sr-only">
                Top liquidity pools with total liquidity, 24 hour volume and annual percentage yield
              </caption>
              <thead>
                <tr className="border-b border-white/[0.07] text-[10px] uppercase tracking-[0.12em] text-[#8b93a7] sm:text-[11px]">
                  <th scope="col" className="px-4 py-3.5 font-medium sm:px-5">
                    Pool
                  </th>
                  <th scope="col" className="px-4 py-3.5 text-right font-medium">
                    Liquidity
                  </th>
                  <th scope="col" className="hidden px-4 py-3.5 text-right font-medium sm:table-cell">
                    24h Volume
                  </th>
                  <th scope="col" className="px-4 py-3.5 text-right font-medium">
                    APY
                  </th>
                  <th scope="col" className="px-4 py-3.5 text-right font-medium sm:px-5">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {pools.map((pool) => (
                  <tr
                    key={pool.pair.join("-")}
                    className="border-b border-white/[0.05] transition-colors last:border-0 hover:bg-white/[0.025]"
                  >
                    <th scope="row" className="px-4 py-4 text-left font-normal sm:px-5">
                      <div className="flex items-center gap-3">
                        <TokenPair pair={pool.pair} />
                        <div className="min-w-0">
                          <p className="whitespace-nowrap text-sm font-semibold text-white">
                            {pool.pair[0]} / {pool.pair[1]}
                          </p>
                          <p className="whitespace-nowrap font-mono text-[10px] text-[#8b93a7]">
                            {pool.pool}
                          </p>
                        </div>
                      </div>
                    </th>
                    <td className="whitespace-nowrap px-4 py-4 text-right font-mono text-xs text-[#e7eaf3] sm:text-sm">
                      {pool.liquidity}
                    </td>
                    <td className="hidden whitespace-nowrap px-4 py-4 text-right font-mono text-sm text-[#b9c1d4] sm:table-cell">
                      {pool.volume24h}
                    </td>
                    <td className="px-4 py-4 text-right">
                      <span className="inline-flex items-center gap-1 rounded-full border border-[#10b981]/25 bg-[#10b981]/10 px-2 py-1 font-mono text-[11px] leading-none text-[#6ee7b7]">
                        {pool.apy.toFixed(1)}%
                        <span className="text-[9px] uppercase tracking-wide text-[#34d399]/80">
                          APY
                        </span>
                      </span>
                      <span className="mt-1 block font-mono text-[10px] text-[#7d8698]">
                        +{pool.reward}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-right sm:px-5">
                      <button
                        type="button"
                        onClick={() =>
                          setNotice(
                            `Connect a wallet to add liquidity to ${pool.pair[0]}/${pool.pair[1]}.`,
                          )
                        }
                        className="rounded-lg border border-white/10 px-2.5 py-1.5 text-[11px] font-medium text-[#d5daea] transition-colors hover:border-[#34d399]/50 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#34d399]"
                      >
                        Deposit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <p aria-live="polite" className="mt-3 min-h-[1.25rem] text-xs text-[#8b93a7]">
          {notice}
        </p>
        <p className="mt-1 text-[11px] leading-relaxed text-[#7d8698]">
          APY is variable and not guaranteed. Liquidity positions can suffer impermanent loss.
        </p>
      </div>
    </section>
  );
}

import { useState } from "react";
import { SectionHeading } from "./primitives";
import { proposals } from "./data";

/** Active DAO proposals with for/against ratio bars. */
export function Governance({ wallet }: { wallet: string | null }) {
  const [notice, setNotice] = useState("");

  return (
    <section
      id="governance"
      aria-labelledby="governance-title"
      className="scroll-mt-24 border-t border-white/[0.06] py-16 sm:py-20"
    >
      <div className="mx-auto max-w-6xl px-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <SectionHeading
            id="governance-title"
            eyebrow="Community governance"
            title="The protocol is steered by its users"
            description="AETH holders propose, debate and vote on fees, deployments and treasury spend. Every vote is verifiable on-chain."
          />
          <p className="font-mono text-[11px] text-[#8b93a7]">
            <span className="text-[#34d399]">●</span> 3 proposals open · 4.2M AETH voting
          </p>
        </div>

        <ul className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {proposals.map((proposal) => (
            <li
              key={proposal.id}
              className="ax-panel ax-panel-hover flex flex-col rounded-2xl p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] text-[#a78bfa]">{proposal.id}</span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#34d399]/25 bg-[#10b981]/10 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-[#6ee7b7]">
                  <span className="size-1 rounded-full bg-[#34d399]" aria-hidden="true" />
                  {proposal.status}
                </span>
              </div>

              <h3 className="mt-3 text-base font-semibold leading-snug text-white">
                {proposal.title}
              </h3>
              <p className="mt-2 flex-1 text-[13px] leading-relaxed text-[#a3acc2]">
                {proposal.summary}
              </p>

              <div className="mt-4">
                <div className="flex items-center justify-between text-[11px] font-medium">
                  <span className="text-[#6ee7b7]">For {proposal.forPct}%</span>
                  <span className="text-[#fca5a5]">Against {proposal.againstPct}%</span>
                </div>
                <div
                  role="img"
                  aria-label={`${proposal.forPct} percent for, ${proposal.againstPct} percent against`}
                  className="mt-1.5 flex h-1.5 overflow-hidden rounded-full bg-white/[0.07]"
                >
                  <span
                    className="h-full rounded-full bg-gradient-to-r from-[#10b981] to-[#34d399]"
                    style={{ width: `${proposal.forPct}%` }}
                  />
                  <span
                    className="h-full rounded-full bg-gradient-to-r from-[#e11d48]/70 to-[#fb7185]/70"
                    style={{ width: `${proposal.againstPct}%` }}
                  />
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between gap-3 border-t border-white/[0.06] pt-3">
                <div className="min-w-0 font-mono text-[10px] leading-relaxed text-[#7d8698]">
                  <p>{proposal.turnout}</p>
                  <p>
                    {proposal.quorum} · {proposal.ends}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setNotice(
                      wallet
                        ? `Preview only — ${proposal.id} would open in your wallet for signing.`
                        : "Connect a wallet to vote on proposals.",
                    )
                  }
                  className="shrink-0 rounded-lg border border-white/10 px-3 py-1.5 text-[11px] font-medium text-[#d5daea] transition-colors hover:border-[#a78bfa]/50 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a78bfa]"
                >
                  Vote
                </button>
              </div>
            </li>
          ))}
        </ul>

        <p aria-live="polite" className="mt-3 min-h-[1.25rem] text-xs text-[#8b93a7]">
          {notice}
        </p>
      </div>
    </section>
  );
}

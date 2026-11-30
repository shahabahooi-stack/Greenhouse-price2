import { Check, ExternalLink } from "lucide-react";
import { Panel, SectionHeading } from "./primitives";
import { audits } from "./data";

/** Audit reports plus the open-source contract entry point. */
export function Security() {
  return (
    <section
      id="security"
      aria-labelledby="security-title"
      className="scroll-mt-24 border-t border-white/[0.06] py-16 sm:py-20"
    >
      <div className="mx-auto max-w-6xl px-4">
        <SectionHeading
          id="security-title"
          eyebrow="Security & audit proofs"
          title="Reviewed by firms that break things for a living"
          description="Three independent reviews, a live bug bounty and contracts anyone can read. Security work is continuous, not a one-off badge."
          align="center"
        />

        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {audits.map((audit) => (
            <Panel key={audit.firm} as="article" hover className="flex flex-col p-6">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span
                    aria-hidden="true"
                    className="grid size-11 shrink-0 place-items-center rounded-xl border border-[#a78bfa]/25 bg-[#8b5cf6]/10 text-sm font-bold text-[#ddd6fe]"
                  >
                    {audit.mark}
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-white">{audit.firm}</p>
                    <p className="text-[11px] text-[#8b93a7]">{audit.scoreLabel}</p>
                  </div>
                </div>
                <span className="shrink-0 rounded-md border border-[#10b981]/25 bg-[#10b981]/10 px-2 py-0.5 font-mono text-xs text-[#6ee7b7]">
                  {audit.score}
                </span>
              </div>

              <p className="mt-4 flex-1 text-sm leading-relaxed text-[#a3acc2]">{audit.summary}</p>

              <ul className="mt-4 space-y-1.5 border-t border-white/[0.06] pt-4">
                {audit.checks.map((check) => (
                  <li key={check} className="flex items-start gap-2 text-[11px] text-[#8b93a7]">
                    <Check className="mt-0.5 size-3.5 shrink-0 text-[#34d399]" aria-hidden="true" />
                    {check}
                  </li>
                ))}
              </ul>
            </Panel>
          ))}
        </div>

        <Panel className="mt-4 flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span
              aria-hidden="true"
              className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-lg border border-[#34d399]/25 bg-[#10b981]/10 font-mono text-[11px] text-[#6ee7b7]"
            >
              MIT
            </span>
            <div>
              <p className="text-sm font-semibold text-white">100% open-source smart contracts</p>
              <p className="mt-1 max-w-xl text-xs leading-relaxed text-[#8b93a7]">
                Every router, vault and governance module is published and verified on-chain. A $2M
                bug bounty covers the router, relayer and upgrade timelock.
              </p>
            </div>
          </div>
          <a
            href="https://github.com/aetherswap/contracts"
            target="_blank"
            rel="noopener noreferrer"
            className="ax-gradient-border shrink-0 self-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a78bfa] focus-visible:ring-offset-2 focus-visible:ring-offset-[#080a14] sm:self-auto"
          >
            <span className="ax-gradient-border-inner">
              Read the contracts
              <ExternalLink className="size-3.5" aria-hidden="true" />
            </span>
          </a>
        </Panel>
      </div>
    </section>
  );
}

import { Lock, ShieldCheck, Zap } from "lucide-react";
import { SwapCard } from "./SwapCard";
import type { Network } from "./data";

export function Hero({ network }: { network: Network }) {
  return (
    <section
      aria-labelledby="hero-title"
      className="relative isolate overflow-hidden pb-14 pt-12 sm:pb-20 sm:pt-16"
    >
      {/* Decorative background: CSS grid + blurred orbs, no image payload. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="ax-grid ax-anim-drift absolute inset-0 opacity-70" />
        <div className="ax-orb ax-orb-violet ax-anim-float absolute -top-40 left-1/2 size-[34rem] -translate-x-1/2" />
        <div className="ax-orb ax-orb-emerald ax-anim-float-slow absolute -right-32 top-52 size-[22rem]" />
        <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-b from-transparent to-[#080a14]" />
      </div>

      <div className="mx-auto max-w-6xl px-4">
        <div className="mx-auto max-w-3xl text-center">
          <p className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs text-[#c3c9da]">
            <span className="ax-anim-live size-1.5 rounded-full bg-[#34d399]" aria-hidden="true" />
            Live on 14 networks · $4.2B+ liquidity
          </p>

          <h1
            id="hero-title"
            className="mx-auto mt-6 max-w-3xl text-balance text-4xl font-semibold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-[3.5rem]"
          >
            Swap tokens at lightning speed with{" "}
            <span className="bg-gradient-to-r from-[#a78bfa] via-[#c4b5fd] to-[#34d399] bg-clip-text text-transparent">
              zero slippage
            </span>
          </h1>

          <p className="mx-auto mt-5 max-w-2xl text-pretty text-base leading-relaxed text-[#a3acc2] sm:text-lg">
            AetherSwap aggregates deep liquidity from 14 networks and 60+ venues, then routes every
            trade through the cheapest path — so you keep more of what you swap.
          </p>
        </div>

        {/* Featured swap card */}
        <SwapCard network={network} />

        <ul className="mx-auto mt-8 flex max-w-2xl flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[11px] text-[#8b93a7] sm:text-xs">
          <li className="flex items-center gap-2">
            <ShieldCheck className="size-4 text-[#6ee7b7]" aria-hidden="true" />
            Audited by CertiK, OpenZeppelin &amp; Halborn
          </li>
          <li className="flex items-center gap-2">
            <Lock className="size-4 text-[#a78bfa]" aria-hidden="true" />
            Non-custodial — keys stay in your wallet
          </li>
          <li className="flex items-center gap-2">
            <Zap className="size-4 text-[#6ee7b7]" aria-hidden="true" />
            0.4s median settlement
          </li>
        </ul>
      </div>
    </section>
  );
}

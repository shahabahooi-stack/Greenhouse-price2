import { PrismLogo, SocialIcon } from "./icons";
import { footerGroups, socialLinks } from "./data";

const legalLinks = [
  { label: "Smart contract docs", href: "https://github.com/aetherswap/contracts" },
  { label: "Audit reports", href: "#security" },
  { label: "Terms", href: "#security" },
  { label: "Privacy", href: "#security" },
] as const;

export function Footer() {
  return (
    <footer className="border-t border-white/[0.07] bg-[#060810]/90">
      <div className="mx-auto max-w-6xl px-4 py-14">
        <div className="grid gap-10 lg:grid-cols-[1.5fr_repeat(4,minmax(0,1fr))]">
          <div className="max-w-sm">
            <a
              href="#top"
              className="inline-flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a78bfa]"
            >
              <PrismLogo className="size-8" />
              <span className="text-base font-semibold tracking-tight text-white">
                Aether<span className="text-[#a78bfa]">Swap</span>
              </span>
            </a>
            <p className="mt-3 text-[13px] leading-relaxed text-[#8b93a7]">
              A non-custodial liquidity aggregator for 14 networks. Built by a small team of protocol
              engineers and reviewed by independent auditors.
            </p>
            <ul className="mt-5 flex items-center gap-2">
              {socialLinks.map((social) => (
                <li key={social.label}>
                  <a
                    href={social.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={social.label}
                    className="grid size-9 place-items-center rounded-lg border border-white/10 text-[#a3acc2] transition-colors hover:border-[#a78bfa]/40 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a78bfa]"
                  >
                    <SocialIcon name={social.icon} />
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {footerGroups.map((group) => (
            <nav key={group.title} aria-label={group.title}>
              <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white">
                {group.title}
              </h2>
              <ul className="mt-3 space-y-2">
                {group.links.map((link) => (
                  <li key={link.label}>
                    <a
                      href={link.href}
                      className="text-[13px] text-[#8b93a7] transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a78bfa]"
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        {/* Risk disclaimer */}
        <div className="mt-12 rounded-xl border border-[#fbbf24]/15 bg-[#fbbf24]/[0.04] p-4">
          <p className="text-[11px] leading-relaxed text-[#b9c1d4]">
            <strong className="font-semibold text-[#fcd34d]">Risk disclaimer.</strong> Cryptographic
            assets are volatile and you can lose the full value of your position. Smart contracts may
            contain undiscovered bugs, liquidity may be insufficient at execution, and APY figures are
            variable estimates rather than promises. Nothing on this page is investment advice. Use
            only funds you can afford to lose, and review the contract documentation before trading.
          </p>
        </div>

        <div className="mt-6 flex flex-col gap-3 border-t border-white/[0.07] pt-6 text-[11px] text-[#8b93a7] sm:flex-row sm:items-center sm:justify-between">
          <p>© 2026 AetherSwap Labs. Interface source available under MIT.</p>
          <ul className="flex flex-wrap gap-x-4 gap-y-2">
            {legalLinks.map((link) => (
              <li key={link.label}>
                <a
                  href={link.href}
                  className="transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a78bfa]"
                >
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </footer>
  );
}

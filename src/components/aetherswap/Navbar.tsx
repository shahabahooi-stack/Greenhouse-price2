import { useState } from "react";
import { ChevronDown, Menu, Wallet, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { PrismLogo } from "./icons";
import { shortenAddress } from "./format";
import { NETWORK_ORDER, networks, type NetworkId } from "./data";

/** Inline nav anchors that map to real section ids on the page. */
const navLinks = [
  { label: "Swap", href: "#swap" },
  { label: "Liquidity", href: "#liquidity" },
  { label: "Farms", href: "#farms" },
  { label: "Analytics", href: "#analytics" },
  { label: "Governance", href: "#governance" },
] as const;

const networkDots: Record<NetworkId, string> = {
  ethereum: "bg-[#a78bfa]",
  arbitrum: "bg-[#60a5fa]",
  base: "bg-[#34d399]",
};

/** Wallet providers are listed for the demo modal; nothing is injected. */
const walletProviders = [
  { name: "MetaMask", note: "Browser extension", mark: "M", tint: "bg-[#f6851b]/15 text-[#f8a45c]" },
  { name: "Coinbase Wallet", note: "Mobile or extension", mark: "C", tint: "bg-[#0052ff]/20 text-[#6f9dff]" },
  { name: "WalletConnect", note: "Scan with any wallet", mark: "W", tint: "bg-[#3b99fc]/20 text-[#7cc0ff]" },
] as const;

type NavbarProps = {
  network: NetworkId;
  onNetworkChange: (id: NetworkId) => void;
  /** Connected (sample) address, or null when disconnected. */
  wallet: string | null;
  onConnect: () => void;
  onDisconnect: () => void;
};

export function Navbar({ network, onNetworkChange, wallet, onConnect, onDisconnect }: NavbarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const activeNetwork = networks[network];

  const connect = () => {
    onConnect();
    setPickerOpen(false);
    setMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-50 border-b border-white/[0.06] bg-[#080a14]/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 sm:h-[72px] sm:gap-5">
        {/* Brand */}
        <a
          href="#top"
          className="flex shrink-0 items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a78bfa] focus-visible:ring-offset-2 focus-visible:ring-offset-[#080a14]"
        >
          <PrismLogo className="size-8 drop-shadow-[0_0_14px_rgba(139,92,246,0.55)] sm:size-9" />
          <span className="text-[17px] font-semibold tracking-tight text-white">
            Aether<span className="text-[#a78bfa]">Swap</span>
          </span>
          <span className="hidden rounded border border-white/10 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.16em] text-[#a3acc2] md:inline">
            DEX
          </span>
        </a>

        {/* Desktop navigation */}
        <nav aria-label="Primary" className="hidden lg:block">
          <ul className="flex items-center gap-0.5">
            {navLinks.map((link) => (
              <li key={link.href}>
                <a
                  href={link.href}
                  className="rounded-full px-3 py-2 text-sm text-[#b9c1d4] transition-colors hover:bg-white/[0.06] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a78bfa]"
                >
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="ml-auto flex items-center gap-2">
          {/* Network selector — a styled native select keeps keyboard support. */}
          <div className="relative hidden items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs font-medium text-[#d5daea] transition-colors hover:border-white/20 focus-within:ring-2 focus-within:ring-[#a78bfa] sm:flex">
            <span className={cn("size-1.5 rounded-full", networkDots[network])} aria-hidden="true" />
            <span>{activeNetwork.name}</span>
            <span className="hidden font-mono text-[10px] text-[#8b93a7] xl:inline">
              {activeNetwork.finality}
            </span>
            <ChevronDown className="size-3.5 text-[#8b93a7]" aria-hidden="true" />
            <select
              aria-label="Select network"
              value={network}
              onChange={(event) => onNetworkChange(event.target.value as NetworkId)}
              className="ax-select absolute inset-0 size-full opacity-0"
            >
              {NETWORK_ORDER.map((id) => (
                <option key={id} value={id}>
                  {networks[id].name}
                </option>
              ))}
            </select>
          </div>

          {/* Wallet state */}
          {wallet ? (
            <button
              type="button"
              onClick={onDisconnect}
              aria-label={`Wallet ${wallet} connected. Disconnect.`}
              title="Disconnect wallet"
              className="inline-flex items-center gap-2 rounded-full border border-[#10b981]/30 bg-[#10b981]/10 px-3 py-1.5 font-mono text-xs text-[#6ee7b7] transition-colors hover:border-[#10b981]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#34d399]"
            >
              <span className="size-1.5 rounded-full bg-[#34d399]" aria-hidden="true" />
              {shortenAddress(wallet)}
            </button>
          ) : (
            <div
              className="relative"
              onKeyDown={(event) => {
                if (event.key === "Escape") setPickerOpen(false);
              }}
            >
              <button
                type="button"
                onClick={() => setPickerOpen((open) => !open)}
                aria-expanded={pickerOpen}
                aria-haspopup="dialog"
                className="ax-gradient-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a78bfa] focus-visible:ring-offset-2 focus-visible:ring-offset-[#080a14]"
              >
                <span className="ax-gradient-border-inner">
                  <Wallet className="size-4" aria-hidden="true" />
                  <span className="hidden sm:inline">Connect Wallet</span>
                  <span className="sm:hidden">Connect</span>
                </span>
              </button>

              {pickerOpen ? (
                <>
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-hidden="true"
                    onClick={() => setPickerOpen(false)}
                    className="fixed inset-0 z-40 cursor-default"
                  />
                  <div
                    role="dialog"
                    aria-label="Connect a wallet"
                    className="absolute right-0 top-[calc(100%+10px)] z-50 w-[19rem] rounded-2xl border border-white/10 bg-[#0b0e1a] p-2.5 shadow-[0_0_45px_rgba(139,92,246,0.28)]"
                  >
                    <p className="px-2 pb-2 pt-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8b93a7]">
                      Connect a wallet
                    </p>
                    <ul className="space-y-0.5">
                      {walletProviders.map((provider) => (
                        <li key={provider.name}>
                          <button
                            type="button"
                            onClick={connect}
                            className="flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left transition-colors hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a78bfa]"
                          >
                            <span
                              aria-hidden="true"
                              className={cn(
                                "grid size-8 shrink-0 place-items-center rounded-lg text-xs font-bold",
                                provider.tint,
                              )}
                            >
                              {provider.mark}
                            </span>
                            <span className="min-w-0">
                              <span className="block text-sm font-medium text-white">
                                {provider.name}
                              </span>
                              <span className="block truncate text-[11px] text-[#8b93a7]">
                                {provider.note}
                              </span>
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                    <p className="mt-2 border-t border-white/[0.06] px-2 pt-2 text-[11px] leading-relaxed text-[#8b93a7]">
                      Preview build — wallet providers are not installed, so no signature is requested.
                    </p>
                  </div>
                </>
              ) : null}
            </div>
          )}

          {/* Mobile menu toggle */}
          <button
            type="button"
            onClick={() => setMenuOpen((open) => !open)}
            aria-expanded={menuOpen}
            aria-controls="ax-mobile-nav"
            aria-label={menuOpen ? "Close navigation" : "Open navigation"}
            className="grid size-9 place-items-center rounded-lg border border-white/10 text-[#c3c9da] transition-colors hover:border-white/25 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a78bfa] lg:hidden"
          >
            {menuOpen ? <X className="size-4" aria-hidden="true" /> : <Menu className="size-4" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {/* Mobile panel */}
      {menuOpen ? (
        <div id="ax-mobile-nav" className="border-t border-white/[0.06] px-4 pb-5 pt-3 lg:hidden">
          <nav aria-label="Mobile">
            <ul className="grid gap-1">
              {navLinks.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    onClick={() => setMenuOpen(false)}
                    className="block rounded-lg px-3 py-2.5 text-sm text-[#c3c9da] transition-colors hover:bg-white/[0.06] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a78bfa]"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <p className="mb-2 mt-4 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8b93a7]">
            Network
          </p>
          <div className="flex gap-2 sm:hidden">
            {NETWORK_ORDER.map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => onNetworkChange(id)}
                aria-pressed={network === id}
                className={cn(
                  "flex-1 rounded-lg border px-2 py-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a78bfa]",
                  network === id
                    ? "border-[#a78bfa]/60 bg-[#8b5cf6]/15 text-[#ddd6fe]"
                    : "border-white/10 text-[#a3acc2] hover:border-white/25",
                )}
              >
                {networks[id].name}
              </button>
            ))}
          </div>
          <p className="mt-3 font-mono text-[11px] text-[#8b93a7] sm:hidden">
            {networks[network].finality} · gas ≈ ${networks[network].gasUsd.toFixed(2)}
          </p>
        </div>
      ) : null}
    </header>
  );
}

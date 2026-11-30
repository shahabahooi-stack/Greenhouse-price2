import { useState } from "react";
import { ArrowRight, ArrowUpDown, ChevronDown, Settings2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { TokenIcon } from "./icons";
import { formatAmount, formatUsd } from "./format";
import { TOKEN_ORDER, tokens, type Network, type TokenSymbol } from "./data";

/** Protocol fee kept for the quote math (0.05%). */
const FEE_RATE = 0.0005;
const SLIPPAGE_OPTIONS = [0.1, 0.5, 1.0] as const;

/** Accept digits and one decimal point without clamping intermediate typing. */
function sanitizeAmount(input: string): string {
  const cleaned = input.replace(/[^0-9.]/g, "").slice(0, 14);
  const [whole = "", ...rest] = cleaned.split(".");
  const decimals = rest.join("").slice(0, 6);
  return rest.length > 0 ? `${whole}.${decimals}` : whole;
}

/** Native select under a styled pill: keyboard support without a custom listbox. */
function TokenPicker({
  value,
  onChange,
  label,
}: {
  value: TokenSymbol;
  onChange: (symbol: TokenSymbol) => void;
  label: string;
}) {
  return (
    <div className="relative flex shrink-0 items-center gap-2 rounded-full border border-white/10 bg-white/[0.05] py-1.5 pl-1.5 pr-2.5 transition-colors hover:border-[#a78bfa]/40 focus-within:border-[#a78bfa]/60 focus-within:ring-2 focus-within:ring-[#a78bfa]/40">
      <TokenIcon symbol={value} />
      <span className="text-sm font-semibold text-white">{value}</span>
      <ChevronDown className="size-4 text-[#8b93a7]" aria-hidden="true" />
      <select
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value as TokenSymbol)}
        className="ax-select absolute inset-0 size-full opacity-0"
      >
        {TOKEN_ORDER.map((symbol) => (
          <option key={symbol} value={symbol}>
            {symbol} — {tokens[symbol].name}
          </option>
        ))}
      </select>
    </div>
  );
}

export function SwapCard({ network }: { network: Network }) {
  const [from, setFrom] = useState<TokenSymbol>("ETH");
  const [to, setTo] = useState<TokenSymbol>("USDC");
  const [rawAmount, setRawAmount] = useState("1.00");
  const [slippage, setSlippage] = useState(0.5);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [status, setStatus] = useState("");

  const fromToken = tokens[from];
  const toToken = tokens[to];
  const parsed = Number.parseFloat(rawAmount);
  const amount = Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  const rate = fromToken.priceUsd / toToken.priceUsd;
  const received = amount * rate * (1 - FEE_RATE);
  const minReceived = received * (1 - slippage / 100);

  const pick = (side: "from" | "to", symbol: TokenSymbol) => {
    // Selecting the same asset on both sides flips the opposite side instead.
    if (side === "from") {
      setFrom(symbol);
      if (symbol === to) setTo(from);
    } else {
      setTo(symbol);
      if (symbol === from) setFrom(to);
    }
    setStatus("");
  };

  const flip = () => {
    setFrom(to);
    setTo(from);
    setStatus("");
  };

  const handleSwap = () => {
    if (amount <= 0) {
      setStatus("Enter an amount to see an aggregated route.");
      return;
    }
    setStatus(
      `Route ready on ${network.name}: ${formatAmount(amount)} ${from} → ${formatAmount(received)} ${to}. Preview only — nothing is broadcast.`,
    );
  };

  return (
    <div id="swap" className="relative mx-auto mt-10 w-full max-w-[540px] scroll-mt-28">
      <div
        aria-hidden="true"
        className="absolute -inset-x-8 -top-10 bottom-0 -z-10 rounded-[40px] bg-[radial-gradient(ellipse_at_50%_0%,rgba(139,92,246,0.3),transparent_68%)] blur-2xl"
      />

      <div className="ax-panel ax-hairline rounded-[26px] p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-[#e7eaf3]">Swap</h2>
          <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#8b93a7]">
            <span className="ax-anim-live size-1.5 rounded-full bg-[#34d399]" aria-hidden="true" />
            Best route
          </span>
        </div>

        {/* You Pay */}
        <div className="ax-inset rounded-2xl p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium uppercase tracking-[0.14em] text-[#8b93a7]">
              You Pay
            </span>
            <span className="flex items-center gap-2 font-mono text-[11px] text-[#8b93a7]">
              Balance {formatAmount(fromToken.balance)}
              <button
                type="button"
                onClick={() => setRawAmount(String(fromToken.balance))}
                className="rounded bg-white/[0.07] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#a78bfa] transition-colors hover:bg-white/[0.12] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a78bfa]"
              >
                Max
              </button>
            </span>
          </div>
          <div className="mt-1.5 flex items-center gap-3">
            <input
              value={rawAmount}
              onChange={(event) => {
                setRawAmount(sanitizeAmount(event.target.value));
                setStatus("");
              }}
              inputMode="decimal"
              autoComplete="off"
              aria-label={`Amount of ${fromToken.name} to pay`}
              placeholder="0.00"
              className="min-w-0 flex-1 rounded-md bg-transparent font-mono text-2xl font-medium text-white outline-none placeholder:text-[#4b5468] focus-visible:ring-2 focus-visible:ring-[#a78bfa]/50 sm:text-3xl"
            />
            <TokenPicker value={from} onChange={(symbol) => pick("from", symbol)} label="Pay with" />
          </div>
          <p className="mt-1.5 font-mono text-[11px] text-[#8b93a7]">
            ≈ {formatUsd(amount * fromToken.priceUsd)}
          </p>
        </div>

        {/* Direction switch */}
        <div className="relative flex justify-center py-1.5">
          <div
            aria-hidden="true"
            className="absolute inset-x-4 top-1/2 h-px bg-gradient-to-r from-transparent via-white/10 to-transparent"
          />
          <button
            type="button"
            onClick={flip}
            aria-label={`Swap direction: pay ${from} and receive ${to}`}
            className="group relative grid size-11 place-items-center rounded-full border border-[#a78bfa]/30 bg-[#0d1020] text-[#ddd6fe] transition-colors hover:border-[#34d399]/60 hover:text-[#6ee7b7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#34d399] focus-visible:ring-offset-2 focus-visible:ring-offset-[#080a14]"
          >
            <span className="ax-anim-pulse absolute inset-0 rounded-full border border-[#a78bfa]/40" aria-hidden="true" />
            <ArrowUpDown className="size-4 transition-transform duration-500 group-hover:rotate-180 motion-reduce:transition-none motion-reduce:group-hover:rotate-0" aria-hidden="true" />
          </button>
        </div>

        {/* You Receive */}
        <div className="ax-inset rounded-2xl p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium uppercase tracking-[0.14em] text-[#8b93a7]">
              You Receive
            </span>
            <span className="font-mono text-[11px] text-[#8b93a7]">
              Balance {formatAmount(toToken.balance)}
            </span>
          </div>
          <div className="mt-1.5 flex items-center gap-3">
            <output
              aria-live="polite"
              aria-label={`Amount of ${toToken.name} received`}
              className="min-w-0 flex-1 truncate font-mono text-2xl font-medium text-[#f1f3fb] sm:text-3xl"
            >
              {received > 0 ? formatAmount(received) : "0.00"}
            </output>
            <TokenPicker value={to} onChange={(symbol) => pick("to", symbol)} label="Receive in" />
          </div>
          <p className="mt-1.5 font-mono text-[11px] text-[#8b93a7]">
            ≈ {formatUsd(received * toToken.priceUsd)}
          </p>
        </div>

        {/* Route details */}
        <div className="mt-3 flex items-end justify-between gap-3">
          <div className="space-y-1 text-[11px] leading-relaxed text-[#8b93a7]">
            <p className="font-mono text-[#c3c9da]">
              1 {from} = {formatAmount(rate)} {to}
            </p>
            <p>
              Gas ≈ <span className="font-mono text-[#c3c9da]">{formatUsd(network.gasUsd)}</span> · Min
              received <span className="font-mono text-[#c3c9da]">{formatAmount(minReceived)} {to}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSettingsOpen((open) => !open)}
            aria-expanded={settingsOpen}
            aria-controls="ax-slippage"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/10 px-2.5 py-1.5 font-mono text-[11px] text-[#c3c9da] transition-colors hover:border-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a78bfa]"
          >
            <Settings2 className="size-3.5" aria-hidden="true" />
            {slippage.toFixed(1)}%
          </button>
        </div>

        {settingsOpen ? (
          <div
            id="ax-slippage"
            role="group"
            aria-label="Slippage tolerance"
            className="mt-3 rounded-xl border border-white/[0.08] bg-[#0b0e1a] p-3"
          >
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8b93a7]">
              Slippage tolerance
            </p>
            <div className="flex gap-2">
              {SLIPPAGE_OPTIONS.map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => setSlippage(option)}
                  aria-pressed={slippage === option}
                  className={cn(
                    "flex-1 rounded-lg border px-2 py-1.5 font-mono text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a78bfa]",
                    slippage === option
                      ? "border-[#a78bfa]/60 bg-[#8b5cf6]/15 text-[#ddd6fe]"
                      : "border-white/10 text-[#a3acc2] hover:border-white/25",
                  )}
                >
                  {option.toFixed(1)}%
                </button>
              ))}
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-[#7d8698]">
              Tighter tolerance limits price movement but can revert on volatile pairs.
            </p>
          </div>
        ) : null}

        <button
          type="button"
          onClick={handleSwap}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#8b5cf6] via-[#7c3aed] to-[#10b981] px-5 py-4 text-sm font-semibold text-white shadow-[0_12px_40px_-14px_rgba(139,92,246,0.9)] transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#a78bfa] focus-visible:ring-offset-2 focus-visible:ring-offset-[#080a14]"
        >
          Swap Now
          <ArrowRight className="size-4" aria-hidden="true" />
        </button>

        <p aria-live="polite" className="mt-2 min-h-[2.5rem] text-center text-[11px] leading-relaxed text-[#8b93a7]">
          {status}
        </p>

        <p className="border-t border-white/[0.06] pt-3 text-center font-mono text-[10px] uppercase tracking-[0.12em] text-[#6f788c]">
          0.05% protocol fee · Non-custodial · No sign-up
        </p>
      </div>
    </div>
  );
}

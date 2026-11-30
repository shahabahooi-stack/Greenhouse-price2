import { useId } from "react";
import { cn } from "@/lib/utils";
import { tokens, type ChainId, type TokenSymbol } from "./data";

/** Glowing prism logomark. Gradient ids stay unique per instance. */
export function PrismLogo({ className }: { className?: string }) {
  const id = useId();
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 32 32"
      className={cn("size-9", className)}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id={`${id}-face`} x1="4" y1="2" x2="28" y2="30" gradientUnits="userSpaceOnUse">
          <stop stopColor="#a78bfa" />
          <stop offset="0.55" stopColor="#8b5cf6" />
          <stop offset="1" stopColor="#10b981" />
        </linearGradient>
        <linearGradient id={`${id}-edge`} x1="16" y1="28" x2="16" y2="2" gradientUnits="userSpaceOnUse">
          <stop stopColor="#10b981" stopOpacity="0.2" />
          <stop offset="1" stopColor="#c4b5fd" />
        </linearGradient>
      </defs>
      <path d="M16 3.4 28.2 25H3.8L16 3.4Z" fill={`url(#${id}-face)`} fillOpacity="0.22" />
      <path d="M16 3.4 28.2 25H16V3.4Z" fill={`url(#${id}-face)`} fillOpacity="0.85" />
      <path d="M16 3.4 3.8 25H16V3.4Z" fill={`url(#${id}-face)`} fillOpacity="0.45" />
      <path d="M16 3.4 28.2 25H16V3.4Z" stroke={`url(#${id}-edge)`} strokeWidth="1.1" strokeLinejoin="round" />
      <path d="M16 3.4 3.8 25H16V3.4Z" stroke={`url(#${id}-edge)`} strokeWidth="1.1" strokeLinejoin="round" />
      <circle cx="16" cy="15.6" r="1.7" fill="#e9fffa" />
    </svg>
  );
}

/** Token chip drawn with CSS gradients — no image requests. */
export function TokenIcon({
  symbol,
  size = "md",
}: {
  symbol: TokenSymbol;
  size?: "sm" | "md" | "lg";
}) {
  const token = tokens[symbol];
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-grid shrink-0 place-items-center rounded-full bg-gradient-to-br font-semibold leading-none text-white ring-1 ring-white/15",
        token.tint,
        size === "sm" && "size-6 text-[11px]",
        size === "md" && "size-8 text-sm",
        size === "lg" && "size-10 text-base",
      )}
    >
      {token.glyph}
    </span>
  );
}

/** Two overlapping token chips for the pool table. */
export function TokenPair({ pair }: { pair: readonly [TokenSymbol, TokenSymbol] }) {
  return (
    <span className="flex items-center" aria-hidden="true">
      <TokenIcon symbol={pair[0]} />
      <span className="-ml-2 ring-2 ring-[#0a0d19]">
        <TokenIcon symbol={pair[1]} />
      </span>
    </span>
  );
}

/** Minimal geometric chain marks. They are decorative, so no alt text needed. */
export function ChainMark({ id, color }: { id: ChainId; color: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="size-6"
      fill={color}
      xmlns="http://www.w3.org/2000/svg"
    >
      {id === "ethereum" && (
        <>
          <path d="M12 2 6.2 12.1 12 15.6l5.8-3.5L12 2Z" />
          <path d="M6.2 13.6 12 22l5.8-8.4L12 17.1l-5.8-3.5Z" opacity="0.55" />
        </>
      )}
      {id === "arbitrum" && (
        <>
          <path d="M12 2.6 21 20.4H3L12 2.6Z" opacity="0.9" />
          <path d="M12 9.4 16.1 18H7.9L12 9.4Z" opacity="0.35" />
        </>
      )}
      {id === "base" && (
        <>
          <circle cx="12" cy="12" r="9" opacity="0.28" />
          <path d="M12 3a9 9 0 0 1 0 18V3Z" />
        </>
      )}
      {id === "optimism" && (
        <>
          <circle cx="8.6" cy="12" r="4.2" opacity="0.9" />
          <circle cx="15.6" cy="12" r="4.2" opacity="0.45" />
        </>
      )}
      {id === "polygon" && (
        <>
          <path d="M12 2.4 20.3 7.2v9.6L12 21.6 3.7 16.8V7.2L12 2.4Z" opacity="0.85" />
          <path
            d="M12 7.1 16.6 9.75v5.3L12 17.7 7.4 15.05v-5.3L12 7.1Z"
            fill="#080a14"
            opacity="0.55"
          />
        </>
      )}
      {id === "avalanche" && (
        <>
          <path d="M12 3.2 21 19.6h-6.2L9.2 9.1 12 3.2Z" />
          <path d="M8.1 10.4 13 19.6H3.2l4.9-9.2Z" opacity="0.6" />
        </>
      )}
      {id === "bnb" && (
        <>
          <path d="M12 2.5 15.2 5.7 12 8.9 8.8 5.7 12 2.5Z" />
          <path d="M12 15.1 15.2 18.3 12 21.5 8.8 18.3 12 15.1Z" />
          <path d="M5.7 9.3 8.9 12.5 5.7 15.7 2.5 12.5 5.7 9.3Z" />
          <path d="M18.3 9.3 21.5 12.5 18.3 15.7 15.1 12.5 18.3 9.3Z" />
        </>
      )}
      {id === "solana" && (
        <>
          <path d="M8.4 4.2h12.4l-2.2 2.2H6.2l2.2-2.2Z" />
          <path d="M6.2 10.9h12.4l2.2 2.2H8.4l-2.2-2.2Z" opacity="0.7" />
          <path d="M8.4 17.6h12.4l-2.2 2.2H6.2l2.2-2.2Z" opacity="0.45" />
        </>
      )}
    </svg>
  );
}

/** Inline social marks keep the page free of third-party icon requests. */
export function SocialIcon({ name }: { name: "x" | "discord" | "github" | "telegram" }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="size-4"
      fill="currentColor"
      xmlns="http://www.w3.org/2000/svg"
    >
      {name === "x" && (
        <path d="M3 3h4.3l4.5 6 5.2-6H21l-6.6 7.6L21.4 21h-4.3l-4.9-6.5L6.3 21H2.1l7-8.1L3 3Z" />
      )}
      {name === "github" && (
        <path d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.34-3.37-1.34-.45-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.6.07-.6 1 .07 1.53 1.03 1.53 1.03.89 1.53 2.34 1.09 2.91.83.09-.65.35-1.09.63-1.34-2.22-.25-4.56-1.11-4.56-4.94 0-1.09.39-1.98 1.03-2.68-.1-.25-.45-1.27.1-2.65 0 0 .84-.27 2.75 1.02a9.6 9.6 0 0 1 5 0c1.91-1.29 2.75-1.02 2.75-1.02.55 1.38.2 2.4.1 2.65.64.7 1.03 1.59 1.03 2.68 0 3.84-2.34 4.69-4.57 4.93.36.31.68.92.68 1.85v2.74c0 .27.18.58.69.48A10 10 0 0 0 12 2Z" />
      )}
      {name === "discord" && (
        <path d="M20.3 5.4A16 16 0 0 0 16.4 4l-.3.6a12 12 0 0 1 3.4 1.7 11.4 11.4 0 0 0-9-.4 12 12 0 0 0-2 .9A12 12 0 0 1 8 5l-.3-.6A16 16 0 0 0 3.7 5.4C1.2 9.2.5 12.9.8 16.5a16.2 16.2 0 0 0 4.9 2.5l1-1.7a10 10 0 0 1-1.7-.8l.4-.3a11.5 11.5 0 0 0 9.2 0l.4.3a10 10 0 0 1-1.7.8l1 1.7a16.2 16.2 0 0 0 4.9-2.5c.4-4.2-.7-7.9-2.9-11.1ZM9.2 14.3c-.9 0-1.6-.8-1.6-1.8s.7-1.8 1.6-1.8 1.7.8 1.6 1.8c0 1-.7 1.8-1.6 1.8Zm5.6 0c-.9 0-1.6-.8-1.6-1.8s.7-1.8 1.6-1.8 1.7.8 1.6 1.8c0 1-.7 1.8-1.6 1.8Z" />
      )}
      {name === "telegram" && (
        <path d="M21.5 3.2 2.6 10.4c-.9.3-.9 1.6.1 1.9l4.7 1.5 1.8 5.6c.3.9 1.4 1 1.9.3l2.5-3.1 4.6 3.4c.7.5 1.7.1 1.9-.8l2.4-14.8c.2-1-.8-1.8-1.9-1.2Z" />
      )}
    </svg>
  );
}

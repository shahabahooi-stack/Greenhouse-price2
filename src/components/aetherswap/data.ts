/**
 * All sample content for the AetherSwap landing page lives here so it can be
 * edited without touching layout code. Numbers are illustrative product copy.
 */

export type TokenSymbol = "ETH" | "WBTC" | "SOL" | "USDC" | "USDT" | "ARB";

export type Token = {
  /** Full asset name, used in the dropdown and screen-reader labels. */
  name: string;
  /** Single character drawn inside the token chip. */
  glyph: string;
  /** USD reference price used by the swap calculator. */
  priceUsd: number;
  /** Sample wallet balance shown under "You Pay". */
  balance: number;
  /** Tailwind gradient classes for the chip. */
  tint: string;
};

export const TOKEN_ORDER: readonly TokenSymbol[] = ["ETH", "WBTC", "SOL", "USDC", "USDT", "ARB"];

export const tokens: Record<TokenSymbol, Token> = {
  ETH: {
    name: "Ethereum",
    glyph: "Ξ",
    priceUsd: 3412.55,
    balance: 2.4814,
    tint: "from-[#8b8ff5] to-[#4f5fc4]",
  },
  WBTC: {
    name: "Wrapped Bitcoin",
    glyph: "₿",
    priceUsd: 96420.1,
    balance: 0.0842,
    tint: "from-[#f7931a] to-[#a85f06]",
  },
  SOL: {
    name: "Solana",
    glyph: "◎",
    priceUsd: 187.42,
    balance: 18.63,
    tint: "from-[#14f195] to-[#7c3aed]",
  },
  USDC: {
    name: "USD Coin",
    glyph: "$",
    priceUsd: 1,
    balance: 1284.5,
    tint: "from-[#3b8fe0] to-[#1b4f8c]",
  },
  USDT: {
    name: "Tether USD",
    glyph: "₮",
    priceUsd: 0.9998,
    balance: 640.12,
    tint: "from-[#26a17b] to-[#14704f]",
  },
  ARB: {
    name: "Arbitrum",
    glyph: "A",
    priceUsd: 0.782,
    balance: 412.9,
    tint: "from-[#28a0f0] to-[#1266a8]",
  },
};

/* --- Networks ------------------------------------------------------------- */

export type NetworkId = "ethereum" | "arbitrum" | "base";

export type Network = {
  id: NetworkId;
  name: string;
  /** Average swap cost used by the gas estimate. */
  gasUsd: number;
  /** Time to economic finality, shown in the network pill tooltip. */
  finality: string;
};

export const NETWORK_ORDER: readonly NetworkId[] = ["ethereum", "arbitrum", "base"];

export const networks: Record<NetworkId, Network> = {
  ethereum: { id: "ethereum", name: "Ethereum", gasUsd: 0.42, finality: "12s finality" },
  arbitrum: { id: "arbitrum", name: "Arbitrum", gasUsd: 0.07, finality: "0.25s finality" },
  base: { id: "base", name: "Base", gasUsd: 0.01, finality: "0.2s finality" },
};

/* --- Protocol metrics ----------------------------------------------------- */

export const metrics = [
  { label: "Total Value Locked", value: "$4.2B+", note: "Across 14 networks" },
  { label: "24h Volume", value: "$890M", note: "+12.4% vs yesterday" },
  { label: "Active Traders", value: "180k+", note: "Unique wallets, 30-day" },
  { label: "Avg Gas Cost", value: "$0.001", note: "Aether router subsidy" },
] as const;

/* --- Yield farming pools -------------------------------------------------- */

export type Pool = {
  pair: readonly [TokenSymbol, TokenSymbol];
  pool: string;
  liquidity: string;
  volume24h: string;
  apy: number;
  reward: "AETH" | "ETH" | "USDC";
};

export const pools: readonly Pool[] = [
  {
    pair: ["ETH", "USDC"],
    pool: "0.05% fee tier",
    liquidity: "$412.8M",
    volume24h: "$186.4M",
    apy: 18.4,
    reward: "AETH",
  },
  {
    pair: ["WBTC", "ETH"],
    pool: "0.30% fee tier",
    liquidity: "$268.1M",
    volume24h: "$94.2M",
    apy: 12.7,
    reward: "AETH",
  },
  {
    pair: ["SOL", "USDC"],
    pool: "0.05% fee tier",
    liquidity: "$154.6M",
    volume24h: "$71.8M",
    apy: 24.6,
    reward: "AETH",
  },
  {
    pair: ["ETH", "USDT"],
    pool: "0.01% fee tier",
    liquidity: "$131.2M",
    volume24h: "$58.3M",
    apy: 9.8,
    reward: "USDC",
  },
  {
    pair: ["ARB", "ETH"],
    pool: "0.30% fee tier",
    liquidity: "$62.4M",
    volume24h: "$21.7M",
    apy: 31.2,
    reward: "AETH",
  },
];

/* --- Security ------------------------------------------------------------- */

export type Audit = {
  firm: string;
  mark: string;
  score: string;
  scoreLabel: string;
  summary: string;
  checks: readonly string[];
};

export const audits: readonly Audit[] = [
  {
    firm: "CertiK",
    mark: "C",
    score: "98/100",
    scoreLabel: "Skynet security score",
    summary: "Router, vault and governance modules reviewed across two audit rounds.",
    checks: ["0 critical findings", "Reentrancy guards verified", "Oracle manipulation tested"],
  },
  {
    firm: "OpenZeppelin",
    mark: "OZ",
    score: "Pass",
    scoreLabel: "No critical or high issues",
    summary: "Upgradeable pool contracts and access-control paths audited in full.",
    checks: ["Role separation confirmed", "Upgrade timelock reviewed", "Slither + Mythril clean"],
  },
  {
    firm: "Halborn",
    mark: "H",
    score: "A+",
    scoreLabel: "Penetration test grade",
    summary: "Infrastructure, signing flows and the cross-chain message relayer tested.",
    checks: ["Relayer replay protected", "Key ceremony documented", "Bug bounty live since 2024"],
  },
];

/* --- Supported chains ----------------------------------------------------- */

export type ChainId =
  | "ethereum"
  | "arbitrum"
  | "base"
  | "optimism"
  | "polygon"
  | "avalanche"
  | "bnb"
  | "solana";

export type Chain = {
  id: ChainId;
  name: string;
  tier: "L1" | "L2";
  finality: string;
  accent: string;
};

export const chains: readonly Chain[] = [
  { id: "ethereum", name: "Ethereum", tier: "L1", finality: "12s", accent: "#a78bfa" },
  { id: "arbitrum", name: "Arbitrum", tier: "L2", finality: "0.25s", accent: "#60a5fa" },
  { id: "base", name: "Base", tier: "L2", finality: "0.20s", accent: "#3b82f6" },
  { id: "optimism", name: "Optimism", tier: "L2", finality: "0.50s", accent: "#f87171" },
  { id: "polygon", name: "Polygon", tier: "L2", finality: "0.80s", accent: "#c084fc" },
  { id: "avalanche", name: "Avalanche", tier: "L1", finality: "0.90s", accent: "#fb7185" },
  { id: "bnb", name: "BNB Chain", tier: "L1", finality: "0.75s", accent: "#fbbf24" },
  { id: "solana", name: "Solana", tier: "L1", finality: "0.40s", accent: "#34d399" },
];

/* --- DAO governance ------------------------------------------------------- */

export type Proposal = {
  id: string;
  title: string;
  summary: string;
  forPct: number;
  againstPct: number;
  quorum: string;
  turnout: string;
  ends: string;
  status: "Active" | "Review";
};

export const proposals: readonly Proposal[] = [
  {
    id: "AIP-42",
    title: "Cut stable-pair fees to 0.03%",
    summary:
      "Lower the protocol fee on USDC and USDT pairs to defend market share against aggregator-only venues.",
    forPct: 68,
    againstPct: 32,
    quorum: "62% quorum",
    turnout: "1.24M AETH",
    ends: "Ends in 2 days",
    status: "Active",
  },
  {
    id: "AIP-41",
    title: "Deploy on Scroll and zkSync Era",
    summary:
      "Fund a six-month liquidity mining program to bootstrap the next two zk-rollup deployments.",
    forPct: 84,
    againstPct: 16,
    quorum: "71% quorum",
    turnout: "2.08M AETH",
    ends: "Ends in 5 days",
    status: "Active",
  },
  {
    id: "AIP-40",
    title: "Raise bug bounty to $2M",
    summary: "Increase the maximum critical-severity payout and extend the program to the relayer.",
    forPct: 91,
    againstPct: 9,
    quorum: "78% quorum",
    turnout: "3.11M AETH",
    ends: "Ends in 9 hours",
    status: "Active",
  },
];

/* --- Footer --------------------------------------------------------------- */

export const footerGroups = [
  {
    title: "Protocol",
    links: [
      { label: "Swap", href: "#swap" },
      { label: "Liquidity", href: "#liquidity" },
      { label: "Farms", href: "#farms" },
      { label: "Analytics", href: "#analytics" },
    ],
  },
  {
    title: "Developers",
    links: [
      { label: "Smart contract docs", href: "https://github.com/aetherswap/contracts" },
      { label: "Audit reports", href: "#security" },
      { label: "API reference", href: "https://github.com/aetherswap/contracts" },
      { label: "Status", href: "#analytics" },
    ],
  },
  {
    title: "Governance",
    links: [
      { label: "Proposals", href: "#governance" },
      { label: "Forum", href: "#governance" },
      { label: "Delegate", href: "#governance" },
      { label: "Treasury", href: "#governance" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "About", href: "#security" },
      { label: "Careers", href: "#security" },
      { label: "Brand kit", href: "#security" },
      { label: "Contact", href: "#security" },
    ],
  },
] as const;

export const socialLinks = [
  { label: "AetherSwap on X", href: "https://x.com", icon: "x" as const },
  { label: "AetherSwap on Discord", href: "https://discord.com", icon: "discord" as const },
  { label: "AetherSwap on GitHub", href: "https://github.com/aetherswap/contracts", icon: "github" as const },
  { label: "AetherSwap on Telegram", href: "https://telegram.org", icon: "telegram" as const },
];

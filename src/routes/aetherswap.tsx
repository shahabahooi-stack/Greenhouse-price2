import { createFileRoute } from "@tanstack/react-router";
import { AetherSwapLanding } from "@/components/aetherswap/AetherSwapLanding";

/**
 * Public product landing page. `/aetherswap` is listed in the root route's
 * public paths, so visitors do not need a portal session to view it.
 */
export const Route = createFileRoute("/aetherswap")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "AetherSwap DEX — swap at lightning speed with zero slippage" },
      {
        name: "description",
        content:
          "AetherSwap aggregates liquidity from 14 networks and 60+ venues with sub-second settlement, audited contracts and community-owned governance.",
      },
      { name: "theme-color", content: "#080a14" },
      { property: "og:title", content: "AetherSwap DEX" },
      {
        property: "og:description",
        content: "Decentralized liquidity aggregation across 14 networks with zero-slippage routing.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AetherSwapLanding,
});

import { useEffect, useState } from "react";
import { Navbar } from "./Navbar";
import { Hero } from "./Hero";
import { Metrics } from "./Metrics";
import { Pools } from "./Pools";
import { Security } from "./Security";
import { Chains } from "./Chains";
import { Governance } from "./Governance";
import { Footer } from "./Footer";
import { networks, type NetworkId } from "./data";
import "@/aetherswap.css";

/** Sample address shown after connecting in this preview build. */
const SAMPLE_WALLET = "0x7f3A4c9bD2e51F8a6C0b93d7E4a1B5c8D9e29c21";

/**
 * AetherSwap DEX landing page.
 *
 * The portal document is Persian/RTL, so this page owns its own direction and
 * language while it is mounted and restores them on unmount.
 */
export function AetherSwapLanding() {
  const [network, setNetwork] = useState<NetworkId>("ethereum");
  const [wallet, setWallet] = useState<string | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    const previousLang = root.lang;
    const previousDir = root.dir;
    const previousBodyBackground = document.body.style.backgroundColor;

    root.lang = "en";
    root.dir = "ltr";
    document.body.style.backgroundColor = "#080a14";

    return () => {
      root.lang = previousLang;
      root.dir = previousDir;
      document.body.style.backgroundColor = previousBodyBackground;
    };
  }, []);

  return (
    <div id="top" dir="ltr" lang="en" className="ax-root min-h-screen overflow-x-hidden">
      <a href="#main" className="ax-skip">
        Skip to main content
      </a>

      <Navbar
        network={network}
        onNetworkChange={setNetwork}
        wallet={wallet}
        onConnect={() => setWallet(SAMPLE_WALLET)}
        onDisconnect={() => setWallet(null)}
      />

      <main id="main">
        <Hero network={networks[network]} />
        <Metrics />
        <Pools />
        <Security />
        <Chains />
        <Governance wallet={wallet} />
      </main>

      <Footer />
    </div>
  );
}

import { useEffect } from "react";
import { Navbar } from "./Navbar";
import { Hero } from "./Hero";
import { Capabilities } from "./Capabilities";
import { Modules } from "./Modules";
import { Trust } from "./Trust";
import { Devices } from "./Devices";
import { Workflow } from "./Workflow";
import { Footer } from "./Footer";
import "@/kiankesht-landing.css";

/**
 * Public introduction page for the Kian Kesht greenhouse platform.
 * The portal stays Persian/RTL, so the page only swaps the page background
 * while mounted and restores it on unmount.
 */
export function KianKeshtLanding() {
  useEffect(() => {
    const previousBackground = document.body.style.backgroundColor;
    document.body.style.backgroundColor = "#080a14";

    return () => {
      document.body.style.backgroundColor = previousBackground;
    };
  }, []);

  return (
    <div id="top" dir="rtl" lang="fa" className="kk-root min-h-screen overflow-x-hidden">
      <a href="#main" className="kk-skip">
        رفتن به محتوای اصلی
      </a>

      <Navbar />

      <main id="main">
        <Hero />
        <Capabilities />
        <Modules />
        <Trust />
        <Devices />
        <Workflow />
      </main>

      <Footer />
    </div>
  );
}

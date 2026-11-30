import { useState } from "react";
import { LogIn, Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { navLinks } from "./data";

/** Header with the company emblem, section anchors and the portal entry point. */
export function Navbar() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b border-white/[0.06] bg-[#080a14]/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 sm:h-[72px]">
        <a
          href="#top"
          className="flex shrink-0 items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6ee7b7] focus-visible:ring-offset-2 focus-visible:ring-offset-[#080a14]"
        >
          <span className="kk-logo-tile size-9 p-1 sm:size-10">
            <img
              src="/icons/kk-emblem-192.png"
              alt="نشان کیان کشت یاران توس"
              width={40}
              height={40}
              className="size-full object-contain"
            />
          </span>
          <span className="leading-tight">
            <span className="block font-display text-[15px] font-extrabold text-white sm:text-base">
              کیان کشت یاران توس
            </span>
            <span className="block text-[10px] text-[#8fa096] sm:text-[11px]">
              سامانهٔ متره و پیش‌فاکتور گلخانه
            </span>
          </span>
        </a>

        <nav aria-label="بخش‌های صفحه" className="mr-4 hidden lg:block">
          <ul className="flex items-center gap-0.5">
            {navLinks.map((link) => (
              <li key={link.href}>
                <a
                  href={link.href}
                  className="rounded-full px-3 py-2 text-sm text-[#c4cec8] transition-colors hover:bg-white/[0.06] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6ee7b7]"
                >
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="mr-auto flex items-center gap-2">
          <a
            href="/login"
            className="kk-gradient-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6ee7b7] focus-visible:ring-offset-2 focus-visible:ring-offset-[#080a14]"
          >
            <span className="kk-gradient-border-inner">
              <LogIn className="size-4" aria-hidden="true" />
              <span className="hidden sm:inline">ورود به سامانه</span>
              <span className="sm:hidden">ورود</span>
            </span>
          </a>

          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            aria-controls="kk-mobile-nav"
            aria-label={open ? "بستن فهرست" : "باز کردن فهرست"}
            className="grid size-9 place-items-center rounded-lg border border-white/10 text-[#c4cec8] transition-colors hover:border-white/25 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6ee7b7] lg:hidden"
          >
            {open ? <X className="size-4" aria-hidden="true" /> : <Menu className="size-4" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {open ? (
        <div id="kk-mobile-nav" className="border-t border-white/[0.06] px-4 pb-5 pt-3 lg:hidden">
          <nav aria-label="فهرست موبایل">
            <ul className="grid gap-1">
              {navLinks.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    onClick={() => setOpen(false)}
                    className={cn(
                      "block rounded-lg px-3 py-2.5 text-sm text-[#c4cec8] transition-colors",
                      "hover:bg-white/[0.06] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6ee7b7]",
                    )}
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      ) : null}
    </header>
  );
}

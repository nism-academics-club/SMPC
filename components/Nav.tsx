"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ThemeToggle } from "./ThemeToggle";

const links = [
  { href: "#about", label: "About" },
  { href: "#committee", label: "Committee" },
  { href: "#advisor", label: "Advisor" },
  { href: "#flashcards", label: "Live Indicators" },
  { href: "#meetings", label: "Meeting Records" },
  { href: "/resolutions", label: "Resolutions" },
  { href: "#framework", label: "Framework" },
];

/**
 * Site header. On the home page it sits transparently over the hero and turns
 * solid once the page scrolls; elsewhere (`solid`) it is solid from the start
 * and its section links point back to the home page.
 */
export function Nav({ solid = false }: { solid?: boolean }) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const filled = solid || scrolled || open;
  const prefix = solid ? "/" : "";

  return (
    <header
      className={`fixed inset-x-0 top-0 z-40 transition-colors duration-300 ${
        open
          ? "bg-surface text-fg shadow-lg"
          : filled
            ? "bg-surface/90 text-fg shadow-sm backdrop-blur-md supports-[backdrop-filter]:bg-surface/75"
            : "bg-transparent text-white"
      }`}
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 md:px-6">
        <Link href="/" className="flex items-center gap-3" aria-label="SMPC home">
          <span className="inline-flex h-11 items-center justify-center rounded-md bg-white px-2 py-1 shadow-md ring-1 ring-black/5">
            <Image src="/hero/nism-logo.png" alt="NISM" width={120} height={36} className="h-8 w-auto" preload />
          </span>
          <span className="hidden font-display text-lg leading-none tracking-tight sm:block">SMPC</span>
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-4 whitespace-nowrap text-sm lg:flex xl:gap-6">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href.startsWith("#") ? `${prefix}${l.href}` : l.href}
              className={`transition ${filled ? "text-fg-muted/80 hover:text-accent" : "text-white/85 hover:text-white"}`}
            >
              {l.label}
            </Link>
          ))}
          <ThemeToggle className={filled ? "hover:bg-fg/10" : "hover:bg-white/15"} />
        </nav>

        <div className="flex items-center gap-1 lg:hidden">
          <ThemeToggle className={filled ? "hover:bg-fg/10" : "hover:bg-white/15"} />
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? "Close menu" : "Open menu"}
            className={`inline-flex h-10 w-10 items-center justify-center rounded-full transition ${
              filled ? "hover:bg-fg/10" : "hover:bg-white/15"
            }`}
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
        </div>
      </div>

      {open && (
        <nav id="mobile-nav" aria-label="Main" className="border-t border-fg/10 px-4 pb-4 lg:hidden">
          <ul className="grid gap-1 pt-2">
            {links.map((l) => (
              <li key={l.href}>
                <Link
                  href={l.href.startsWith("#") ? `${prefix}${l.href}` : l.href}
                  onClick={() => setOpen(false)}
                  className="block rounded-md px-3 py-2.5 text-base text-fg-muted/85 hover:bg-fg/5 hover:text-accent"
                >
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </header>
  );
}

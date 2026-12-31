import Image from "next/image";
import Link from "next/link";
import { meetingPath, type Meeting } from "@/lib/meetings";

export function Hero({ latest }: { latest?: Meeting }) {
  return (
    <section
      id="top"
      className="relative isolate overflow-hidden bg-ink-900 min-h-[88vh] md:min-h-[92vh] flex items-center justify-center"
    >
      {/* Wide campus view: library, hostels and the hills behind */}
      <div className="absolute inset-0 -z-20">
        <Image
          src="/hero/nism-campus.jpg"
          alt="NISM Patalganga campus, library and hostel towers with the Western Ghats behind"
          fill
          preload
          fetchPriority="high"
          loading="eager"
          sizes="100vw"
          quality={60} // It sits under a dark overlay, which hides the difference.
          className="object-cover"
          style={{ objectPosition: "center 60%" }}
        />
      </div>

      {/* Stronger dark overlay so the white title reads cleanly across the whole frame */}
      <div className="absolute inset-0 -z-10 bg-ink-900/55" />
      <div className="absolute inset-0 -z-10 bg-linear-to-b from-ink-900/70 via-ink-900/45 to-ink-900/75" />
      {/* Soft radial vignette focused behind the text block */}
      <div
        className="absolute inset-0 -z-10"
        style={{
          background:
            "radial-gradient(ellipse 60% 50% at 50% 45%, rgba(11,23,38,0.65), rgba(11,23,38,0) 70%)",
        }}
      />

      {/* Centered intro block */}
      <div className="relative mx-auto max-w-3xl px-6 text-center text-white [text-shadow:0_2px_24px_rgba(0,0,0,0.55)]">
        <h1 className="font-display text-4xl md:text-5xl lg:text-6xl leading-[1.1] tracking-tight text-white">
          Student Monetary Policy
          <br />
          Committee <span className="gradient-text text-shadow-none">(SMPC)</span>
        </h1>
        <p className="mt-6 text-base md:text-lg text-white leading-relaxed max-w-2xl mx-auto">
          Simulating central banking, analysing macroeconomic trends, and formulating
          monetary policy frameworks: a student-led mirror of the RBI&apos;s MPC at the
          National Institute of Securities Markets.
        </p>

        <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row [text-shadow:none]">
          {latest && (
            <Link
              href={meetingPath(latest)}
              className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-ink-900 shadow-lg transition hover:bg-white/90"
            >
              Latest decision: {latest.decision} at {latest.rate}
              <span aria-hidden>→</span>
            </Link>
          )}
          <a
            href="#flashcards"
            className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-white ring-1 ring-white/50 backdrop-blur-sm transition hover:bg-white/10"
          >
            Live indicators
          </a>
        </div>
      </div>
    </section>
  );
}

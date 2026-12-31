import Image from "next/image";
import Link from "next/link";

export function Footer() {
  return (
    <footer className="bg-ink-900 border-t border-white/10 text-white/70">
      <div className="mx-auto max-w-7xl px-6 py-12 grid md:grid-cols-3 gap-8">
        <div>
          <div className="flex items-center gap-3 text-white">
            <span className="inline-flex items-center justify-center rounded-md bg-white px-2 py-1 shadow-md">
              <Image
                src="/hero/nism-logo.png"
                alt="NISM"
                width={120}
                height={36}
                className="h-9 w-auto"
              />
            </span>
            <span className="leading-tight">
              <span className="block font-display tracking-tight text-base">Student MPC</span>
              <span className="block text-[10px] uppercase tracking-widest text-white/60">NISM · Mumbai</span>
            </span>
          </div>
          <p className="mt-4 text-sm leading-relaxed">
            A student-run Monetary Policy Committee simulation at the National Institute of Securities Markets, modelled on the RBI&rsquo;s MPC under Section 45ZB of the RBI Act, 1934.
          </p>
        </div>
        <div>
          <h2 className="text-xs uppercase tracking-widest text-white/60">Explore</h2>
          <nav aria-label="Footer"><ul className="mt-4 space-y-2 text-sm">
            <li><Link className="hover:text-white" href="/#about">About the SMPC</Link></li>
            <li><Link className="hover:text-white" href="/#committee">The Committee</Link></li>
            <li><Link className="hover:text-white" href="/committee">Past Batches</Link></li>
            <li><Link className="hover:text-white" href="/#advisor">Faculty Advisor</Link></li>
            <li><Link className="hover:text-white" href="/#flashcards">Live Indicators</Link></li>
            <li><Link className="hover:text-white" href="/#meetings">Meeting Records</Link></li>
            <li><Link className="hover:text-white" href="/resolutions">Resolutions Archive</Link></li>
            <li><Link className="hover:text-white" href="/#framework">Meeting Framework</Link></li>
            <li><Link className="hover:text-white" href="/#newsletter">Newsletter</Link></li>
          </ul></nav>
        </div>
        <div>
          <h2 className="text-xs uppercase tracking-widest text-white/60">Primary Sources</h2>
          <ul className="mt-4 space-y-2 text-sm">
            <li><a className="hover:text-white" href="https://rbi.org.in" target="_blank" rel="noreferrer">Reserve Bank of India</a></li>
            <li><a className="hover:text-white" href="https://mospi.gov.in" target="_blank" rel="noreferrer">MoSPI</a></li>
            <li><a className="hover:text-white" href="https://www.federalreserve.gov" target="_blank" rel="noreferrer">US Federal Reserve</a></li>
            <li><a className="hover:text-white" href="https://www.imf.org/en/Publications/WEO" target="_blank" rel="noreferrer">IMF WEO</a></li>
            <li><a className="hover:text-white" href="https://www.nism.ac.in/" target="_blank" rel="noreferrer">NISM Official Site</a></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto max-w-7xl px-6 py-5 text-xs text-white/60 flex flex-col md:flex-row justify-between gap-2">
          <span>© {new Date().getFullYear()} Student Monetary Policy Committee, NISM. Student academic project.</span>
          <span>Student MPC: Simulating Monetary Policy, Building Economic Thinkers.</span>
        </div>
      </div>
    </footer>
  );
}

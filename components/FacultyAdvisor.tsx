import Image from "next/image";
import { advisor } from "@/lib/advisor";

export function FacultyAdvisor() {
  return (
    <section id="advisor" className="bg-surface border-t border-fg/5">
      <div className="mx-auto max-w-7xl px-6 py-20">
        <p className="text-sm font-medium tracking-widest text-accent uppercase">
          Faculty Advisor
        </p>
        <h2 className="mt-3 font-display text-3xl md:text-4xl text-fg leading-tight">
          The committee&apos;s guide on monetary policy and macro thinking.
        </h2>

        <div className="mt-10 grid md:grid-cols-12 gap-8 md:gap-12 items-start">
          <div className="md:col-span-4 lg:col-span-3">
            <div className="relative aspect-4/5 w-full rounded-xl overflow-hidden bg-ink-900 shadow-card border border-fg/5">
              <Image
                src={advisor.photo}
                alt={`Portrait of ${advisor.name}`}
                fill
                sizes="(max-width: 768px) 100vw, 25vw"
                className="object-cover object-[center_20%]"
              />
            </div>
          </div>

          <div className="md:col-span-8 lg:col-span-9">
            <h3 className="font-display text-2xl text-fg">{advisor.name}</h3>
            <p className="mt-1 text-accent font-medium">{advisor.title}</p>
            <p className="text-sm text-fg-muted/70">{advisor.affiliation}</p>

            <div className="mt-4 flex flex-wrap gap-2">
              {advisor.focusAreas.map((f) => (
                <span
                  key={f}
                  className="inline-block rounded-full bg-accent/10 text-accent-strong px-2.5 py-0.5 text-[11px] font-medium"
                >
                  {f}
                </span>
              ))}
            </div>

            <p className="mt-6 text-fg-muted/80 leading-relaxed">{advisor.bio}</p>

            <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm">
              {advisor.links.map((l) => (
                <a
                  key={l.href}
                  href={l.href}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-accent hover:text-accent-strong font-medium"
                >
                  {l.label}
                  <span className="sr-only">(opens in a new tab)</span>
                  <svg aria-hidden className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
                    <path d="M11 3h6v6h-2V6.41L8.7 12.71 7.29 11.3 13.59 5H11V3zM5 5h4v2H7v8h8v-2h2v4H5V5z" />
                  </svg>
                </a>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

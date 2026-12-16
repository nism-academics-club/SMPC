import Image from "next/image";
import { advisor } from "@/lib/advisor";

export function FacultyAdvisor() {
  return (
    <section id="advisor" className="bg-white border-t border-ink-900/5">
      <div className="mx-auto max-w-7xl px-6 py-20">
        <p className="text-sm font-medium tracking-widest text-rbi-teal uppercase">
          Faculty Advisor
        </p>
        <h2 className="mt-3 font-display text-3xl md:text-4xl text-ink-900 leading-tight">
          The committee&apos;s guide on monetary policy and macro thinking.
        </h2>

        <div className="mt-10 grid md:grid-cols-12 gap-8 md:gap-12 items-start">
          <div className="md:col-span-4 lg:col-span-3">
            <div className="relative aspect-[4/5] w-full rounded-xl overflow-hidden bg-ink-900 shadow-card border border-ink-900/5">
              <Image
                src={advisor.photo}
                alt={advisor.name}
                fill
                sizes="(max-width: 768px) 100vw, 25vw"
                className="object-cover object-[center_20%]"
                quality={92}
              />
            </div>
          </div>

          <div className="md:col-span-8 lg:col-span-9">
            <h3 className="font-display text-2xl text-ink-900">{advisor.name}</h3>
            <p className="mt-1 text-rbi-teal font-medium">{advisor.title}</p>
            <p className="text-sm text-ink-800/70">{advisor.affiliation}</p>

            <div className="mt-4 flex flex-wrap gap-2">
              {advisor.focusAreas.map((f) => (
                <span
                  key={f}
                  className="inline-block rounded-full bg-rbi-teal/10 text-rbi-tealDark px-2.5 py-0.5 text-[11px] font-medium"
                >
                  {f}
                </span>
              ))}
            </div>

            <p className="mt-6 text-ink-800/80 leading-relaxed">{advisor.bio}</p>

            <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm">
              {advisor.links.map((l) => (
                <a
                  key={l.href}
                  href={l.href}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-rbi-teal hover:text-rbi-tealDark font-medium"
                >
                  {l.label}
                  <svg className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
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

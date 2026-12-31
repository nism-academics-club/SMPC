const responsibilities = [
  {
    title: "Macroeconomic Analysis",
    body: "Tracking inflation (CPI, WPI), GDP growth, IIP, PMI, fiscal deficits, and global cues from the US Fed, ECB and IMF.",
  },
  {
    title: "Policy Formulation",
    body: "Debating and voting on the policy repo rate (cut, hike, or hold) and the stance: accommodative, neutral, withdrawal of accommodation, or restrictive.",
  },
  {
    title: "Financial Literacy",
    body: "Educating the student community on how a central bank's decisions transmit through markets, banks, and the broader economy.",
  },
];

export function About() {
  return (
    <section id="about" className="relative bg-surface">
      <div className="mx-auto max-w-7xl px-6 py-24">
        <div className="grid lg:grid-cols-12 gap-12">
          <div className="lg:col-span-5">
            <p className="text-sm font-medium tracking-widest text-accent uppercase">About the SMPC</p>
            <h2 className="mt-3 font-display text-3xl md:text-4xl text-fg leading-tight">
              What is the SMPC, and what does it actually do?
            </h2>
            <p className="mt-6 text-fg-muted/80 leading-relaxed">
              The Student Monetary Policy Committee is a student-led body at NISM that mirrors the
              functioning of the Reserve Bank of India&rsquo;s Monetary Policy Committee. It
              analyses real economic indicators to debate and determine the ideal stance
              on monetary policy: repo rates, liquidity, and policy guidance.
            </p>
            <p className="mt-4 text-fg-muted/80 leading-relaxed">
              Constituted under the same six-member structure as the RBI&rsquo;s MPC, the
              committee meets bi-monthly, publishes minutes within three days, and
              releases an SMPC-vs-Actual RBI comparison a week after the official
              decision.
            </p>

            <div className="mt-8 rounded-xl bg-ink-900 text-white p-6 dark:ring-1 dark:ring-white/10">
              <p className="text-xs uppercase tracking-widest text-rbi-tealLight">Primary Mandate</p>
              <p className="mt-2 font-display text-2xl">CPI inflation at 4% ± 2%, while supporting growth</p>
              <p className="mt-3 text-sm text-white/70">
                Key tool: the policy repo rate, the rate at which the RBI lends short-term funds to commercial banks.
              </p>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="space-y-5">
              {responsibilities.map((r, i) => (
                <div
                  key={r.title}
                  className="group rounded-xl border border-fg/10 bg-surface p-6 shadow-card hover:border-accent/40 transition"
                >
                  <div className="flex items-start gap-5">
                    <div className="shrink-0 mt-0.5 inline-flex h-10 w-10 items-center justify-center rounded-md bg-accent/10 text-accent-strong font-display font-bold">
                      0{i + 1}
                    </div>
                    <div>
                      <h3 className="font-display text-xl text-fg">{r.title}</h3>
                      <p className="mt-2 text-fg-muted/75 leading-relaxed">{r.body}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-6 rounded-xl border border-fg/10 bg-linear-to-br from-accent/5 to-transparent p-6">
              <h3 className="text-xs uppercase tracking-widest text-fg-muted/70">How the meeting cycle works</h3>
              <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                {[
                  ["T-14", "Calendar released"],
                  ["T-7", "Agenda circulated"],
                  ["T-5/4/3", "Member notes due"],
                  ["T+3", "Minutes published"],
                ].map(([t, l]) => (
                  <div key={t}>
                    <div className="font-display text-accent text-lg">{t}</div>
                    <div className="text-fg-muted/70 mt-0.5">{l}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Intro video. Portrait (4:5), so it gets a narrow frame instead of
            letterboxing; nothing downloads until the visitor presses play. */}
        <figure className="mt-16 flex flex-col items-center">
          <div className="w-full max-w-sm overflow-hidden rounded-2xl bg-ink-900 shadow-card ring-1 ring-fg/10">
            <video
              className="block aspect-[676/848] w-full bg-ink-900"
              controls
              preload="none"
              poster="/intro/poster.jpg"
              playsInline
              aria-label="Introduction to the SMPC by committee members"
            >
              {/* AV1 is a third smaller; browsers that can't play it take the MP4. */}
              <source src="/intro/smpc-intro.webm" type='video/webm; codecs="av01.0.04M.10, opus"' />
              <source src="/intro/smpc-intro.mp4" type="video/mp4" />
              Your browser doesn&apos;t support embedded video.
            </video>
          </div>
          <figcaption className="mt-3 text-sm text-fg-muted/70">Meet the committee (1 min 45 s)</figcaption>
        </figure>
      </div>
    </section>
  );
}

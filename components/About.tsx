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
    <section id="about" className="relative bg-white">
      <div className="mx-auto max-w-7xl px-6 py-24">
        <div className="grid lg:grid-cols-12 gap-12">
          <div className="lg:col-span-5">
            <p className="text-sm font-medium tracking-widest text-rbi-teal uppercase">About the SMPC</p>
            <h2 className="mt-3 font-display text-3xl md:text-4xl text-ink-900 leading-tight">
              What is the SMPC, and what does it actually do?
            </h2>
            <p className="mt-6 text-ink-800/80 leading-relaxed">
              The Student Monetary Policy Committee is a student-led body at NISM that mirrors the
              functioning of the Reserve Bank of India&rsquo;s Monetary Policy Committee. It
              analyses real economic indicators to debate and determine the ideal stance
              on monetary policy: repo rates, liquidity, and policy guidance.
            </p>
            <p className="mt-4 text-ink-800/80 leading-relaxed">
              Constituted under the same six-member structure as the RBI&rsquo;s MPC, the
              committee meets bi-monthly, publishes minutes within three days, and
              releases an SMPC-vs-Actual RBI comparison a week after the official
              decision.
            </p>

            <div className="mt-8 rounded-xl bg-ink-900 text-white p-6">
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
                  className="group rounded-xl border border-ink-900/10 bg-white p-6 shadow-card hover:border-rbi-teal/40 transition"
                >
                  <div className="flex items-start gap-5">
                    <div className="shrink-0 mt-0.5 inline-flex h-10 w-10 items-center justify-center rounded-md bg-rbi-teal/10 text-rbi-teal font-display font-bold">
                      0{i + 1}
                    </div>
                    <div>
                      <h3 className="font-display text-xl text-ink-900">{r.title}</h3>
                      <p className="mt-2 text-ink-800/75 leading-relaxed">{r.body}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-6 rounded-xl border border-ink-900/10 bg-linear-to-br from-rbi-teal/5 to-transparent p-6">
              <p className="text-xs uppercase tracking-widest text-ink-800/60">How the meeting cycle works</p>
              <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                {[
                  ["T-14", "Calendar released"],
                  ["T-7", "Agenda circulated"],
                  ["T-5/4/3", "Member notes due"],
                  ["T+3", "Minutes published"],
                ].map(([t, l]) => (
                  <div key={t}>
                    <div className="font-display text-rbi-teal text-lg">{t}</div>
                    <div className="text-ink-800/70 mt-0.5">{l}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Intro video — centered below the About info */}
        <div className="mt-16 flex justify-center">
          <div className="w-full max-w-2xl rounded-xl overflow-hidden shadow-card ring-1 ring-ink-900/10 bg-ink-900">
            <video
              className="block w-full aspect-video bg-ink-900"
              controls
              preload="metadata"
              poster="/hero/nism-campus.jpg"
              playsInline
            >
              <source src="/intro/smpc-intro.mp4" type="video/mp4" />
              Your browser doesn&apos;t support embedded video.
            </video>
          </div>
        </div>
      </div>
    </section>
  );
}

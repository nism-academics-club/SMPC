const steps = [
  { t: "Opening Address", who: "Governor", d: "Sets the global backdrop, key data, and the policy question." },
  { t: "Macro & Inflation", who: "Chief Economist", d: "GDP outlook, CPI trajectory, scenario analysis (8 to 10 min)." },
  { t: "Transmission & Liquidity", who: "Deputy Governor", d: "Banking system, LAF, CRR/SLR, credit growth (5 min)." },
  { t: "Markets", who: "External: Markets", d: "G-Sec yields, USD/INR, FII flows, FX reserves (5 to 7 min)." },
  { t: "Rural & Real Sector", who: "External: Rural", d: "Sowing, MSPs, food inflation, MSME pulse (5 to 7 min)." },
  { t: "Employment & Consumption", who: "External: Employment", d: "Jobs, wage growth, household income, consumption demand (5 to 7 min)." },
  { t: "Open Deliberation", who: "All Members", d: "Evidence-based debate; data and reasoning are challenged." },
  { t: "Vote & Justification", who: "All Members", d: "Cut / Hold / Hike + 3 to 5 line justification per member." },
  { t: "Policy Resolution", who: "Governor", d: "Final decision and stance announced and published." },
];

export function Framework() {
  return (
    <section id="framework" className="bg-surface">
      <div className="mx-auto max-w-7xl px-6 py-24">
        <div className="max-w-3xl">
          <p className="text-sm font-medium tracking-widest text-accent uppercase">The Framework</p>
          <h2 className="mt-3 font-display text-3xl md:text-4xl text-fg leading-tight">
            Nine steps, one resolution
          </h2>
          <p className="mt-4 text-fg-muted/75">
            Every meeting follows the same structured format the RBI&rsquo;s MPC uses:
            presentations, deliberation, vote, resolution. Modelled on Section 45ZB of the
            RBI Act, 1934.
          </p>
        </div>

        <ol className="mt-12 grid md:grid-cols-2 lg:grid-cols-3 gap-x-10 gap-y-6 lg:gap-y-10">
          {steps.map((s, i) => (
            <li key={s.t} className="relative pl-14">
              <span className="absolute left-0 top-0 inline-flex h-10 w-10 items-center justify-center rounded-full bg-accent/10 text-accent-strong font-display font-bold">
                {i + 1}
              </span>
              <h3 className="font-display text-lg text-fg">{s.t}</h3>
              <p className="text-xs uppercase tracking-wider text-accent mt-0.5">{s.who}</p>
              <p className="mt-2 text-sm text-fg-muted/75 leading-relaxed">{s.d}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

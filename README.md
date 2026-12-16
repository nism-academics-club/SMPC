# Shadow Monetary Policy Committee — Website

Next.js 14 (App Router) + Tailwind CSS. Static-exportable.

## Run locally

```bash
npm install
npm run dev
```

Open http://localhost:3000

## Sections

1. **Hero** — title, mission, CTA, college building backdrop.
2. **About** — mission, key responsibilities, meeting-cycle timeline.
3. **Committee** — 6 member profile cards. Governor and Deputy Governor have an expandable "Message to the Community".
4. **Live Policy Board (Flashcards)** — macroeconomic indicators with category filters. Fetcher-backed cards (including NIFTY 50 and S&P BSE SENSEX quotes via Yahoo Finance) are refreshed server-side and cached for up to 30 minutes. Other cards are member-logged from their listed sources.
5. **Framework** — 8-step meeting agenda (Opening → Resolution).

## Editing the content

- **Members + roles**: [lib/members.ts](lib/members.ts). To swap who holds which role, edit `name` and `photo` on the matching role; everything else updates automatically.
- **Indicator values**: [lib/indicators.ts](lib/indicators.ts). Each card has `value`, `change`, `asOf`, `source`, `loggedBy`, `note`. Add a new card by appending an entry to the `indicators` array.
- **Adding a live data feed**: add a `FetcherTag` and indicator in [lib/indicators.ts](lib/indicators.ts), then implement it in [lib/fetchers.ts](lib/fetchers.ts). Fetchers run server-side; `/api/indicators` caches successful results per instance for up to 30 minutes and falls back to the committed history when an upstream source is unavailable.

## Static export (deploy as plain HTML/CSS/JS)

In `next.config.js` add `output: 'export'`, then:

```bash
npm run build
```

Output lands in `out/` — upload that folder to Netlify, Vercel, GitHub Pages, or any static host.

## Deploy to Vercel

```bash
npx vercel
```

Or push to GitHub and import the repo at vercel.com.

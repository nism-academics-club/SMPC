# Student Monetary Policy Committee (SMPC) — Website

The website of NISM's Student Monetary Policy Committee, a student-run simulation of the Reserve Bank of India's Monetary Policy Committee.

**Stack:** Next.js 16 (App Router) · React 19 · Tailwind CSS v4 · TypeScript (strict) · ESLint flat config.

The site is a server-rendered Next.js app, not a static export: the indicator board relies on API routes (`/api/indicators`, `/api/history/[id]`, `/api/refresh`, `/api/stream`).

## Run locally

Requires Node.js 20.9 or newer (CI uses Node 24).

```bash
npm ci
npm run dev
```

Open http://localhost:3000

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm run lint` | ESLint (flat config in `eslint.config.mjs`) |
| `npm run typecheck` | Generate Next.js route types, then `tsc --noEmit` |
| `npm run check` | Lint, typecheck and build, as CI does |

CI (`.github/workflows/ci.yml`) runs lint, typecheck and build on every push and pull request.

## Sections

1. **Hero**: title, mission, call to action.
2. **About**: mission, key responsibilities, meeting-cycle timeline.
3. **Committee**: member profile cards. The Governor and Deputy Governor have an expandable "Message to the Community".
4. **Faculty Advisor**.
5. **Live Policy Board (Flashcards)**: macroeconomic indicators with category filters. Click a card for its full change log.
6. **Meetings**: past and upcoming meetings, with documents.
7. **Framework**: the 8-step meeting agenda (Opening → Resolution).

## Editing the content

- **Members and roles**: [lib/members.ts](lib/members.ts). To swap who holds which role, edit `name` and `photo` on the matching role.
- **Faculty advisor**: [lib/advisor.ts](lib/advisor.ts).
- **Meetings**: [lib/meetings.ts](lib/meetings.ts). Documents live in `public/documents`.
- **Indicator cards**: [lib/indicators.ts](lib/indicators.ts) holds each card's metadata (label, category, source, cadence).
- **Indicator values**: [data/history.json](data/history.json) holds every logged value, keyed by indicator `id`. The card shows the last entry. To log a new value, append an entry with `value`, `asOf`, `note`, `change`, `trend`, `fetchedAt` and `fetchedBy: "manual"`.

## Live data

Three cards are fetched automatically on the server ([lib/fetchers.ts](lib/fetchers.ts)):

| Card | Source |
| --- | --- |
| Policy Repo Rate | RBI homepage "Current Rates" widget (scraped, with sanity checks) |
| USD / INR | Frankfurter (ECB reference rate) |
| US 10Y Treasury Yield | FRED series `DGS10` |

`/api/indicators` re-fetches these at most every 30 minutes per server instance and falls back to `data/history.json` when a source is unavailable. Everything else is logged by members.

To add a feed, add a `FetcherTag` and set `fetcher` on the card in `lib/indicators.ts`, then handle the tag in `runFetcher` in `lib/fetchers.ts`.

### Refreshing history (`/api/refresh`)

`/api/refresh` runs every fetcher and appends changed values to `data/history.json`. It requires a secret:

```bash
curl -X POST -H "Authorization: Bearer $REFRESH_SECRET" https://<your-site>/api/refresh
```

Set `REFRESH_SECRET` (or `CRON_SECRET`, which Vercel Cron sends automatically) in the environment; see [.env.example](.env.example). With neither set, the route works only in development and returns 401 in production.

Note: on Vercel the filesystem is read-only, so `/api/refresh` and the dev scheduler behind `/api/stream` can't persist new values there. Moving history to a database is planned.

## Deploy

Push to GitHub and import the repo on Vercel (or run `npx vercel`). Add `REFRESH_SECRET` in the project's environment variables.

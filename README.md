# Student Monetary Policy Committee (SMPC) — Website

The website of NISM's Student Monetary Policy Committee, a student-run simulation of the Reserve Bank of India's Monetary Policy Committee.

**Stack:** Next.js 16 (App Router) · React 19 · Tailwind CSS v4 · TypeScript (strict) · ESLint flat config · Postgres on Supabase via Drizzle ORM · Vercel Cron.

The site is a server-rendered Next.js app, not a static export: the indicator board relies on API routes (`/api/indicators`, `/api/history/[id]`, `/api/refresh`, `/api/admin/indicators/[id]`) backed by a Postgres database.

## Run locally

Requires Node.js 22.12 or newer (CI uses Node 24).

```bash
npm ci
cp .env.example .env.local   # optional: fill in DATABASE_URL to use the real database
npm run dev
```

Open http://localhost:3000. Without `DATABASE_URL` the board serves the values in `data/history.json` read-only, which is enough for working on the UI.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm run lint` | ESLint (flat config in `eslint.config.mjs`) |
| `npm run typecheck` | Generate Next.js route types, then `tsc --noEmit` |
| `npm run check` | Lint, typecheck and build, as CI does |
| `npm run db:generate` | Generate a SQL migration in `drizzle/` after editing `lib/db/schema.ts` |
| `npm run db:migrate` | Apply pending migrations to the database |
| `npm run db:seed` | Load `data/history.json` into an empty database (`-- --reset` to reload, `-- --sql` to print SQL) |
| `npm run db:studio` | Browse the database with Drizzle Studio |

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
- **Indicator values**: stored in the `indicator_entries` table, one row per logged value. The card shows the latest row; the history modal shows them all. Log new values through the admin API (see [Logging a manual value](#logging-a-manual-value)). [data/history.json](data/history.json) is only the initial seed and the offline fallback.

## Live data

### How it works

```
Vercel Cron (daily) ──► /api/refresh ──► fetchers ──► Postgres (indicator_entries)
Members ──► /api/admin/indicators/<id> ─────────────► Postgres
Browser ──► /api/indicators, /api/history/<id> ◄──── Postgres
```

Three cards are fetched automatically on the server ([lib/fetchers.ts](lib/fetchers.ts)):

| Card | Source |
| --- | --- |
| Policy Repo Rate | RBI homepage "Current Rates" widget (scraped, with sanity checks) |
| USD / INR | Frankfurter (ECB reference rate) |
| US 10Y Treasury Yield | FRED series `DGS10` |

[vercel.json](vercel.json) schedules `/api/refresh` twice a day: 01:30 UTC (07:00 IST, after FRED posts the previous day's yield) and 15:30 UTC (21:00 IST, after the ECB fixing). Each run appends a row only when a value changed; otherwise it stamps the latest row with the check time. These are two separate daily jobs, so they work on Vercel's Hobby plan, which allows each job to run once a day and may fire it any time within the scheduled hour.

The other 20 cards are logged by committee members. The browser re-reads `/api/indicators` every 5 minutes and when the tab regains focus, and highlights any card whose value moved.

To add a feed, add a `FetcherTag` and set `fetcher` on the card in `lib/indicators.ts`, then handle the tag in `runFetcher` in `lib/fetchers.ts`.

### Logging a manual value

`POST /api/admin/indicators/<id>` with `Authorization: Bearer $ADMIN_SECRET`:

```bash
curl -X POST https://<your-site>/api/admin/indicators/cpi \
  -H "Authorization: Bearer $ADMIN_SECRET" \
  -H "Content-Type: application/json" \
  -d '{"value": "5.10", "asOf": "Nov 2026 print, MoSPI", "note": "Headline CPI rose to 5.10% in November."}'
```

| Field | Required | Notes |
| --- | --- | --- |
| `value` | yes | Shown as is, e.g. `"5.10"` or `"+40,031"` |
| `asOf` | yes | Short label for the release, e.g. `"Nov 2026 print, MoSPI"` |
| `note` | yes | The card's commentary |
| `change`, `trend` | no | Computed from the previous value when left out. `trend` is `up`, `down` or `flat` |
| `fetchedAt` | no | ISO timestamp; defaults to now |

The response includes the new row's `entryId`. To remove a mistaken entry:

```bash
curl -X DELETE "https://<your-site>/api/admin/indicators/cpi?entryId=133" \
  -H "Authorization: Bearer $ADMIN_SECRET"
```

Indicator ids are the `id` values in [lib/indicators.ts](lib/indicators.ts). Entry ids are in `/api/history/<id>`.

### Refreshing by hand

```bash
curl -X POST -H "Authorization: Bearer $ADMIN_SECRET" https://<your-site>/api/refresh
```

`/api/refresh` accepts `CRON_SECRET` or `ADMIN_SECRET`; `/api/admin/*` accepts only `ADMIN_SECRET`. With no secrets set, both work in development and return 401 in production.

## Database

The schema lives in [lib/db/schema.ts](lib/db/schema.ts) and its SQL migrations in [drizzle/](drizzle). Row Level Security is on with no policies, so Supabase's public Data API can't read or write the table; the app connects as the database owner through `DATABASE_URL`.

### Setting up a new database

1. Create a Supabase project (the Mumbai region, `ap-south-1`, is closest to users).
2. In **Project Settings > Database > Connection string**, copy the **Transaction pooler** URI (port 6543) and put your database password in it.
3. Put it in `.env.local` as `DATABASE_URL`, then run:

   ```bash
   npm run db:migrate
   npm run db:seed
   ```

   If you can't run commands locally, paste `drizzle/0000_init.sql` and the output of `npm run db:seed -- --sql` into the Supabase SQL editor instead.

### Changing the schema

Edit `lib/db/schema.ts`, run `npm run db:generate`, commit the new file in `drizzle/`, and run `npm run db:migrate` against the database.

## Environment variables

| Variable | Where | What it is |
| --- | --- | --- |
| `DATABASE_URL` | Vercel (Production and Preview), `.env.local` | Supabase transaction pooler URI, port 6543 |
| `DATABASE_URL_DIRECT` | `.env.local` only, optional | Session/direct URI (port 5432) for migrations; falls back to `DATABASE_URL` |
| `CRON_SECRET` | Vercel | Random string; Vercel Cron sends it to `/api/refresh` |
| `ADMIN_SECRET` | Vercel, and with whoever logs values | Random string for `/api/admin/*` |

Generate secrets with `openssl rand -hex 32`. See [.env.example](.env.example). Never commit real values.

## Deploy

1. Import the repo on Vercel (or run `npx vercel`).
2. Add `DATABASE_URL`, `CRON_SECRET` and `ADMIN_SECRET` under **Settings > Environment Variables**, then redeploy.
3. The cron jobs in `vercel.json` register on the next production deploy; check them under **Settings > Cron Jobs**, where you can also run one by hand.

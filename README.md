# Student Monetary Policy Committee (SMPC) — Website

The website of NISM's Student Monetary Policy Committee, a student-run simulation of the Reserve Bank of India's Monetary Policy Committee.

**Stack:** Next.js 16 (App Router) · React 19 · Tailwind CSS v4 · TypeScript (strict) · ESLint flat config · Postgres on Supabase via Drizzle ORM · Vercel Cron.

The site is a server-rendered Next.js app, not a static export: the indicator board relies on API routes (`/api/indicators`, `/api/history/[id]`, `/api/refresh`, `/api/admin/indicators/[id]`) backed by a Postgres database.

## Run locally

Requires Node.js 22.12 or newer (CI uses Node 24).

### 1. Quick start, no database

```bash
npm ci
npm run dev
```

Open http://localhost:3000. Without `DATABASE_URL` the site serves its bundled content read-only, which is enough for working on the public pages. `/admin` needs a database.

### 2. With a local Postgres (recommended before deploying)

Start Postgres, for example with Docker:

```bash
docker run -d --name smpc-db -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=smpc -p 5432:5432 postgres:17
```

Create `.env.local` (it is git-ignored):

```bash
DATABASE_URL=postgres://postgres:postgres@localhost:5432/smpc
ADMIN_SECRET=local-admin
ADMIN_ID=admin
ADMIN_PASSWORD=local-password
CRON_SECRET=local-cron
```

Then create the tables, load the content and start the site:

```bash
npm run db:migrate
npm run db:seed
npm run dev
```

Sign in at http://localhost:3000/admin with the ID and password above. To try the script API:

```bash
curl -X POST http://localhost:3000/api/admin/indicators/cpi \
  -H "Authorization: Bearer local-admin" -H "Content-Type: application/json" \
  -d '{"value": "5.10", "asOf": "Nov 2026 print, MoSPI", "note": "Test value"}'
curl -X POST -H "Authorization: Bearer local-admin" http://localhost:3000/api/refresh
```

### 3. Against the Supabase project

Put the Supabase **Transaction pooler** URI (port 6543, with the database password filled in) in `.env.local` as `DATABASE_URL`, and the **Session pooler** or direct URI (port 5432) as `DATABASE_URL_DIRECT` for migrations. The Supabase project is already migrated and seeded, so `npm run dev` is all you need. See [Database](#database).

### Production build locally

```bash
npm run build && npm run start
```

## Tests

| Command | What it runs |
| --- | --- |
| `npm test` | Vitest unit tests in `tests/unit` (data, fetchers, auth, API route handlers, SEO routes). Database tests in `tests/db` run too when `TEST_DATABASE_URL` is set |
| `npm run test:e2e` | Playwright smoke tests in `tests/e2e` against a production build, on a desktop and a phone viewport, including axe accessibility checks in light and dark mode. The admin tests write data, so they run only when the shell's `DATABASE_URL` is a migrated and seeded database on localhost. Run `npm run build` first |

```bash
# database tests: point at a migrated, disposable database (never production)
TEST_DATABASE_URL=postgres://postgres:postgres@localhost:5432/smpc npm test

# end-to-end: first time only, download the browser
npx playwright install chromium
npm run build && npm run test:e2e
```

CI (`.github/workflows/ci.yml`) runs lint, typecheck, unit and database tests in one job, and build plus end-to-end tests in another, each against a throwaway Postgres service.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm run lint` | ESLint (flat config in `eslint.config.mjs`) |
| `npm run typecheck` | Generate Next.js route types, then `tsc --noEmit` |
| `npm test` | Unit tests (Vitest) |
| `npm run test:e2e` | End-to-end tests (Playwright) against a production build |
| `npm run check` | Lint, typecheck, unit tests and build |
| `npm run db:generate` | Generate a SQL migration in `drizzle/` after editing `lib/db/schema.ts` |
| `npm run db:migrate` | Apply pending migrations to the database |
| `npm run db:seed` | Load the bundled history, founding batch and first meetings where missing (`-- --reset` reloads indicator history only, `-- --sql` prints its SQL) |
| `npm run admin:password` | Create an admin or reset a password |
| `npm run db:studio` | Browse the database with Drizzle Studio |

## Sections

1. **Hero**: title, mission, call to action.
2. **About**: mission, key responsibilities, meeting-cycle timeline.
3. **Committee**: member profile cards. The Governor and Deputy Governor have an expandable "Message to the Community".
4. **Faculty Advisor**.
5. **Live Policy Board (Flashcards)**: macroeconomic indicators with category filters. Click a card for its full change log.
6. **Meetings**: past and upcoming meetings. Each completed meeting has its own page at `/meetings/<number>` with the rationale, RBI comparison, data, votes, analysis and minutes, plus its own share image.
7. **Framework**: the 9-step meeting agenda (Opening → Resolution), in `components/Framework.tsx`. Every presenting role has its own step, so update it when the roles change.
8. **Newsletter**: an email sign-up form. See [Newsletter](#newsletter).

## Styling

- **Light and dark mode** follow the visitor's system setting, with a toggle in the header that is remembered per browser. Use the theme-aware colours from `app/globals.css` (`text-fg`, `text-fg-muted`, `bg-surface`, `bg-canvas`, `text-accent`, `border-fg/10`, ...) instead of fixed colours like `bg-white` or `text-ink-900`, so new UI works in both themes.
- **Images** go through `next/image`, which serves resized AVIF/WebP. Keep originals in `public/` around 1-2x their displayed size.
- **Intro video** comes as AV1 (3.3 MB) with an H.264 fallback (4.9 MB) and `preload="none"`, so it costs nothing until someone presses play.

## Admin area

Go to `/admin` on the site. It isn't linked from any page, listed in the sitemap, or open to search engines, and every admin page and action checks the sign-in on the server.

| Page | What you can do |
| --- | --- |
| Committee | Change roles for a session (February, April, June, August, October, December), edit members and photos, add a new batch of six, rename a batch |
| Indicators | Log a new value for any card, correct or delete a past entry. An override of an automatic card lasts until the next check finds a different value |
| Refresh status | See when each indicator was last fetched or entered, whether the last automatic fetch worked and why not, and which values look out of date. **Run refresh now** checks the automatic sources at once |
| Meetings | Add or edit a meeting, upload its minutes and other PDFs, record votes, data and the RBI comparison. Upcoming meetings can be deleted, completed ones can't |
| Subscribers | See who signed up for the newsletter, export the list as CSV, unsubscribe or erase someone |
| Activity | See who changed what and when, with the old and new values, plus every sign-in and failed attempt. Read only |
| Account | Change your password, which signs out your other browsers |

**Nothing about the committee is lost.** Adding a batch keeps the earlier ones, and each role change is saved as a new record tagged with its session, together with the role's text at that time. Members keep their display order whatever their roles. The public history is at `/committee`; a batch whose roles never changed shows a short note there instead of the roles table.

### First sign-in

1. Set `ADMIN_ID` and `ADMIN_PASSWORD` (at least 10 characters) where the site runs, and restart or redeploy.
2. Sign in at `/admin` with them. That creates the admin, storing only a scrypt hash of the password.
3. Change the password under **Account** if you like, then remove `ADMIN_PASSWORD` from the environment. Once an admin exists, both variables are ignored.

To reset a forgotten password or add another admin, run `ADMIN_ID=... ADMIN_PASSWORD=... npm run admin:password` with `DATABASE_URL` set.

Sign-ins last 12 hours.

### Security

- **Lockouts.** 5 failed sign-ins from one address lock that address for 15 minutes, and 10 lock it for an hour. 10 failures against one admin ID, from any address, lock that ID for 15 minutes, and 20 lock it for an hour. More than 100 failures in 15 minutes from anywhere pause sign-in. Counts are kept in the database for a day, so they hold across servers, and a successful sign-in clears them. The last two locks don't apply at an address where that admin signed in during the past 30 days, so a stranger can't lock the admin out on purpose.
- **Activity log.** Every admin change is saved in `admin_audit_log` in the same transaction as the change itself, so one can't happen without the other. Passwords and secrets are never logged, sign-in events include the IP address, and values logged by script appear as "API". New admin writes should call `recordAudit` (`lib/audit.ts`).
- **Requests from other sites** are refused: admin actions need the browser to confirm that they came from this site (`lib/same-origin.ts`), and the session cookie is `HttpOnly`, `Secure`, `SameSite=Lax` and bound to this exact host.
- **Security headers** are set in `lib/security-headers.ts`. The Content-Security-Policy lets the browser load things only from this site, plus Supabase Storage for admin uploads. **If you add an embed, analytics or anything else that the browser loads from another host, add that host there**, or it will be blocked.

### Uploads

Vercel's disk is read-only and its functions accept at most 4.5 MB per request, so uploads go from the browser straight to a private Supabase Storage bucket (`smpc-uploads`, created by the migrations) through a one-time signed link. The site serves them at `/uploads/...`. Photos are shrunk in the browser first, which also removes hidden location data. The limit is 20 MB per file.

Set `SUPABASE_URL` and `SUPABASE_SECRET_KEY` (Supabase **Project Settings > API Keys > Secret keys**). Without them, `npm run dev` saves uploads to `.uploads/`, and a production server turns uploads off.

## Newsletter

The site collects sign-ups but **doesn't send any email yet**. No email service is connected.

- A sign-up is stored in `newsletter_subscribers` as *pending*: the address, a random link key, and the dates it signed up, was confirmed and left. Nothing else about the person is kept.
- Each subscriber has a private page, `/newsletter/<token>`, with **Confirm** and **Unsubscribe** buttons. The CSV export has it as `manage_link`. Send it only to that person's own address, since anyone with the link can change the subscription.
- The form has a hidden field that catches bots, and allows 30 sign-ups an hour from one network (a class can share one) and 300 in total. For that, `newsletter_attempts` holds a keyed hash of the network address that changes daily. Rows older than an hour are removed at the next sign-up.
- To erase someone's data, use **Delete** under `/admin/subscribers`.

### Connecting an email service later

With Resend, for example (any provider works the same way):

1. Verify the sending domain with the provider, and set its API key (`RESEND_API_KEY`) as a server-only environment variable.
2. In `subscribe()` in [lib/newsletter.ts](lib/newsletter.ts), return the stored row when it is pending, and email `manageLink(row)` to it from `subscribeAction`. Keep the form's reply the same for every address, and limit how often one address is emailed.
3. People who signed up before then are still pending. Email each of them their `manage_link` once.
4. Send issues only to rows that are *confirmed*, never pending or unsubscribed, and put each person's own `manage_link` in every issue. For the one-click unsubscribe button in Gmail and others, add a `POST` route that calls `unsubscribeByToken()` and name it in the `List-Unsubscribe` and `List-Unsubscribe-Post` headers.

## Share previews

Links to the site show a title, description and image on WhatsApp, LinkedIn, X and similar. A new public page needs two things: `export const metadata = pageMetadata({ title, description, path })` from [lib/seo.ts](lib/seo.ts), and an `opengraph-image.tsx` beside it that calls `shareCard()`. Add it to [app/sitemap.ts](app/sitemap.ts) too. Previews need the site's real address, so set `NEXT_PUBLIC_SITE_URL` when it has a custom domain.

## Editing the content in code

- **Role titles and descriptions**: [lib/roles.ts](lib/roles.ts). Changes apply to role changes saved afterwards. `NEW_BATCH_ROLE_KEYS` lists the six roles a new batch gets; existing batches keep the six they already have.
- **Faculty advisor**: [lib/advisor.ts](lib/advisor.ts).
- **Indicator cards**: [lib/indicators.ts](lib/indicators.ts) holds each card's metadata (label, category, source, cadence).
- [lib/members.ts](lib/members.ts), [lib/meetings.ts](lib/meetings.ts) and [data/history.json](data/history.json) are only the initial seed and the fallback without a database. Edit live content at `/admin`.

## Rate chart and resolutions archive

The home page and `/resolutions` chart each meeting's SMPC rate against the RBI's. The SMPC rate comes from the meeting record and the RBI rate from the Policy Repo Rate log ([lib/rate-comparison.ts](lib/rate-comparison.ts)). When logging an RBI decision by hand, write "As of" like `Dec 2026 RBI MPC (4 Dec)`, so it is matched to the right meeting. A meeting shows as pending until the RBI's decision is on record.

## Live data

### How it works

```
Vercel Cron (daily) ──► /api/refresh ──► fetchers ──► Postgres (indicator_entries, refresh_runs)
Members ──► /admin, /api/admin/indicators/<id> ─────► Postgres
Browser ──► /api/indicators, /api/history/<id> ◄──── Postgres
```

The board has 39 indicators under nine headings, defined in [lib/indicators.ts](lib/indicators.ts). Eight (`headlineIds`) are large cards at the top; the rest are compact rows under their heading. 35 are automatic and none needs an API key:

| Card | Source |
| --- | --- |
| Policy Repo Rate, CRR, SLR, 91-Day T-Bill, 10-Year G-Sec | RBI's Current Rates page; the 10-year yield is for the listed bond closest to ten years |
| LAF Net Position, Call Rate (WACR) | RBI's daily Money Market Operations release |
| FX Reserves, Bank Credit, Broad Money (M3) | RBI's Weekly Statistical Supplement extract, out on Fridays |
| RBI CPI and GDP Projections | The MPC's resolution, after each meeting |
| Gross NPA Ratio | RBI Governor's Statement, when it quotes the ratio |
| Corporate Sales Growth, Current Account Balance | RBI's quarterly releases on the private corporate sector and the Balance of Payments |
| Household Inflation Expectations | RBI's survey, released with each MPC decision (one-year-ahead median) |
| Headline CPI, Food, Fuel, IIP, Real GDP | MoSPI eSankhyiki API (`api.mospi.gov.in`) |
| Core CPI | Computed from MoSPI's indices and weights: no food and beverages, household fuel, or petrol and diesel. It matches the figure RBI quotes for October 2026 (4.5%) |
| Net FPI Flows | NSDL's yearly report: the last full month, all segments |
| Merchandise Trade Deficit | Commerce Ministry's monthly release on PIB |
| Kharif Sowing Area | Agriculture Ministry's weekly report on PIB, July to October only |
| IMD Monsoon Forecast | IMD's forecasts on PIB, April to June only |
| IMF India GDP Growth Forecast | IMF data API (`api.imf.org`), current fiscal year |
| USD/INR, US Dollar Index | ECB reference rates via Frankfurter; the index is computed with ICE's formula |
| US 10-Year Yield | US Treasury, daily par yield curve |
| Fed Funds Rate | New York Fed, effective rate (EFFR) |
| Brent | FRED series `DCOILBRENTEU`. FRED drops connections from Vercel; set `FRED_API_KEY` to use its API instead |
| Real Policy Rate, WACR - Repo Spread, Term Spread | Computed from the other cards at the end of each run ([lib/computed-indicators.ts](lib/computed-indicators.ts)) |

RBI relaunched `www.rbi.org.in` on 1 January 2027 (India time) and its old `/Scripts/...` addresses stopped working. The RBI fetchers read the data that each page of the new site carries for its own use ([lib/rbi-site.ts](lib/rbi-site.ts)). When a page comes without its list, they ask `services.rbi.org.in`, where the site itself gets the data. If that is down too, the RBI cards keep their last values until a later refresh.

How a run copes with trouble:

- **One failure stays one failure.** Each card is fetched on its own. If its source can't be reached, the number isn't there or it is outside a plausible range, that card keeps its last value.
- **Retries.** A timeout, network error or HTTP 408, 429 or 5xx answer is tried again after 1 second and then 4 seconds. MoSPI's gateway refuses about half of all GDP requests with an HTML 400 page, so those get up to eight quick attempts. The number of attempts is saved with the run. See [lib/source-client.ts](lib/source-client.ts), which also fetches each page once per run and sends a site at most three requests at a time.
- **Time.** A run usually takes under a minute. A card gets at most two minutes, and the server allows a run three (`maxDuration`), which Vercel permits on every plan with Fluid compute, the default for new projects.
- **RBI releases.** The newest release of each kind is found with RBI's own search, so it doesn't matter when the month began. A release that can't be parsed is passed over for the one before it.
- **Out of season.** The sowing and monsoon cards aren't touched outside their months, so the last figure or a later one logged by hand stays.

[vercel.json](vercel.json) schedules `/api/refresh` twice a day: 01:30 UTC (07:00 IST, after the US Treasury posts the previous day's yield) and 15:30 UTC (21:00 IST, after the ECB fixing). Each run appends a row only when a value changed; otherwise it stamps the latest row with the check time. These are two separate daily jobs, so they work on Vercel's Hobby plan, which allows each job to run once a day and may fire it any time within the scheduled hour.

The other 4 cards are logged by committee members:

| Card | Why it is manual |
| --- | --- |
| Manufacturing PMI | Licensed S&P Global data |
| Corporate Operating Profit Growth | RBI's release gives it only by sector; the total is in its database, which has no public feed |
| Reservoir Live Storage | Weekly PDF bulletins, behind a site that refuses automated requests |
| India VIX | NSE has no open feed for it, and the free alternatives are unofficial |

A card has no value until its first refresh or manual entry.

The browser re-reads `/api/indicators` every 5 minutes and when the tab regains focus, and highlights any card whose value moved.

Public pages, `/api/indicators` and `/api/history/<id>` are served from the Next.js cache, so visitors don't wait for the database. Saving in `/admin`, the cron job and the bearer-token API all call `refreshPublicSite()` (`lib/public-cache.ts`), so changes show on the next visit; any new code that writes public data must call it too. Edits made directly in the database show within about five minutes.

To add a feed, add a `FetcherTag` and set `fetcher` on the card in `lib/indicators.ts`, then handle the tag in `runFetcher` in `lib/fetchers.ts`, or add it to `officialFetchers` in `lib/official-fetchers.ts`. Request pages through the `SourceReader` it is given, which adds the retries. A fetcher should throw an error with a readable message when it can't get a value, because `/admin/refresh` shows that message.

### Checking that refreshes work

Every run, from the schedule, a script or the admin button, adds a row to the `refresh_runs` table with its start and end time and each source's result or error ([lib/refresh.ts](lib/refresh.ts)). `/admin/refresh` shows the last 10 runs and warns when:

- an automatic card has had no successful fetch for over 36 hours, even if someone has overridden its value by hand
- a manual card has had no new entry for longer than its publishing cadence allows, for example 10 days for weekly data or 45 for monthly

The limits are in [lib/refresh-status.ts](lib/refresh-status.ts). A run marked "Did not finish" was cut off by the server.

### Logging a manual value from a script

People use `/admin`. Scripts can use the API: `POST /api/admin/indicators/<id>` with `Authorization: Bearer $ADMIN_SECRET`:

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

Use **Run refresh now** at `/admin/refresh`, or from a script:

```bash
curl -X POST -H "Authorization: Bearer $ADMIN_SECRET" https://<your-site>/api/refresh
```

`/api/refresh` accepts `CRON_SECRET` or `ADMIN_SECRET`; `/api/admin/*` accepts only `ADMIN_SECRET`. With no secrets set, both work in development and return 401 in production.

## Database

The schema lives in [lib/db/schema.ts](lib/db/schema.ts) and its SQL migrations in [drizzle/](drizzle). Row Level Security is on with no policies, so Supabase's public Data API can't read or write the tables; the app connects as the database owner through `DATABASE_URL`.

### Setting up a new database

1. Create a Supabase project (the Mumbai region, `ap-south-1`, is closest to users).
2. In **Project Settings > Database > Connection string**, copy the **Transaction pooler** URI (port 6543) and put your database password in it.
3. Put it in `.env.local` as `DATABASE_URL`, then run:

   ```bash
   npm run db:migrate
   npm run db:seed
   ```

   If you can't run commands locally, paste the files in `drizzle/` in order, then the output of `npm run db:seed -- --sql`, into the Supabase SQL editor instead. Batches and meetings then need `npm run db:seed` from a machine that can connect.

### Changing the schema

Edit `lib/db/schema.ts`, run `npm run db:generate`, commit the new file in `drizzle/`, and run `npm run db:migrate` against the database **before** deploying code that needs it.

## Backups

**What Supabase does.** On the Free plan, Supabase doesn't promise any backups and recommends exporting your own. The Pro plan keeps daily backups for 7 days, Team for 14, and point-in-time recovery is a paid add-on. None of them include files in Storage (member photos and uploaded PDFs), and deleting the project deletes its backups too. See [Supabase's backup docs](https://supabase.com/docs/guides/platform/backups). So the site keeps its own copy elsewhere.

**What this repo does.** The [Backup workflow](.github/workflows/backup.yml) runs every night at about 02:10 IST. It saves the batches, members, roles, sessions, meetings, indicator values, activity log and newsletter subscribers, and the uploaded files if the Storage secrets are set. The result is one encrypted file, kept for 90 days as an artifact of the workflow run. Admin accounts are left out, so a backup never holds password hashes.

### Turning it on

Add these under the GitHub repository's **Settings > Secrets and variables > Actions**. Until the first two exist, the workflow only shows a warning.

| Secret | Value |
| --- | --- |
| `BACKUP_DATABASE_URL` | Supabase **Session pooler** URI, port 5432, with the password filled in. The transaction pooler (6543) doesn't work with `pg_dump`, and GitHub can't reach the direct URI without Supabase's IPv4 add-on |
| `BACKUP_PASSPHRASE` | Output of `openssl rand -base64 32`. **Also keep it in a password manager**: without it, no backup can be opened, by anyone |
| `SUPABASE_URL`, `SUPABASE_SECRET_KEY` | Optional, the same values as on Vercel. Needed to include photos and PDFs |

Then open **Actions > Backup > Run workflow** once and check that it is green and lists the row counts.

This repository is public, so anyone signed in to GitHub can download the artifact. That is why it is encrypted and the passphrase must be long and random. GitHub also turns off scheduled workflows after 60 days without a commit in a public repository and emails about it; press **Enable workflow** on the same page to turn it back on.

### Backing up by hand

Do this before a risky change. It needs `gpg` and Postgres 17 client tools (on Windows, use Git Bash or WSL):

```bash
BACKUP_DATABASE_URL='...' BACKUP_PASSPHRASE='...' scripts/backup.sh   # writes to backups/, which git ignores
```

### Restoring

1. Download `smpc-backup` from the newest green run under **Actions > Backup** and unzip it to get the `.tar.gz.gpg` file.
2. Decide where to restore:
   - **The project is gone or broken:** create a new Supabase project, put its URI in `.env.local` and run `npm run db:migrate`. Skip `db:seed`.
   - **Data in the live project was damaged:** first [back up its current state by hand](#backing-up-by-hand), so nothing entered since is lost. Restoring replaces everything in the tables listed above.
3. Restore. It either finishes completely or changes nothing:

   ```bash
   export RESTORE_DATABASE_URL='<session pooler URI, port 5432>' BACKUP_PASSPHRASE='...'
   export SUPABASE_URL='...' SUPABASE_SECRET_KEY='...'      # only to put photos and PDFs back
   scripts/restore.sh smpc-....tar.gz.gpg                   # into an empty, migrated database
   scripts/restore.sh smpc-....tar.gz.gpg --replace         # over existing data
   ```

4. In a new project, create the admin account again with `ADMIN_ID=... ADMIN_PASSWORD=... npm run admin:password`, and update `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_SECRET_KEY` on Vercel, then redeploy.
5. Check the home page, `/committee` and `/admin/activity`.

To undo a single edit you don't need a backup: **Admin > Activity** shows the old values. Try a restore into a local database once a term, so you know it works before you need it.

A new table must be added to the lists in `scripts/backup.sh` and `scripts/restore.sh`; a test fails until it is.

## Environment variables

| Variable | Where | What it is |
| --- | --- | --- |
| `DATABASE_URL` | Vercel (Production and Preview), `.env.local` | Supabase transaction pooler URI, port 6543 |
| `DATABASE_URL_DIRECT` | `.env.local` only, optional | Session/direct URI (port 5432) for migrations; falls back to `DATABASE_URL` |
| `CRON_SECRET` | Vercel | Random string; Vercel Cron sends it to `/api/refresh` |
| `ADMIN_SECRET` | Vercel, and with whoever logs values | Random string for `/api/admin/*` |
| `SUPABASE_URL` | Vercel | Project URL, `https://<ref>.supabase.co`, for photo and PDF uploads |
| `SUPABASE_SECRET_KEY` | Vercel | Supabase secret key, for photo and PDF uploads. Server only |
| `FRED_API_KEY` | Vercel, optional | Free key from [FRED](https://fred.stlouisfed.org/docs/api/api_key.html), for the Brent card |
| `ADMIN_ID`, `ADMIN_PASSWORD` | Vercel, until the first sign-in | Create the first `/admin` account |
| `NEXT_PUBLIC_SITE_URL` | Vercel, optional | Public URL for canonical links, sitemap and share images; defaults to the Vercel production domain |
| `TEST_DATABASE_URL` | Local or CI only, optional | Disposable database for the database tests |

Generate secrets with `openssl rand -hex 32`. See [.env.example](.env.example). Never commit real values.

If the database password contains characters such as `@`, `#`, `/` or `%`, percent-encode them in the URL (for example `@` becomes `%40`), or the connection fails.

A production server that starts without `DATABASE_URL`, `CRON_SECRET`, `ADMIN_SECRET` or the two `SUPABASE_` variables still runs, but logs an `[env] ... is not set` warning naming what won't work.

## Deploy

1. Import the repo on Vercel (or run `npx vercel`).
2. Add `DATABASE_URL`, `CRON_SECRET`, `ADMIN_SECRET`, `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `ADMIN_ID` and `ADMIN_PASSWORD` under **Settings > Environment Variables**, then redeploy.
3. The cron jobs in `vercel.json` register on the next production deploy; check them under **Settings > Cron Jobs**, where you can also run one by hand.

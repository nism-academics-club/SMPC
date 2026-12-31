const REQUIRED_IN_PRODUCTION = {
  DATABASE_URL: "the site shows the bundled data/history.json, and new values can't be saved",
  CRON_SECRET: "Vercel Cron can't call /api/refresh, so the automatic cards stop updating",
  ADMIN_SECRET: "/api/admin/* rejects every request, so scripts can't log values",
  SUPABASE_URL: "photos and PDFs can't be uploaded in /admin or shown on the site",
  SUPABASE_SECRET_KEY: "photos and PDFs can't be uploaded in /admin or shown on the site",
} as const;

/** One message per missing production variable: its name and what stops working. Never includes values. */
export function missingEnvWarnings(env: Record<string, string | undefined> = process.env): string[] {
  return Object.entries(REQUIRED_IN_PRODUCTION)
    .filter(([name]) => !env[name])
    .map(([name, effect]) => `[env] ${name} is not set: ${effect}. See .env.example.`);
}

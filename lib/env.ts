const REQUIRED_IN_PRODUCTION = {
  DATABASE_URL: "the site shows the bundled data/history.json, and new values can't be saved",
  CRON_SECRET: "Vercel Cron can't call /api/refresh, so the automatic cards stop updating",
  ADMIN_SECRET: "/api/admin/* rejects every request, so members can't log values",
} as const;

/** One message per missing production variable: its name and what stops working. Never includes values. */
export function missingEnvWarnings(env: Record<string, string | undefined> = process.env): string[] {
  return Object.entries(REQUIRED_IN_PRODUCTION)
    .filter(([name]) => !env[name])
    .map(([name, effect]) => `[env] ${name} is not set: ${effect}. See .env.example.`);
}

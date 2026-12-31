import { describe, expect, it } from "vitest";
import { missingEnvWarnings } from "@/lib/env";

const complete = { DATABASE_URL: "postgres://db", CRON_SECRET: "cron", ADMIN_SECRET: "admin", SUPABASE_URL: "https://x.supabase.co", SUPABASE_SECRET_KEY: "key" };

describe("missingEnvWarnings", () => {
  it("is empty when every required variable is set", () => {
    expect(missingEnvWarnings(complete)).toEqual([]);
  });

  it("names each missing or empty variable", () => {
    const warnings = missingEnvWarnings({ ...complete, DATABASE_URL: "", CRON_SECRET: undefined });
    expect(warnings).toHaveLength(2);
    expect(warnings[0]).toContain("DATABASE_URL is not set");
    expect(warnings[1]).toContain("CRON_SECRET is not set");
  });
});

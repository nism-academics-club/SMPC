import { loadEnvConfig } from "@next/env";
import { defineConfig } from "drizzle-kit";
import { pgConnectionString } from "./lib/db/url";

// Read .env.local the same way `next dev` does.
loadEnvConfig(process.cwd());

export default defineConfig({
  dialect: "postgresql",
  schema: "./lib/db/schema.ts",
  out: "./drizzle",
  dbCredentials: {
    // Migrations need a session connection: use the direct URL (port 5432)
    // when you have one, otherwise the runtime DATABASE_URL.
    url: pgConnectionString(process.env.DATABASE_URL_DIRECT || process.env.DATABASE_URL || ""),
  },
});

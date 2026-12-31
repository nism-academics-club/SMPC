/**
 * Creates an admin, or resets a forgotten password:
 *
 *   ADMIN_ID=... ADMIN_PASSWORD=... npm run admin:password
 *
 * Both can also come from .env.local. Signs that admin out everywhere.
 */
import nextEnv from "@next/env";
import path from "node:path";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { setPassword } from "../lib/admin-auth";
import { recordAudit } from "../lib/audit";
import * as schema from "../lib/db/schema";
import { pgConnectionString } from "../lib/db/url";

nextEnv.loadEnvConfig(path.join(import.meta.dirname, ".."));

const url = process.env.DATABASE_URL_DIRECT || process.env.DATABASE_URL;
const { ADMIN_ID, ADMIN_PASSWORD } = process.env;
if (!url || !ADMIN_ID || !ADMIN_PASSWORD) {
  console.error("Set DATABASE_URL, ADMIN_ID and ADMIN_PASSWORD first.");
  process.exit(1);
}

const client = new Pool({ connectionString: pgConnectionString(url), max: 1 });
const db = drizzle(client, { schema });
try {
  await setPassword(ADMIN_ID, ADMIN_PASSWORD, db);
  const [user] = await db.select().from(schema.adminUsers).where(eq(schema.adminUsers.loginId, ADMIN_ID));
  await db.delete(schema.adminSessions).where(eq(schema.adminSessions.userId, user!.id));
  await recordAudit(db, {
    actor: "script",
    action: "admin.password",
    summary: `Set the password of ${ADMIN_ID} with npm run admin:password`,
  });
  console.log("Password saved.");
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
} finally {
  await client.end();
}

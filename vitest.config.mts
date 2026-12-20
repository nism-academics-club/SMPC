import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    environment: "node",
    include: ["tests/unit/**/*.test.ts", "tests/db/**/*.test.ts"],
    // The database tests share one Postgres database, so files run one at a time.
    fileParallelism: false,
    // Unit tests always use the read-only data/history.json fallback; the
    // database tests opt in with TEST_DATABASE_URL.
    env: { DATABASE_URL: "" },
  },
});

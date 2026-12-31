import { revalidatePath } from "next/cache";

/**
 * Public pages and the public GET APIs are served from Next.js's cache, not the
 * database. Call this after every write that changes what they show; the next
 * visit then rebuilds them. Each also rebuilds itself every five minutes
 * (`revalidate = 300`), which covers edits made directly in the database.
 */
export function refreshPublicSite(): void {
  revalidatePath("/", "layout");
}

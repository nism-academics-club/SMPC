/**
 * Prepares a Postgres URL for the `pg` driver. `pg` reads `sslmode=require` as
 * "also verify the certificate", which fails with Supabase's own certificate
 * authority. This flag restores the standard meaning: encrypt, don't verify.
 */
export function pgConnectionString(url: string): string {
  if (!/[?&]sslmode=/.test(url) || /[?&]uselibpqcompat=/.test(url)) return url;
  return `${url}&uselibpqcompat=true`;
}

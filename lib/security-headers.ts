/**
 * Security headers. next.config.ts sends the common ones and the public
 * policy; proxy.ts sends the stricter admin policy.
 *
 * When a page needs something from another host (a script, an image, a fetch
 * from the browser), add that host to the matching line below, or browsers
 * block it. Fetches made on the server aren't affected.
 */
const isDev = () => process.env.NODE_ENV === "development";

function policy(directives: Record<string, string[]>): string {
  return Object.entries(directives)
    .map(([name, sources]) => `${name} ${sources.join(" ")}`)
    .join("; ");
}

function csp({ scripts, connect = [], ancestors }: { scripts: string[]; connect?: string[]; ancestors: string }): string {
  return policy({
    "default-src": ["'self'"],
    // React's development build uses eval for error messages.
    "script-src": ["'self'", ...scripts, ...(isDev() ? ["'unsafe-eval'"] : [])],
    // next/image and next/font write inline styles.
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:"],
    "font-src": ["'self'"],
    "connect-src": ["'self'", ...connect, ...(isDev() ? ["ws:"] : [])],
    // The confetti animation runs in a worker made from a blob.
    "worker-src": ["'self'", "blob:"],
    // Meeting pages show their minutes in a frame.
    "frame-src": ["'self'"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": [ancestors],
  });
}

/**
 * Public pages are prerendered and cached, so they can't carry a fresh nonce,
 * and Next.js puts inline scripts in them. Inline scripts therefore stay allowed.
 */
export function publicCsp(): string {
  return csp({ scripts: ["'unsafe-inline'"], ancestors: "'self'" });
}

/**
 * Admin pages render on every request, so only scripts with this request's
 * nonce run. The theme script is allowed by its hash. Photos and PDFs go
 * straight from the browser to Supabase Storage.
 */
export function adminCsp(nonce: string, themeHash: string, supabaseUrl = process.env.SUPABASE_URL): string {
  const storage = supabaseUrl && URL.canParse(supabaseUrl) ? [new URL(supabaseUrl).origin] : [];
  return csp({ scripts: [`'nonce-${nonce}'`, `'sha256-${themeHash}'`], connect: storage, ancestors: "'none'" });
}

/** PDFs and photos: only this site may frame them. A fuller policy breaks some built-in PDF viewers. */
export const fileCsp = "frame-ancestors 'self'";

export function commonHeaders(): Array<{ key: string; value: string }> {
  return [
    { key: "X-Content-Type-Options", value: "nosniff" },
    // For browsers that don't know frame-ancestors.
    { key: "X-Frame-Options", value: "SAMEORIGIN" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
    // Two years. Subdomains are left out because the site may share a domain with others.
    ...(isDev() ? [] : [{ key: "Strict-Transport-Security", value: "max-age=63072000" }]),
  ];
}

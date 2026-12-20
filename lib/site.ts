/** Site-wide constants used for metadata, the sitemap and share images. */
export const site = {
  name: "Student Monetary Policy Committee (SMPC)",
  shortName: "SMPC",
  description:
    "A student-led simulation of the Reserve Bank of India's Monetary Policy Committee at NISM: analysing macroeconomic data, debating policy, and publishing monetary policy resolutions.",
  locale: "en_IN",
};

/**
 * Absolute base URL of the site. Set NEXT_PUBLIC_SITE_URL once the site has a
 * custom domain; on Vercel the production domain is used automatically.
 */
export function siteUrl(): URL {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL;
  if (explicit) return new URL(explicit);
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (vercel) return new URL(`https://${vercel}`);
  return new URL(`http://localhost:${process.env.PORT ?? 3000}`);
}

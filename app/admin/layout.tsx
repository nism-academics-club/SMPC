import type { Metadata } from "next";

// Not linked from the site, listed in the sitemap or named in robots.txt;
// this keeps it out of search results if someone shares the address.
export const metadata: Metadata = {
  title: "Admin",
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return children;
}

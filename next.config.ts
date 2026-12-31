import type { NextConfig } from "next";
import { commonHeaders, fileCsp, publicCsp } from "./lib/security-headers";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  images: {
    formats: ["image/avif", "image/webp"],
    qualities: [60, 75],
  },
  // Old document links that were shared before the files were renamed.
  async redirects() {
    return [
      {
        source: "/documents/combined_October_Resolution.pdf",
        destination: "/documents/SMPC_Combined_October_2026_Decision.pdf",
        permanent: true,
      },
      {
        source: "/documents/SMPC_Official_document_June_2026(1).pdf",
        destination: "/documents/SMPC_Official_Document_June_2026.pdf",
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      { source: "/:path*", headers: commonHeaders() },
      // /admin gets a stricter policy from proxy.ts. Where two rules match, the later one wins.
      { source: "/((?!admin(?:/|$)).*)", headers: [{ key: "Content-Security-Policy", value: publicCsp() }] },
      { source: "/(documents|uploads)/:path*", headers: [{ key: "Content-Security-Policy", value: fileCsp }] },
      {
        source: "/(intro|members|hero|documents)/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" }],
      },
    ];
  },
};

export default nextConfig;

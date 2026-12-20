import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  images: {
    formats: ["image/avif", "image/webp"],
    qualities: [75, 85],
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
      {
        source: "/(intro|members|hero|documents)/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" }],
      },
    ];
  },
};

export default nextConfig;

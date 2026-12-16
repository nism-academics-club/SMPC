import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Student Monetary Policy Committee (SMPC)",
  description:
    "A student-led simulation of the Reserve Bank of India's Monetary Policy Committee: analysing macroeconomic data, debating policy, and publishing monetary policy resolutions.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="font-sans">{children}</body>
    </html>
  );
}

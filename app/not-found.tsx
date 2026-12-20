import Link from "next/link";
import { Nav } from "@/components/Nav";

export default function NotFound() {
  return (
    <>
      <Nav solid />
      <main id="main" className="flex min-h-screen items-center justify-center bg-canvas px-6">
        <div className="text-center">
          <p className="text-sm font-semibold uppercase tracking-widest text-accent">404</p>
          <h1 className="mt-3 font-display text-4xl text-fg">Page not found</h1>
          <p className="mt-3 text-fg-muted/80">That page doesn&apos;t exist, or it has moved.</p>
          <Link href="/" className="mt-8 inline-block rounded-full bg-accent px-5 py-2.5 text-sm font-semibold text-surface hover:bg-accent-strong">
            Back to the SMPC home page
          </Link>
        </div>
      </main>
    </>
  );
}

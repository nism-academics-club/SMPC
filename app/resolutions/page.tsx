import Link from "next/link";
import { Footer } from "@/components/Footer";
import { JsonLd } from "@/components/JsonLd";
import { Nav } from "@/components/Nav";
import { RateChart } from "@/components/RateChart";
import { ResolutionsArchive } from "@/components/ResolutionsArchive";
import { getMeetings } from "@/lib/meeting-store";
import { compareRates, getRepoRateEntries } from "@/lib/rate-comparison";
import { toResolutions } from "@/lib/resolutions";
import { breadcrumbLd, pageMetadata } from "@/lib/seo";

export const revalidate = 300;

const title = "Resolutions archive";
const description =
  "Every resolution of NISM's Student Monetary Policy Committee: decision, repo rate, vote, stance and minutes, compared with the RBI MPC.";

export const metadata = pageMetadata({ title, description, path: "/resolutions" });

export default async function ResolutionsPage() {
  const [meetings, repoRates] = await Promise.all([getMeetings(), getRepoRateEntries()]);
  return (
    <>
      <Nav solid />
      <main id="main" className="min-h-screen bg-canvas pt-20">
        <div className="mx-auto max-w-7xl px-5 pb-20 pt-8 md:px-6 md:pt-12">
          <nav aria-label="Breadcrumb" className="text-sm text-fg-muted/75">
            <Link href="/#meetings" className="hover:text-accent">← Meeting records</Link>
          </nav>
          <h1 className="mt-6 font-display text-3xl leading-tight text-fg md:text-5xl">Resolutions archive</h1>
          <p className="mt-4 max-w-2xl text-fg-muted/80">
            Every resolution the committee has passed, and how each rate decision compares with the actual RBI MPC.
          </p>
          <section aria-label="Rate decisions" className="mt-10">
            <h2 className="sr-only">Rate decisions</h2>
            <RateChart points={compareRates(meetings, repoRates)} />
          </section>
          <section aria-labelledby="all-resolutions" className="mt-14">
            <h2 id="all-resolutions" className="mb-5 font-display text-2xl text-fg">All resolutions</h2>
            <ResolutionsArchive resolutions={toResolutions(meetings)} />
          </section>
        </div>
      </main>
      <Footer />
      <JsonLd data={[breadcrumbLd([{ name: title, path: "/resolutions" }])]} />
    </>
  );
}

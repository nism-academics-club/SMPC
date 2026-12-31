import { About } from "@/components/About";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { FacultyAdvisor } from "@/components/FacultyAdvisor";
import { Flashcards } from "@/components/Flashcards";
import { Footer } from "@/components/Footer";
import { Framework } from "@/components/Framework";
import { Hero } from "@/components/Hero";
import { JsonLd } from "@/components/JsonLd";
import { Meetings } from "@/components/Meetings";
import { Members } from "@/components/Members";
import { Nav } from "@/components/Nav";
import { Newsletter } from "@/components/Newsletter";
import { getCurrentBatch } from "@/lib/committee";
import { getMeetings } from "@/lib/meeting-store";
import { latestMeeting } from "@/lib/meetings";
import { getIndicatorViews, type IndicatorView } from "@/lib/board";
import { compareRates, getRepoRateEntries } from "@/lib/rate-comparison";
import { organizationLd, pageMetadata, websiteLd } from "@/lib/seo";
import { site } from "@/lib/site";

// Rebuild the page (and its server-rendered indicator values) at most every
// five minutes; the board also refreshes itself in the browser.
export const revalidate = 300;

export const metadata = pageMetadata({ title: `${site.name} at NISM`, description: site.description, path: "/", absoluteTitle: true });

async function loadBoard(): Promise<IndicatorView[]> {
  try {
    return await getIndicatorViews();
  } catch (e) {
    // A database hiccup shouldn't take the page down: the board loads in the browser instead.
    console.error("[home] could not load indicators", e);
    return [];
  }
}

export default async function Page() {
  const [board, batch, meetings, repoRates] = await Promise.all([loadBoard(), getCurrentBatch(), getMeetings(), getRepoRateEntries()]);

  return (
    <>
      <Nav />
      <main id="main" className="min-h-screen">
        <Hero latest={latestMeeting(meetings)} />
        <About />
        {batch && <ErrorBoundary section="Members"><Members members={batch.members} /></ErrorBoundary>}
        <ErrorBoundary section="FacultyAdvisor"><FacultyAdvisor /></ErrorBoundary>
        <ErrorBoundary section="Flashcards"><Flashcards initial={board} /></ErrorBoundary>
        <ErrorBoundary section="Meetings"><Meetings meetings={meetings} rates={compareRates(meetings, repoRates)} /></ErrorBoundary>
        <Framework />
        <Newsletter />
      </main>
      <Footer />
      <JsonLd data={[organizationLd(), websiteLd()]} />
    </>
  );
}

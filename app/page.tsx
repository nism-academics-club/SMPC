import { About } from "@/components/About";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { FacultyAdvisor } from "@/components/FacultyAdvisor";
import { Flashcards } from "@/components/Flashcards";
import { Footer } from "@/components/Footer";
import { Framework } from "@/components/Framework";
import { Hero } from "@/components/Hero";
import { Meetings } from "@/components/Meetings";
import { Members } from "@/components/Members";
import { Nav } from "@/components/Nav";
import { getIndicatorViews, type IndicatorView } from "@/lib/board";
import { site, siteUrl } from "@/lib/site";

// Rebuild the page (and its server-rendered indicator values) at most every
// five minutes; the board also refreshes itself in the browser.
export const revalidate = 300;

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
  const board = await loadBoard();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: site.name,
    alternateName: site.shortName,
    description: site.description,
    url: siteUrl().href,
    parentOrganization: { "@type": "CollegeOrUniversity", name: "National Institute of Securities Markets", url: "https://www.nism.ac.in/" },
  };

  return (
    <>
      <Nav />
      <main id="main" className="min-h-screen">
        <Hero />
        <About />
        <ErrorBoundary section="Members"><Members /></ErrorBoundary>
        <ErrorBoundary section="FacultyAdvisor"><FacultyAdvisor /></ErrorBoundary>
        <ErrorBoundary section="Flashcards"><Flashcards initial={board} /></ErrorBoundary>
        <ErrorBoundary section="Meetings"><Meetings /></ErrorBoundary>
        <Framework />
      </main>
      <Footer />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
    </>
  );
}

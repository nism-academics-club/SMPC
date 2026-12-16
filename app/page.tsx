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

export default function Page() {
  return (
    <main className="min-h-screen">
      <Nav />
      <Hero />
      <About />
      <ErrorBoundary section="Members"><Members /></ErrorBoundary>
      <ErrorBoundary section="FacultyAdvisor"><FacultyAdvisor /></ErrorBoundary>
      <ErrorBoundary section="Flashcards"><Flashcards /></ErrorBoundary>
      <ErrorBoundary section="Meetings"><Meetings /></ErrorBoundary>
      <Framework />
      <Footer />
    </main>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Confetti } from "@/components/Confetti";
import { Footer } from "@/components/Footer";
import { DecisionBadge, RbiBadge } from "@/components/MeetingBadges";
import { MeetingRecord } from "@/components/MeetingRecord";
import { Nav } from "@/components/Nav";
import { getMeetings } from "@/lib/meeting-store";
import { adjacentMeetings, meetingPath, meetingSummary, parseMeetingNumber } from "@/lib/meetings";

// Known meetings are prerendered; ones added in the admin area render on first visit.
export const revalidate = 300;

async function findMeeting(raw: string) {
  const number = parseMeetingNumber(raw);
  const meetings = number ? await getMeetings() : [];
  return { meetings, meeting: meetings.find((m) => m.number === number) };
}

export async function generateStaticParams() {
  return (await getMeetings()).map((m) => ({ number: String(m.number) }));
}

export async function generateMetadata({ params }: PageProps<"/meetings/[number]">): Promise<Metadata> {
  const { number } = await params;
  const { meeting: m } = await findMeeting(number);
  if (!m) return {};
  const title = `Review No. ${m.number}, ${m.date}${m.decision ? `: ${m.decision} at ${m.rate}` : ""}`;
  const description = meetingSummary(m);
  return {
    title,
    description,
    alternates: { canonical: meetingPath(m) },
    openGraph: { type: "article", title, description, url: meetingPath(m) },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function MeetingPage({ params }: PageProps<"/meetings/[number]">) {
  const { number } = await params;
  const { meeting, meetings } = await findMeeting(number);
  if (!meeting) notFound();
  const { prev, next } = adjacentMeetings(meetings, meeting);

  return (
    <>
      <Nav solid />
      <main id="main" className="min-h-screen bg-canvas pt-20">
        {meeting.confetti && <Confetti />}
        <article className="mx-auto max-w-4xl px-5 pb-20 pt-8 md:px-6 md:pt-12">
          <nav aria-label="Breadcrumb" className="text-sm text-fg-muted/70">
            <ol className="flex flex-wrap items-center gap-1.5">
              <li>
                <Link href="/" className="hover:text-accent">Home</Link>
              </li>
              <li aria-hidden>/</li>
              <li>
                <Link href="/#meetings" className="hover:text-accent">Meeting records</Link>
              </li>
              <li aria-hidden>/</li>
              <li aria-current="page" className="text-fg-muted/90">Review No. {meeting.number}</li>
            </ol>
          </nav>

          <header className="mt-6 rounded-2xl border border-fg/10 bg-surface p-6 shadow-card md:p-8">
            <p className="text-xs font-semibold uppercase tracking-widest text-accent">
              SMPC Review No. {meeting.number}
            </p>
            <h1 className="mt-2 font-display text-3xl leading-tight text-fg md:text-5xl">{meeting.date}</h1>
            {meeting.decision ? (
              <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3 text-sm text-fg-muted/80">
                <DecisionBadge decision={meeting.decision} rate={meeting.rate} large />
                <span>
                  Stance: <strong className="font-medium text-fg">{meeting.stance}</strong>
                </span>
                <span>
                  Vote: <strong className="font-medium text-fg">{meeting.vote}</strong>
                  {meeting.voteSummary ? ` (${meeting.voteSummary})` : ""}
                </span>
                <RbiBadge meeting={meeting} />
              </div>
            ) : (
              <p className="mt-4 text-fg-muted/80">{meeting.next ?? "Scheduled."}</p>
            )}
          </header>

          <div className="mt-12">
            <MeetingRecord meeting={meeting} />
          </div>

          <nav aria-label="Other meetings" className="mt-16 grid gap-3 border-t border-fg/10 pt-8 sm:grid-cols-2">
            {prev ? (
              <Link
                href={meetingPath(prev)}
                className="rounded-xl border border-fg/10 bg-surface p-4 transition hover:border-accent/50"
              >
                <span className="text-xs text-fg-muted/70">← Previous</span>
                <span className="mt-1 block font-display text-lg text-fg">
                  Review No. {prev.number}, {prev.date}
                </span>
              </Link>
            ) : (
              <span />
            )}
            {next && (
              <Link
                href={meetingPath(next)}
                className="rounded-xl border border-fg/10 bg-surface p-4 text-right transition hover:border-accent/50"
              >
                <span className="text-xs text-fg-muted/70">Next →</span>
                <span className="mt-1 block font-display text-lg text-fg">
                  Review No. {next.number}, {next.date}
                </span>
              </Link>
            )}
          </nav>
        </article>
      </main>
      <Footer />
    </>
  );
}

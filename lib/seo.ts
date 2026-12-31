import type { Metadata } from "next";
import { meetingPath, meetingSummary, meetingTitle, type Meeting } from "./meetings";
import { site, siteUrl } from "./site";

type PageInfo = {
  title: string;
  description: string;
  /** Path of the page, such as "/committee". */
  path: string;
  type?: "website" | "article";
  /** Leave out the " | SMPC" ending. */
  absoluteTitle?: boolean;
};

/**
 * Title, description, canonical link and share preview of a public page.
 * Next.js replaces the layout's whole `openGraph` and `twitter` objects rather
 * than merging them, so each page has to state all of it. The share image comes
 * from an opengraph-image.tsx next to the page; every page needs its own.
 */
export function pageMetadata({ title, description, path, type = "website", absoluteTitle }: PageInfo): Metadata {
  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    alternates: { canonical: path },
    openGraph: { type, siteName: site.name, locale: site.locale, title, description, url: path },
    twitter: { card: "summary_large_image", title, description },
  };
}

const absolute = (path: string) => new URL(path, siteUrl()).href;
const organizationId = () => absolute("/#organization");

export function organizationLd() {
  return {
    "@type": "Organization",
    "@id": organizationId(),
    name: site.name,
    alternateName: site.shortName,
    description: site.description,
    url: absolute("/"),
    parentOrganization: { "@type": "CollegeOrUniversity", name: "National Institute of Securities Markets", url: "https://www.nism.ac.in/" },
  };
}

/** Search engines use this for the site name shown above results. */
export function websiteLd() {
  return {
    "@type": "WebSite",
    "@id": absolute("/#website"),
    name: site.name,
    alternateName: site.shortName,
    url: absolute("/"),
    inLanguage: "en-IN",
    publisher: { "@id": organizationId() },
  };
}

/** The trail from the home page down to the current page. */
export function breadcrumbLd(trail: { name: string; path: string }[]) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: [{ name: "Home", path: "/" }, ...trail].map((t, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: t.name,
      item: absolute(t.path),
    })),
  };
}

const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];

/** "5 October 2026" as "2026-10-05". Undefined for dates without a day, such as "June 2026". */
export function isoDate(date: string): string | undefined {
  const [, day, name, year] = /^(\d{1,2}) ([a-z]+) (\d{4})$/i.exec(date.trim()) ?? [];
  const month = MONTHS.indexOf(name?.toLowerCase() ?? "") + 1;
  if (!day || !month) return undefined;
  return `${year}-${String(month).padStart(2, "0")}-${day.padStart(2, "0")}`;
}

/** A completed meeting is an article by the committee; an upcoming one has only its breadcrumb. */
export function meetingLd(m: Meeting): object[] {
  const path = meetingPath(m);
  const breadcrumb = breadcrumbLd([{ name: `Review No. ${m.number}`, path }]);
  if (m.status !== "completed") return [breadcrumb];
  const article = {
    "@type": "Article",
    headline: meetingTitle(m),
    description: meetingSummary(m),
    url: absolute(path),
    mainEntityOfPage: absolute(path),
    image: absolute(`${path}/opengraph-image`),
    datePublished: isoDate(m.date),
    inLanguage: "en-IN",
    author: organizationLd(),
    publisher: { "@id": organizationId() },
  };
  return [article, breadcrumb];
}

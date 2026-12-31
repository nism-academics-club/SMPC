import type { SourceReader } from "./source-client";

/**
 * Reading RBI's website, relaunched on 1 January 2027. Every page carries the
 * JSON it was built from in a <script id="ng-state"> element, keyed by the API
 * address each part came from, so nothing has to be read off the layout.
 */

const RBI = "https://www.rbi.org.in";

type Json = Record<string, unknown>;

const isObject = (v: unknown): v is Json => typeof v === "object" && v !== null && !Array.isArray(v);
const objects = (v: unknown): Json[] => (Array.isArray(v) ? v.filter(isObject) : []);
const string = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** The body of the page's own API answer whose address contains `api`. */
function embedded(html: string, api: string): Json {
  const state = /<script\b[^>]*\bid="ng-state"[^>]*>([\s\S]*?)<\/script>/i.exec(html)?.[1];
  let answers: unknown;
  try {
    answers = JSON.parse(state ?? "");
  } catch {
    throw new Error("RBI's page has no data in it. The site may have changed.");
  }
  const answer = isObject(answers) && Object.entries(answers).find(([key]) => key.includes(api))?.[1];
  if (!isObject(answer) || !isObject(answer.body)) throw new Error(`RBI's page has no ${api} data. The site may have changed.`);
  return answer.body;
}

const sections = (body: Json) => objects(body.sections).map((s) => ({ widget: s.widget, data: isObject(s.data) ? s.data : {} }));

export type RbiDocument = { title: string; url: string };

/** The documents on one of RBI's listing pages, newest first. */
export async function listDocuments(http: SourceReader, path: string): Promise<RbiDocument[]> {
  const { items } = embedded(await http.text("RBI", `${RBI}${path}`), "/listing/items?");
  if (!Array.isArray(items)) throw new Error("RBI's list has no items. The site may have changed.");
  return objects(items)
    .map((i) => ({ title: string(i.title), slug: string(i.slug), date: string(i.date_iso), id: Number(i.nid) }))
    .filter((i) => i.title && i.slug)
    // Releases of one day come in any order, and after a weekend that is three days' reports.
    .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id)
    .map(({ title, slug }) => ({ title, url: `${RBI}/${slug}` }));
}

/** The text of a release or publication as HTML, under its title. */
export function documentHtml(page: string, url: string): string {
  const body = embedded(page, `/v1${url.slice(RBI.length)}?`);
  const text = sections(body).map(({ data }) => string(data.body) || string(data.description)).join("\n").trim();
  if (!text) throw new Error("RBI's release has no text on its page");
  return `<h1>${string(body.title)}</h1>${text}`;
}

export type CurrentRate = { label: string; value: string; asOf: string };

/** Every row on RBI's Current Rates page. */
export async function currentRates(http: SourceReader): Promise<CurrentRate[]> {
  const body = embedded(await http.text("RBI", `${RBI}/current-rates`), "/v1/current-rates?");
  return sections(body).flatMap(({ data }) => {
    const rates = isObject(data.rates) ? data.rates : {};
    const asOn = isObject(rates.asOn) ? string(rates.asOn.label) : "";
    return objects(rates.groups).flatMap((g) =>
      objects(g.rows).map((r) => ({ label: string(r.label), value: string(r.current), asOf: string(r.asOf) || asOn })),
    );
  });
}

import Link from "next/link";
import { notFound } from "next/navigation";
import { EntryRow, NewEntryForm } from "@/components/admin/EntryForms";
import { cardClass } from "@/components/admin/styles";
import { requireAdmin } from "@/lib/admin-session";
import { getHistory } from "@/lib/history";
import { indicators } from "@/lib/indicators";

export default async function IndicatorPage({ params }: PageProps<"/admin/indicators/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const indicator = indicators.find((i) => i.id === id);
  if (!indicator) notFound();
  const history = (await getHistory(id)).toReversed();
  return (
    <>
      <p><Link href="/admin/indicators" className="text-sm text-accent hover:underline">← Indicators</Link></p>
      <h1 className="font-display text-3xl text-fg">{indicator.label}</h1>
      <p className="text-sm text-fg-muted/85">
        Source:{" "}
        <a href={indicator.sourceUrl} target="_blank" rel="noreferrer" className="text-accent underline">{indicator.source}</a>
        . Usually logged by the {indicator.loggedBy} portfolio.
      </p>
      {indicator.fetcher && (
        <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:bg-amber-400/10 dark:text-amber-200">
          This card updates automatically. A value you save here shows until the next automatic check finds a different one.
        </p>
      )}
      <section className={cardClass}>
        <h2 className="mb-4 font-display text-xl text-fg">Log a new value</h2>
        <NewEntryForm indicatorId={id} unit={indicator.unit} />
      </section>
      <section className={cardClass}>
        <h2 className="font-display text-xl text-fg">Change log</h2>
        <p className="mt-1 text-sm text-fg-muted/85">Newest first. The top entry is what the site shows.</p>
        <ul className="divide-y divide-fg/10">
          {history.map((e, i) => <EntryRow key={e.entryId ?? i} indicatorId={id} entry={e} unit={indicator.unit} />)}
        </ul>
      </section>
    </>
  );
}

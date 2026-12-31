import Link from "next/link";
import { cardClass } from "@/components/admin/styles";
import { requireAdmin } from "@/lib/admin-session";
import { getIndicatorViews, type IndicatorView } from "@/lib/board";

function IndicatorList({ items }: { items: IndicatorView[] }) {
  return (
    <ul className="divide-y divide-fg/10">
      {items.map((i) => (
        <li key={i.id} className="relative flex flex-wrap items-baseline justify-between gap-x-4 py-3 hover:bg-fg/3">
          <Link href={`/admin/indicators/${i.id}`} className="font-medium text-fg after:absolute after:inset-0">{i.label}</Link>
          <span className="text-sm text-fg-muted/85">
            <strong className="font-semibold text-fg">{i.value}</strong> {i.unit}
            <span className="ml-3 text-xs">{i.asOf}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

export default async function IndicatorsPage() {
  await requireAdmin();
  const all = await getIndicatorViews();
  return (
    <>
      <h1 className="font-display text-3xl text-fg">Indicators</h1>
      <section className={cardClass}>
        <h2 className="font-display text-xl text-fg">Updated by hand</h2>
        <IndicatorList items={all.filter((i) => !i.fetcher)} />
      </section>
      <section className={cardClass}>
        <h2 className="font-display text-xl text-fg">Updated automatically</h2>
        <p className="mt-1 text-sm text-fg-muted/85">
          Refreshed twice a day. You can still override a value if a source is wrong.{" "}
          <Link href="/admin/refresh" className="text-accent underline">See the refresh status</Link>
        </p>
        <IndicatorList items={all.filter((i) => i.fetcher)} />
      </section>
    </>
  );
}

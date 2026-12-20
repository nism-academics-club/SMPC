import { getLatestAll } from "./history";
import { indicators, type Indicator, type IndicatorTrend } from "./indicators";

/** One card on the indicator board: its metadata plus the latest logged value. */
export type IndicatorView = Indicator & {
  value: string;
  change?: string;
  trend?: IndicatorTrend;
  asOf: string;
  note: string;
  lastFetchedAt?: string;
  historyCount: number;
};

/** Every card in display order, with the latest value of each. */
export async function getIndicatorViews(): Promise<IndicatorView[]> {
  const latest = await getLatestAll();
  return indicators.map((i) => {
    const summary = latest.get(i.id);
    const last = summary?.latest;
    return {
      ...i,
      value: last?.value ?? "N/A",
      change: last?.change,
      trend: last?.trend,
      asOf: last?.asOf ?? "No data yet",
      note: last?.note ?? i.description,
      lastFetchedAt: last?.fetchedAt,
      historyCount: summary?.count ?? 0,
    };
  });
}

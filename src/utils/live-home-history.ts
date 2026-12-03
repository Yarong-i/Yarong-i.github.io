import type { z } from 'astro/zod';
import { indexSchema, daySummary } from './live-trading';
import type { CumDay } from './live-cumulative';

export type IndexRow = z.infer<typeof indexSchema>['days'][number];
export type Summary = z.infer<typeof daySummary>;

// Never combine one version of a day's amounts with another version's fees.
export function historyDay(row: IndexRow, summary?: Summary | null): CumDay {
  const matched = summary?.date === row.date && summary.result === row.result &&
    summary.realizedPnl === row.realizedPnl && summary.buyAmount === row.buyAmount &&
    (row.sellAmount === undefined || summary.sellAmount === row.sellAmount) &&
    summary.heldAfter === row.heldAfter && summary.costConfirmed === row.costConfirmed;
  return {
    ...row, sellAmount: row.sellAmount ?? (matched ? summary.sellAmount : 0),
    inProgress: row.result === 'in_progress' || (!matched && row.sellAmount === undefined),
    costConfirmed: Boolean(matched && summary.costConfirmed),
    fee: matched ? summary.fee : null, tax: matched ? summary.tax : null,
  };
}

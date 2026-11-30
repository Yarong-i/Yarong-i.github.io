// Cumulative live performance after costs, from the public day records only (no allocation, no guessing).
//   net   = Σ (gross realized P&L of the shares sold that day − that day's fees and taxes)
//   basis = Σ purchase cost of the shares sold (sell amount − gross realized P&L)
//   pct   = net ÷ basis × 100   (cost-weighted over all sold shares; not a sum, mean or compound of daily returns,
//                                and not a return on the whole account)
// A day's fees/taxes come from that day's post-close report for the stocks traded that day. They belong only to sold
// shares when the strategy holds nothing at that day's close; while shares are carried, the buy fees of the unsold
// part are inside the day's figure and cannot be split from public data. So a value is "confirmed" only through the
// last day that closed flat with every day up to it cost-confirmed; nothing after that is added as 0 or skipped.

export type CumDay = {
  date: string;
  buyAmount: number; sellAmount: number; realizedPnl: number; heldAfter: number;
  costConfirmed: boolean; fee: number | null; tax: number | null;
  inProgress?: boolean;
};
export type Cum =
  | { state: 'waiting'; since: string | null; pendingFrom: string | null; why: string }
  | { state: 'confirmed'; since: string; through: string; net: number; gross: number; basis: number; fee: number; tax: number;
      pct: number | null; pendingFrom: string | null; why: string | null };

export function cumulative(days: CumDay[]): Cum {
  const list = [...days].sort((a, b) => a.date.localeCompare(b.date));
  const since = list[0]?.date ?? null;
  let gross = 0, basis = 0, fee = 0, tax = 0;
  let done: Extract<Cum, { state: 'confirmed' }> | null = null;
  let pendingFrom: string | null = null, why: string | null = null;
  for (const d of list) {
    const traded = d.buyAmount > 0 || d.sellAmount > 0;
    if (d.inProgress) { pendingFrom = d.date; why = '장중 · 마감 후 확정'; break; }
    if (traded && (!d.costConfirmed || d.fee === null || d.tax === null)) { pendingFrom = d.date; why = '비용 확인 중'; break; }
    if (traded) {
      gross += d.realizedPnl;
      if (d.sellAmount > 0) basis += d.sellAmount - d.realizedPnl;
      fee += d.fee ?? 0; tax += d.tax ?? 0;
    }
    if (d.heldAfter > 0) { pendingFrom ??= d.date; why = '보유분 청산 후 비용 확정'; continue; }
    // flat at this day's close: everything so far belongs to sold shares
    const net = gross - fee - tax;
    done = { state: 'confirmed', since: since!, through: d.date, net, gross, basis, fee, tax, pct: basis > 0 ? (net / basis) * 100 : null, pendingFrom: null, why: null };
    pendingFrom = null; why = null;
  }
  if (!done) return { state: 'waiting', since, pendingFrom, why: why ?? '확정된 마감 기록 없음' };
  const later = list.some((d) => d.date > done!.through && (d.buyAmount > 0 || d.sellAmount > 0 || d.inProgress));
  return { ...done, pendingFrom: later ? (pendingFrom ?? list.find((d) => d.date > done!.through)!.date) : null, why: later ? why ?? '비용 확인 중' : null };
}

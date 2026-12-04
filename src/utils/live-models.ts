import type { z } from 'astro/zod';
import type { indexSchema, snapshotSchema } from './live-trading';
import { modelSlug } from './model-slug';

type Index = z.infer<typeof indexSchema>;
type Archive = z.infer<typeof snapshotSchema>;
type Row = Index['days'][number];

export const liveModels = [
  { id: 'm-claude-sonnet-5', name: 'Claude Sonnet 5', short: 'Sonnet', since: '2026-11-30' },
  { id: 'm-claude-fable-5-2', name: 'Claude Fable 5.2', short: 'Fable', since: '2026-12-07' },
];
export type LiveModel = (typeof liveModels)[number];

export function modelRowsByDate(ix: Index) {
  const dates = new Map<string, Map<string, Row>>();
  for (const day of ix.days) {
    // When a publisher includes model summaries the outer row may be an account aggregate.
    for (const row of day.modelSummaries ?? [day]) {
      const id = modelSlug(row.model ?? ix.model);
      if (row.date !== day.date || !liveModels.some((model) => model.id === id)) continue;
      const rows = dates.get(day.date) ?? new Map<string, Row>();
      rows.set(id, row);
      dates.set(day.date, rows);
    }
  }
  return dates;
}

export function modelArchive(s: Archive | null, date: string, id: string): Archive | null {
  if (!s || (s.date && s.date !== date)) return null;
  const legacy = s.summary ?? s.day;
  const summaries = (s.modelSummaries ?? (legacy ? [legacy] : [])).filter((d) => d.date === date);
  const records = s.records.filter((r) => modelSlug(r.model) === id);
  const summary = summaries.find((d) => modelSlug(d.model) === id);
  const operation = s.operation && modelSlug(s.operation.model) === id && s.operation.tradingDate === date ? s.operation : undefined;
  const owners = new Set([...summaries.map((d) => d.model), ...s.records.map((r) => r.model),
    ...(s.operation ? [s.operation.model] : []), ...(s.dayEvents ?? []).flatMap((e) => e.model ? [e.model] : [])].map(modelSlug));
  const dayEvents = (s.dayEvents ?? []).filter((e) => e.date === date &&
    (e.model ? modelSlug(e.model) === id : owners.size === 1 && owners.has(id)));
  if (!summary && !records.length && !operation && !dayEvents.length) return null;
  return { version: s.version, date, updatedAt: s.updatedAt, brokerCheckedAt: owners.size === 1 ? s.brokerCheckedAt : undefined,
    summary, records, dayEvents, operation };
}

export function modelWaiting(model: LiveModel, date: string, today: string) {
  if (today < model.since) return `${Number(model.since.slice(5, 7))}/${Number(model.since.slice(8))} 운용 예정`;
  return date < model.since ? '운용 시작 전' : '실전 기록 대기';
}

/** Cost of currently held shares, per ticker. Uncertain or incomplete lots have no displayed average. */
export function positions(s: Archive | null) {
  if (!s) return [];
  const records = s.records.filter((r) => (r.heldQuantity ?? 0) > 0);
  const symbols = new Set([...records.map((r) => r.symbol), ...(s.summary?.trades ?? []).filter((t) => t.heldAfter > 0).map((t) => t.symbol)]);
  return Array.from(symbols, (symbol) => {
    const lots = records.filter((r) => r.symbol === symbol);
    const trades = s.summary?.trades.filter((t) => t.symbol === symbol) ?? [];
    const recordedQty = lots.reduce((n, r) => n + r.heldQuantity!, 0);
    const qty = trades.length ? trades.reduce((n, t) => n + t.heldAfter, 0) : recordedQty;
    const known = qty > 0 && qty === recordedQty && lots.every((r) => r.averagePrice !== null)
      && !s.records.some((r) => r.symbol === symbol && r.heldQuantity === null);
    const avg = known ? lots.reduce((n, r) => n + r.averagePrice! * r.heldQuantity!, 0) / qty : null;
    return { symbol, name: lots[0]?.name ?? trades[0]?.name ?? symbol, qty, avg };
  }).filter((p) => p.qty > 0);
}

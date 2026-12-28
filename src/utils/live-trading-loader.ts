import { snapshotSchema } from './live-trading';
export async function getLiveTrading() {
  const files = import.meta.glob('../../data/live-trading.json', { query: '?raw', import: 'default', eager: true });
  const raw = Object.values(files)[0];
  if (raw === undefined) return { snapshot: null, error: false };
  try {
    const snapshot = snapshotSchema.parse(JSON.parse(String(raw)));
    return { snapshot, error: false };
  } catch (error) {
    return { snapshot: null, error: true };
  }
}

import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { indexSchema } from './live-trading';
import { cumulative, type CumDay } from './live-cumulative';
import { historyDay } from './live-home-history';
import { eventsOf } from './live-trading-view';

async function publicJson(path: string) {
  const raw = await readFile(resolve('public/live', path), 'utf8');
  return JSON.parse(raw);
}

/** Same published index as /live/. Fixture-free builds can run before the first export. */
export async function getHomeHistory() {
  const index = await publicJson('index.json').then(v => indexSchema.parse(v)).catch(() => null);
  const days: CumDay[] = [];
  let replay = null;
  for (const row of [...(index?.days ?? [])].sort((a, b) => a.date.localeCompare(b.date))) {
    const file = await publicJson(`days/${row.date}.json`).then(v => snapshotSchema.parse(v)).catch(() => null);
    const summary = file?.summary;
    const day = historyDay(row, summary);
    if (file?.date === row.date && summary?.date === row.date && summary.reportAt && row.result !== 'in_progress') {
      const events = eventsOf(file, row.date).filter(e => e.who !== '연결 시험');
      if (events.length) replay = { date: row.date, events, reportAt: summary.reportAt,
        opening: summary.trades.map(t => ({ symbol: t.symbol, held: t.heldBefore ?? (t.carry ? null : 0) })),
        before: cumulative(days), after: cumulative([...days, day]) };
    }
    days.push(day);
  }
  return { total: cumulative(days), capital: index?.capitalReturn ?? null, versions: index?.strategyVersions ?? null, replay, indexAt: index?.updatedAt, dates: days.map(d => d.date) };
}
export type HomeHistory = Awaited<ReturnType<typeof getHomeHistory>>;

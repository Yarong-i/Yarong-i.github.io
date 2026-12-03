// Home summary: polls the public bucket's latest.json every 10 s (no rebuild needed). A failed or older read keeps
// the last good snapshot and its time; the state line ages honestly (장 마감 / 갱신 지연 · 마지막 확인 HH:MM).
import { snapshotSchema, indexSchema } from './live-trading';
import { homeSideHtml, homeBodyHtml, liveStatus, liveChecked, performancePair, glanceStatus, costBreakdown } from './live-trading-view';
import { liveTradingConfig as config, archiveUrls, indexUrls } from '../data/live-trading-config';
import { cumulative, type CumDay } from './live-cumulative';
import { historyDay, type Summary } from './live-home-history';
import type { HomeHistory } from './live-trading-loader';
import { connectReplay } from './live-home-replay';
import { newEventMarker } from './live-new-events';
import type { z } from 'astro/zod';
type Snapshot = z.infer<typeof snapshotSchema>;

export function connectLiveTrading() {
  const root = document.querySelector<HTMLElement>('#live-trading');
  if (!root || root.dataset.connected) return;
  root.dataset.connected = 'true';
  const side = root.querySelector<HTMLElement>('[data-live-side]')!;
  const body = root.querySelector<HTMLElement>('[data-live-body]')!;
  const checked = root.querySelector<HTMLElement>('[data-live-checked]')!;
  const errored = root.dataset.error !== undefined;
  let current: Snapshot | null = null;
  try {
    const raw = root.querySelector('[data-live-embedded]')?.textContent;
    current = raw ? snapshotSchema.parse(JSON.parse(raw)) : null;
  } catch { current = null; }
  let failed = false;
  // The first successful read primes it (everything loaded on opening the page counts as already seen).
  const markNew = newEventMarker();
  const history = JSON.parse(root.querySelector('[data-live-history]')!.textContent!) as HomeHistory;
  connectReplay(root, history.replay);
  const pairs = [...document.querySelectorAll<HTMLElement>('[data-live-pair]')];
  const glance = document.querySelector<HTMLElement>('[data-glance-status]');
  const dayCache = new Map<string, { signature: string; summary: Summary }>();
  let lastTotal = history.total;
  let indexAt = Date.parse(history.indexAt ?? '') || 0;
  let lastDates = history.dates;
  let cumAt = 0, loadingHistory = false;
  const getJson = async (urls: string[]) => {
    for (const u of urls) {
      try {
        const r = await fetch(u, { cache: 'no-store', credentials: 'omit', signal: AbortSignal.timeout(config.timeoutMs) });
        if (r.ok) return await r.json();
      } catch { /* try the site's archived copy */ }
    }
    throw new Error('unreachable');
  };
  async function refreshCum(force = false) {
    if (loadingHistory || (!force && Date.now() - cumAt < 60_000)) return;
    loadingHistory = true; cumAt = Date.now();
    try {
      const ix = indexSchema.parse(await getJson(indexUrls()));
      const stamp = Date.parse(ix.updatedAt);
      const dates = new Set(ix.days.map(d => d.date));
      if (stamp < indexAt || dates.size !== ix.days.length || lastDates.some(d => !dates.has(d))) return;
      const days: CumDay[] = [];
      for (const row of [...ix.days].sort((a, b) => a.date.localeCompare(b.date))) {
        let summary = current?.day?.date === row.date ? current.day : null;
        if (!historyDay(row, summary).costConfirmed && row.costConfirmed) {
          const signature = JSON.stringify(row);
          const cached = dayCache.get(row.date);
          if (cached?.signature === signature) summary = cached.summary;
          else {
            const file = snapshotSchema.parse(await getJson(archiveUrls(row.date)));
            summary = file.summary ?? null;
            if (summary && historyDay(row, summary).costConfirmed) dayCache.set(row.date, { signature, summary });
          }
        }
        const day = historyDay(row, summary); days.push(day);
        if (row.result === 'in_progress' || ((row.buyAmount || row.sellAmount) && !day.costConfirmed)) break;
      }
      const result = cumulative(days);
      if (lastTotal.state === 'confirmed' && (result.state !== 'confirmed' || result.through < lastTotal.through)) return;
      if (JSON.stringify(lastTotal) !== JSON.stringify(result)) {
        for (const pair of pairs) pair.innerHTML = performancePair(result);
        root!.querySelector<HTMLElement>('[data-live-costs]')!.innerHTML = costBreakdown(result);
        lastTotal = result;
      }
      indexAt = stamp; lastDates = [...dates];
    } catch { /* Keep dated, last confirmed amounts while a source is unavailable. */ }
    finally { loadingHistory = false; }
  }
  const paintSide = () => {
    if (errored && !current) return;
    const status = liveStatus(current, Date.now(), config.staleMs, failed);
    if (glance) glance.textContent = glanceStatus(current, status);
    side.innerHTML = homeSideHtml(current, status);
    side.querySelector('.connection')?.setAttribute('role', 'status');
  };
  void refreshCum();
  paintSide();
  const endpoint = root.dataset.endpoint;
  if (!endpoint) {
    const tick = setInterval(paintSide, config.pollMs);  // the embedded snapshot only ages
    window.addEventListener('pagehide', () => clearInterval(tick));
    return;
  }
  let url: URL;
  try {
    url = new URL(endpoint, location.origin);
    if (url.protocol !== 'https:' || url.username || url.password) throw new Error();
  } catch { side.querySelector('.connection')!.textContent = '연동 주소 설정 오류'; return; }
  let lastTime = Date.parse(root.dataset.snapshotTime ?? '') || 0;
  let lastPayload = '', lastCumPayload = ''; let busy = false; let timer: ReturnType<typeof setTimeout>;
  async function poll() {
    if (busy || document.hidden) return;
    busy = true; clearTimeout(timer);
    const controller = new AbortController(); const timeout = setTimeout(() => controller.abort(), config.timeoutMs);
    try {
      const response = await fetch(url.href, { cache: 'no-store', credentials: 'omit', signal: controller.signal, headers: { Accept: 'application/json' } });
      if (!response.ok) throw new Error('HTTP');
      const snapshot = snapshotSchema.parse(await response.json()); const stamp = Date.parse(snapshot.updatedAt);
      if (stamp < lastTime || stamp > Date.now() + 60_000) throw new Error('Invalid timestamp');
      const payload = JSON.stringify({ ...snapshot, updatedAt: '', brokerCheckedAt: '' });
      if (payload !== lastPayload) { body.innerHTML = homeBodyHtml(snapshot, false); lastPayload = payload; markNew(body); }
      lastTime = stamp; failed = false; current = snapshot;
      checked.textContent = liveChecked(snapshot, new Date().toISOString());
      void refreshCum(payload !== lastCumPayload); lastCumPayload = payload;
    } catch { failed = true; void refreshCum(); } finally { clearTimeout(timeout); busy = false; paintSide(); if (!document.hidden) timer = setTimeout(poll, config.pollMs); }
  }
  document.addEventListener('visibilitychange', () => { clearTimeout(timer); if (!document.hidden) { paintSide(); void poll(); } });
  window.addEventListener('pagehide', () => clearTimeout(timer));
  window.addEventListener('pageshow', () => { if (!document.hidden) void poll(); });
  void poll();
}

// Home summary: polls the public bucket's latest.json every 10 s (no rebuild needed). A failed or older read keeps
// the last good snapshot and its time; the state line ages honestly (장 마감 / 갱신 지연 · 마지막 확인 HH:MM).
import { snapshotSchema, indexSchema } from './live-trading';
import { homeSideHtml, homeBodyHtml, liveStatus, liveChecked, cumHtml } from './live-trading-view';
import { liveTradingConfig as config, archiveUrls, indexUrls } from '../data/live-trading-config';
import { cumulative, type CumDay } from './live-cumulative';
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
  const cumBox = root.querySelector<HTMLElement>('[data-live-cum]');
  // 누적: the public index (every 60 s) lists the days; a day's costs come from its archive, fetched once and again only
  // when that day's index row changes (post-close confirmation, a correction). Today's figures come from latest.json.
  const dayCache = new Map<string, { sig: string; day: CumDay | null }>();
  let lastCum = '', cumAt = 0;
  const getJson = async (urls: string[]) => {
    for (const u of urls) {
      try { const r = await fetch(u, { cache: 'no-store', credentials: 'omit' }); if (r.ok) return await r.json(); } catch { /* next source */ }
    }
    throw new Error('unreachable');
  };
  async function refreshCum(force = false) {
    if (!cumBox || (!force && Date.now() - cumAt < 60_000)) return;
    cumAt = Date.now();
    let html: string;
    try {
      const ix = indexSchema.parse(await getJson(indexUrls()));
      const today = current?.day ?? null;
      const days: CumDay[] = [];
      for (const row of [...ix.days].sort((a, b) => a.date.localeCompare(b.date))) {
        const base = { date: row.date, buyAmount: row.buyAmount, sellAmount: row.sellAmount ?? 0, realizedPnl: row.realizedPnl, heldAfter: row.heldAfter,
          costConfirmed: row.costConfirmed, fee: null as number | null, tax: null as number | null, inProgress: row.result === 'in_progress' };
        if (today && today.date === row.date) { days.push({ ...base, costConfirmed: today.costConfirmed, fee: today.fee, tax: today.tax, heldAfter: today.heldAfter, inProgress: today.result === 'in_progress' }); continue; }
        if (!base.buyAmount && !base.sellAmount) { days.push(base); continue; }
        const sig = JSON.stringify(row);
        let hit = dayCache.get(row.date);
        if (!hit || hit.sig !== sig) {
          const f = snapshotSchema.parse(await getJson(archiveUrls(row.date)));
          const sm = f.summary;
          hit = { sig, day: sm ? { ...base, costConfirmed: sm.costConfirmed, fee: sm.fee, tax: sm.tax, heldAfter: sm.heldAfter } : null };
          dayCache.set(row.date, hit);
        }
        days.push(hit.day ?? { ...base, costConfirmed: false });
        if (!(hit.day?.costConfirmed)) break;  // later days cannot change a value that stops here
      }
      html = cumHtml(cumulative(days), 'ok');
    } catch { cumAt = 0; html = lastCum || cumHtml(null, 'failed'); }
    if (html !== lastCum) { cumBox.innerHTML = html; lastCum = html; }
  }
  const paintSide = () => {
    if (errored && !current) return;
    side.innerHTML = homeSideHtml(current, liveStatus(current, Date.now(), config.staleMs, failed));
    side.querySelector('.connection')?.setAttribute('role', 'status');
  };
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
    } catch { failed = true; } finally { clearTimeout(timeout); busy = false; paintSide(); if (!document.hidden) timer = setTimeout(poll, config.pollMs); }
  }
  document.addEventListener('visibilitychange', () => { clearTimeout(timer); if (!document.hidden) { paintSide(); void poll(); } });
  window.addEventListener('pagehide', () => clearTimeout(timer));
  window.addEventListener('pageshow', () => { if (!document.hidden) void poll(); });
  void poll();
}

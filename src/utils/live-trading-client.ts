// Home summary: polls the public bucket's latest.json every 10 s (no rebuild needed). A failed or older read keeps
// the last good snapshot and its time; the state line ages honestly (장 마감 / 갱신 지연 · 마지막 확인 HH:MM).
import { snapshotSchema, indexSchema } from './live-trading';
import { homeModelPanel, liveStatus, performancePair, glanceStatus, costBreakdown, versionHtml } from './live-trading-view';
import { liveTradingConfig as config, archiveUrls, indexUrls } from '../data/live-trading-config';
import { cumulative, type CumDay } from './live-cumulative';
import { historyDay, type Summary } from './live-home-history';
import type { HomeHistory } from './live-trading-loader';
import { liveModels } from './live-models';
import { connectReplay } from './live-home-replay';
import { newEventMarker } from './live-new-events';
import type { z } from 'astro/zod';
type Snapshot = z.infer<typeof snapshotSchema>;

export function connectLiveTrading() {
  const root = document.querySelector<HTMLElement>('#live-trading');
  if (!root || root.dataset.connected) return;
  root.dataset.connected = 'true';
  const panels = liveModels.map((model) => {
    const panel = root.querySelector<HTMLElement>(`[data-home-model="${model.id}"]`)!;
    return { model, side: panel.querySelector<HTMLElement>('[data-live-side]')!, body: panel.querySelector<HTMLElement>('[data-live-body]')!,
      checked: panel.querySelector<HTMLElement>('[data-live-checked]')!, bodyHtml: '', sideHtml: '', markNew: newEventMarker() };
  });
  let receivedAt: string | undefined;
  const errored = root.dataset.error !== undefined;
  let current: Snapshot | null = null;
  try {
    const raw = root.querySelector('[data-live-embedded]')?.textContent;
    current = raw ? snapshotSchema.parse(JSON.parse(raw)) : null;
  } catch { current = null; }
  let failed = false;
  const history = JSON.parse(root.querySelector('[data-live-history]')!.textContent!) as HomeHistory;
  connectReplay(root, history.replay, history.capital);
  const pairs = [...document.querySelectorAll<HTMLElement>('[data-live-pair]')];
  const glance = document.querySelector<HTMLElement>('[data-glance-status]');
  const dayCache = new Map<string, { signature: string; summary: Summary }>();
  let lastTotal = history.total, lastCapital = history.capital;
  let versions = history.versions, chosen = 'all';
  const versionBox = document.querySelector<HTMLElement>('[data-live-versions]');
  const versionButtons = [...versionBox?.querySelectorAll<HTMLButtonElement>('[data-live-version]') ?? []];
  const paintVersion = () => {
    if (!versionBox || !versions) return;
    versionBox.hidden = false;
    versionBox.querySelector('[data-live-version-body]')!.innerHTML = versionHtml(versions, chosen);
    for (const b of versionButtons) b.setAttribute('aria-pressed', String(b.dataset.liveVersion === chosen));
  };
  for (const b of versionButtons) b.addEventListener('click', () => { chosen = b.dataset.liveVersion!; paintVersion(); });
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
      const capital = ix.capitalReturn ?? null;
      if (lastTotal.state === 'confirmed' && (result.state !== 'confirmed' || result.through < lastTotal.through)) return;
      if (JSON.stringify(lastTotal) !== JSON.stringify(result) || JSON.stringify(lastCapital) !== JSON.stringify(capital)) {
        for (const pair of pairs) pair.innerHTML = performancePair(result, capital);
        root!.querySelector<HTMLElement>('[data-live-costs]')!.innerHTML = costBreakdown(result);
        lastTotal = result; lastCapital = capital;
      }
      // An index without versions (the server could not tell them) leaves the last ones on the page.
      if (ix.strategyVersions && JSON.stringify(ix.strategyVersions) !== JSON.stringify(versions)) { versions = ix.strategyVersions; paintVersion(); }
      indexAt = stamp; lastDates = [...dates];
    } catch { /* Keep dated, last confirmed amounts while a source is unavailable. */ }
    finally { loadingHistory = false; }
  }
  const paintPanels = () => {
    const status = liveStatus(current, Date.now(), config.staleMs, failed);
    if (glance) glance.textContent = glanceStatus(current, status);
    for (const panel of panels) {
      const view = homeModelPanel(current, panel.model, Date.now(), config.staleMs, failed || (errored && !current), receivedAt);
      if (panel.sideHtml !== view.side) { panel.side.innerHTML = view.side; panel.sideHtml = view.side; }
      if (panel.bodyHtml !== view.body) { panel.body.innerHTML = view.body; panel.bodyHtml = view.body; panel.markNew(panel.body); }
      if (panel.checked.textContent !== view.checked) panel.checked.textContent = view.checked;
    }
  };
  void refreshCum();
  paintPanels();
  const endpoint = root.dataset.endpoint;
  if (!endpoint) {
    const tick = setInterval(paintPanels, config.pollMs);  // the embedded snapshot only ages
    window.addEventListener('pagehide', () => clearInterval(tick));
    return;
  }
  let url: URL;
  try {
    url = new URL(endpoint, location.origin);
    if (url.protocol !== 'https:' || url.username || url.password) throw new Error();
  } catch { failed = true; paintPanels(); return; }
  let lastTime = Date.parse(root.dataset.snapshotTime ?? '') || 0;
  let lastCumPayload = ''; let busy = false; let timer: ReturnType<typeof setTimeout>;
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
      lastTime = stamp; failed = false; current = snapshot;
      receivedAt = new Date().toISOString();
      void refreshCum(payload !== lastCumPayload); lastCumPayload = payload;
    } catch { failed = true; void refreshCum(); } finally { clearTimeout(timeout); busy = false; paintPanels(); if (!document.hidden) timer = setTimeout(poll, config.pollMs); }
  }
  document.addEventListener('visibilitychange', () => { clearTimeout(timer); if (!document.hidden) { paintPanels(); void poll(); } });
  window.addEventListener('pagehide', () => clearTimeout(timer));
  window.addEventListener('pageshow', () => { if (!document.hidden) void poll(); });
  void poll();
}

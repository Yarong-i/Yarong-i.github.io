import type { HomeHistory } from './live-trading-loader';
import { labels } from './live-trading';
import { esc, kstClock, performancePair, shares, timelineHtml } from './live-trading-view';

type Replay = NonNullable<HomeHistory['replay']>;

/** Rebuild from the visible prefix. Never use a closing quantity, a later fill or a limit price as a fill. */
function positionsAt(replay: Replay, step: number) {
  type Position = { stage: string; side: string; ordered: number | null; filled: number | null; held: number | null };
  const stocks = new Map<string, Position>();
  for (const ev of replay.events.slice(0, step + 1)) {
    if (!ev.status) continue;
    const opening = replay.opening.filter(t => ev.who.endsWith(' ' + t.symbol));
    const position = stocks.get(ev.who) ?? { stage: '', side: '', ordered: null, filled: null,
      held: opening.length === 1 ? opening[0]!.held : null };
    const side = ev.text.includes('매도') ? '매도' : ev.text.includes('매수') ? '매수' : position.side;
    const order = /(?:예정|접수)\s*·\s*([\d,]+)주/.exec(ev.text);
    const fill = /누적\s*([\d,]+)\s*\/\s*[\d,]+주/.exec(ev.text);
    if (side !== position.side || ev.status === 'planned') { position.ordered = null; position.filled = null; }
    position.side = side;
    position.stage = labels[ev.status];
    if (order) position.ordered = Number(order[1]!.replaceAll(',', ''));
    if (fill) {
      const filled = Number(fill[1]!.replaceAll(',', ''));
      const change = filled - (position.filled ?? 0);
      if (position.held !== null) {
        const held = position.held + (side === '매수' ? change : -change);
        position.held = side && held >= 0 && change >= 0 ? held : null;
      }
      position.filled = filled;
    }
    stocks.set(ev.who, position);
  }
  return Array.from(stocks, ([name, p]) => `<h3>${esc(name)} · ${esc(p.stage)}</h3>
    <dl class="lt-nums"><div><dt>${esc(p.side)} 주문</dt><dd>${shares(p.ordered)}</dd></div>
    <div><dt>${esc(p.side)} 체결</dt><dd>${p.filled === null ? '확인 전' : shares(p.filled)}</dd></div>
    <div><dt>보유 수량</dt><dd>${shares(p.held)}</dd></div></dl>`).join('');
}

export function connectReplay(root: HTMLElement, replay: Replay | null, capital: import('./live-trading').Capital | null = null) {
  if (!replay || !replay.events.length) return;
  const modes = root.querySelector<HTMLElement>('[data-replay-modes]')!;
  const buttons = [...modes.querySelectorAll<HTMLButtonElement>('button')];
  const controls = root.querySelector<HTMLElement>('[data-replay-controls]')!;
  const select = controls.querySelector<HTMLSelectElement>('select')!;
  const back = controls.querySelector<HTMLButtonElement>('[data-step-back]')!;
  const next = controls.querySelector<HTMLButtonElement>('[data-step-next]')!;
  const panel = root.querySelector<HTMLElement>('[data-replay-panel]')!;
  const latest = root.querySelector<HTMLElement>('[data-latest-panel]')!;
  const currentPair = root.querySelector<HTMLElement>('[data-live-pair]')!;
  const pair = root.querySelector<HTMLElement>('[data-replay-pair]')!;
  modes.hidden = false;
  for (const [i, ev] of replay.events.entries()) {
    select.add(new Option(kstClock(ev.at) + ' · ' + ev.text.split(' · ')[0], String(i)));
  }
  function showStep(step: number) {
    select.selectedIndex = step;
    back.disabled = step === 0; next.disabled = step === replay!.events.length - 1;
    const visible = replay!.events.slice(0, step + 1);
    const reported = Date.parse(visible.at(-1)!.at) >= Date.parse(replay!.reportAt);
    pair.innerHTML = performancePair(reported ? replay!.after : replay!.before, capital);
    panel.innerHTML = `<p class="lt-dateline">과거 기록 재생 · ${esc(replay!.date)} ${kstClock(visible.at(-1)!.at)} KST</p>
      ${positionsAt(replay!, step)}<h3>최근 이벤트</h3>${timelineHtml(visible.slice(-3).reverse())}
      <a class="lt-day-link" href="/live/?date=${esc(replay!.date)}">이날 실전 상세 →</a>`;
  }
  buttons.forEach(button => button.addEventListener('click', () => {
    const past = button.dataset.mode === 'replay';
    buttons.forEach(b => b.setAttribute('aria-pressed', String(button === b)));
    controls.hidden = panel.hidden = pair.hidden = !past;
    latest.hidden = currentPair.hidden = past;
    if (past) showStep(select.selectedIndex);
  }));
  select.addEventListener('change', () => showStep(select.selectedIndex));
  back.addEventListener('click', () => showStep(select.selectedIndex - 1));
  next.addEventListener('click', () => showStep(select.selectedIndex + 1));
}

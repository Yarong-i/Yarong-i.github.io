// /live/ in the 주식 연구 layout: big title, the recent day as a model table with the method beside it, then
// 날짜별 기록 (date -> model rows), and a date/model detail. The recommendation text comes from the research record of
// that date's operating model (embedded at build); the trading part from the live archive. They are linked only by
// date + operating model + ticker; without that evidence the page says 미연동. Live P&L is never the mock P&L.
import type { z } from 'astro/zod';
import { formatTime, labels, capitalCarries, VALUATION_LABEL, MONTH_STATUS, type Capital, type Versions, type VersionFigures } from './live-trading';
import type { snapshotSchema, indexSchema, daySummary } from './live-trading';
import type { LiveResearchDay } from './live-research';
import {
  dailyNetHtml, esc, tagText, tag, empty, won, shares, pnlHtml, pctHtml, kstDay, kstClock, isLive, sold, resultLabel, resultDetail,
  eventsOf, timelineHtml, tradeHtml, dayLink, stockHeroes, periodText, winText,
} from './live-trading-view';
import { liveModels, modelArchive, modelRowsByDate, modelWaiting, positions, type LiveModel } from './live-models';
import { modelSlug } from './model-slug';
import { versionIds, versionName } from '../data/strategy-versions';
type Snapshot = z.infer<typeof snapshotSchema>;
type Index = z.infer<typeof indexSchema>;
type Day = z.infer<typeof daySummary>;
type Trade = Day['trades'][number];

const DASH = '—';
const dow = (d: string) => '일월화수목금토'[new Date(`${d}T00:00:00Z`).getUTCDay()];
export const longDate = (d: string) => `${d.slice(0, 4)}. ${+d.slice(5, 7)}. ${+d.slice(8, 10)}. (${dow(d)})`;
const dot = (d: string) => `${d.slice(5, 7)}.${d.slice(8, 10)}`;

type RPick = NonNullable<LiveResearchDay['run']>['picks'][number];
export type Link = { key: 'linked' | 'waiting' | 'missing' | 'mismatch' | 'none'; text: string; pick?: RPick };
const rankText = (p: RPick) => (p.rank !== null ? `최종 ${p.rank}순위` : `발표 순서 ${p.order}`);
/**
 * How a buy decision relates to the research record of one date's operating model. `sym` is the ticker the executor
 * decided to buy that day (the plan's pick), whatever happened to the order afterwards.
 * - no research for the date yet (or the run is still 발표 대기)       -> 추천 반영 대기
 * - research published but no operating run                           -> 미연동
 * - exactly one pick of that run has the same ticker                   -> linked (by ticker code, never by name)
 * - a ticker that none of the picks has                                -> 미연동
 * - no buy decision: the research outcome with its own label (추천 없음 / 실행 실패 / 추천 미발행 · 근거 검증 실패)
 */
export function linkState(r: LiveResearchDay | undefined, sym: string | null): Link {
  if (!r || (!r.run && r.models === 0) || r.run?.state.key === 'pending') return { key: 'waiting', text: '추천 반영 대기' };
  if (!r.run) return { key: 'missing', text: '미연동 · 그날 운영 모델의 추천 기록 없음' };
  if (sym) {
    const hits = r.run.picks.filter((p) => p.ticker === sym);
    if (hits.length === 1) return { key: 'linked', text: `${rankText(hits[0]!)} · 실전 판단 대상`, pick: hits[0] };
    return { key: 'mismatch', text: `미연동 · 매수 판단 종목 ${sym}과 일치하는 추천 없음` };
  }
  return { key: 'none', text: r.run.picks.length ? '' : `${r.run.state.label}${r.run.state.note ? ` · ${r.run.state.note}` : ''}` };
}
const daySym = (day: { pick?: { symbol: string } | null; stocks?: { symbol: string; role: string }[] } | null) =>
  day?.pick?.symbol ?? day?.stocks?.find((x) => x.role === 'candidate')?.symbol ?? null;
export const linkOf = (r: LiveResearchDay | undefined, day: Parameters<typeof daySym>[0]) => linkState(r, daySym(day));
/** The record of a carried sale names its buy date; link only when exactly one such record exists. */
function carryOrigin(s: Snapshot, t: Trade, date: string): string | null {
  const recs = s.records.filter((r) => r.symbol === t.symbol && r.tradingDate && r.tradingDate < date && r.events.some((e) => kstDay(Date.parse(e.at)) === date));
  return recs.length === 1 ? recs[0]!.tradingDate! : null;
}
/** Day return of the realized part: P&L ÷ cost of what was sold (proceeds − P&L), before costs. */
const dayPct = (pnl: number, proceeds: number) => (proceeds && proceeds - pnl ? (pnl / (proceeds - pnl)) * 100 : null);

function picksCell(r?: LiveResearchDay) {
  const run = r?.run;
  if (!run) return '<span class="lp-state">추천 기록 없음</span>';
  if (!run.published || !run.picks.length) return `<span class="lp-state">${esc(run.state.label)}</span>`;
  return run.picks.map((p) => `<span class="lp-pick">${esc(p.name)} <small>${esc(p.ticker)}</small> <b>${p.score !== null ? `${p.score}점` : '점수 없음'}</b></span>`).join('');
}

// ---------------------------------------------------------------- recent day (top)
function holdingsHtml(s: Snapshot | null, namedSymbol?: string | null) {
  return positions(s).map((p) => `<span class="lp-position">${p.symbol !== namedSymbol ? `<b>${esc(p.name)}</b> · ` : ''}${esc(shares(p.qty))} 보유 · 보유 평단가 <strong>${esc(won(p.avg))}</strong></span>`).join('');
}

const modelLink = (date: string, model: LiveModel, event?: string) =>
  `${dayLink(date, event)}&model=${encodeURIComponent(model.id)}`;

function runFor(research: LiveResearchDay[], date: string, model: LiveModel) {
  return research.find((r) => r.date === date && r.modelId === model.id);
}

export function topHtml(ix: Index | null, research: LiveResearchDay[], failed: boolean, today = kstDay(Date.now()), archive: Snapshot | null = null): string {
  if (!ix) return `<div class="lp-today">${empty(failed ? '미연동 · 실전 기록을 읽지 못했습니다 · 다시 시도 중' : '실전 기록 확인 중')}</div>`;
  const date = ix.days.map((d) => d.date).sort().at(-1) ?? ix.startDate;
  const rows = date ? modelRowsByDate(ix).get(date) : undefined;
  const body = liveModels.map((model) => {
    const scoped = date ? modelArchive(archive, date, model.id) : null;
    const row = scoped?.summary ?? rows?.get(model.id);
    const r = date ? runFor(research, date, model) : undefined;
    const link = row ? linkOf(r, row) : null;
    const pick = link?.pick;
    const op = ix.operators?.find((value) => modelSlug(value.model) === model.id);
    const status = row ? resultLabel(row.result) : scoped?.records.length === 1 ? labels[scoped.records[0]!.status] : scoped?.records.length ? '실전 기록 수신' : modelWaiting(model, date ?? today, today);
    const name = pick?.name ?? row?.name;
    const symbol = pick?.ticker ?? row?.symbol;
    const detailDate = !row && !scoped && (!date || date < model.since) ? model.since : date;
    const href = detailDate ? esc(modelLink(detailDate, model)) : '#records';
    const sold = (row?.sellAmount ?? 0) > 0;
    return `<tr><th scope="row" class="model"><a class="mname" href="${href}">${esc(model.name)}</a></th>
      <td class="stock">${name ? `<a href="${href}"><span class="name">${esc(name)}</span><span class="ticker">${esc(symbol ?? '')}</span></a>` : DASH}
      ${holdingsHtml(scoped, symbol)}</td>
      <td class="num score">${pick?.score != null ? `${pick.score}<small>점</small>` : DASH}</td>
      <td class="status">${tagText(status, row?.result === 'in_progress')}${row && resultDetail(row.result, row.reason) ? `<small class="note">${esc(resultDetail(row.result, row.reason))}</small>` : ''}</td>
      <td class="num perf" data-label="당일 청산 수익률"><span class="v">${sold && row ? pctHtml(dayPct(row.realizedPnl, row.sellAmount!)) : DASH}</span>${sold && row ? `<small class="note">${pnlHtml(row.realizedPnl)}</small>` : ''}</td>
      <td class="num perf" data-label="누적 매도분 원가 대비 수익률"><span class="v">${pctHtml(op?.returnPct)}</span>${op ? `<small class="note">${pnlHtml(op.realizedPnl)} · ${op.costBasis === 'gross' ? '비용 전' : op.costBasis === 'net' ? '비용 후' : '비용 기준 미확인'}</small><small class="period">${esc(dot(op.since))}~${esc(dot(op.through))}</small>` : ''}</td></tr>`;
  }).join('');
  const cap = ix.capitalReturn;
  const ownFrom = cap?.dedicatedFrom?.replaceAll('-', '.');      // with the year: the record runs past New Year
  const account = cap ? `<section class="lp-account" aria-label="계좌 합계 실전 성과">
      <dl>
        ${capitalCarries(cap) ? `<div><dt>누적 실현 순손익</dt><dd>${pnlHtml(cap.net)}</dd></div>
        <div><dt>미실현 평가손익 <small>마감 기준</small></dt><dd>${pnlHtml(cap.unrealized)}</dd></div>
        <div><dt>누적 종합손익</dt><dd>${pnlHtml(cap.total)}</dd></div>` : `<div><dt>누적 순손익</dt><dd>${pnlHtml(cap.net)}</dd></div>`}
        <div><dt>누적 실전 수익률 <small>${ownFrom ? '운용자금 대비' : '운용 기준금액 대비'}${capitalCarries(cap) ? ' · 평가손익 포함' : ''}</small></dt><dd>${pctHtml(cap.pct)}</dd></div>
        <div><dt>매도분 매입원가 대비 순이익률</dt><dd>${pctHtml(cap.costPct)}</dd></div>
        <div><dt>최대낙폭 <small>마감 기준</small></dt><dd>${pctHtml(cap.mddPct)}</dd></div>
        ${capitalCarries(cap) ? `<div><dt>이월 보유수량</dt><dd>${esc(shares(cap.carriedQty))}</dd></div>
        <div><dt>평가가격 기준일 <small>${esc(VALUATION_LABEL[cap.valuation ?? 'none'])}</small></dt><dd>${cap.priceDate ? esc(dot(cap.priceDate)) : DASH}</dd></div>` : ''}
      </dl>
      <p class="lp-account-period">${esc(dot(cap.since))}~${esc(dot(cap.through))} 마감 기준 · 비용 차감 후 · ${cap.days}거래일${ownFrom ? ` · ${ownFrom}부터 전용 운용자금 기준` : ''}${cap.pendingFrom ? ` · ${esc(dot(cap.pendingFrom))}부터 ${esc(cap.why ?? '확인 중')}` : ''}</p>
      ${monthsHtml(cap, ix.strategyVersions)}
      ${versionsHtml(ix.strategyVersions)}
    </section>` : '';
  return `<div class="lp-today">
    ${account}
    <div class="head"><p class="label">최근 실전 운용</p>${date ? `<p class="date"><time datetime="${esc(date)}"><span class="md">${esc(dot(date))}</span><span class="dow">${esc(dow(date))}</span></time><span class="yr">${esc(date.slice(0, 4))}</span></p>` : ''}</div>
    <p class="perf-label"><strong>실전 성과 · 매도 체결분 기준</strong></p>
    <table class="lp-table"><caption class="sr-only">모델별 실전 운용과 보유 평단가</caption>
      <thead><tr><th scope="col">모델</th><th scope="col">추천 · 보유</th><th scope="col" class="num">점수</th><th scope="col">실제 매매</th><th scope="col" class="num">당일 청산 수익률</th><th scope="col" class="num">누적 매도분<br>원가 대비 수익률</th></tr></thead><tbody>${body}</tbody></table>
    <details class="basis"><summary>성과 기준 보기</summary><div class="basis-body">
      <p><strong>당일 청산 수익률</strong> 그날 매도 체결된 수량의 실현손익 ÷ 그 수량의 매입원가(평균단가 기준). 이월분을 판 날은 그 매도도 포함합니다. 그날 매도가 없으면 ‘—’입니다.</p>
      <p><strong>누적 매도분 원가 대비 수익률</strong> 실전 시작일부터의 실현손익 합 ÷ 지금까지 매도된 수량의 매입원가 합. 날짜별 수익률을 곱해 잇지 않습니다.</p>
      <p><strong>누적 실전 수익률(${ownFrom ? '운용자금 대비' : '운용 기준금액 대비'})</strong> ${ownFrom ? `${ownFrom} 전까지는 ` : ''}거래일마다 비용 차감 후 순손익을 그날 첫 주문 전에 조회한 운용 기준금액(증권사 미수없는매수금액, 쓰지 않은 현금 포함)으로 나누고, 날짜별로 곱해 이은 값입니다. 매수하지 않은 날은 0%입니다. 날마다 그날의 기준금액을 쓰므로 거래일 사이에 계좌의 다른 자금이 움직여도 손익으로 세지 않습니다. 계좌 전체 수익률이나 시간가중수익률(TWR)이 아니며, 기준금액 자체는 공개하지 않습니다.</p>
      ${ownFrom ? `<p><strong>전용 운용자금 기준(${ownFrom}부터)</strong> 분모를 그날 장 시작 시점의 봇 전용 순자산(쓰지 않은 전용 현금 + 전일 이월분의 전일 마감 평가액)으로 바꿨습니다. 전용 운용자금은 정해 둔 원금에 이후 비용 차감 후 실현손익을 더한 값이라, 계좌의 개인 자금은 들어가지 않고 운용자금을 더하거나 빼도 손익으로 세지 않습니다. 그 전 기록은 그대로 두고 날짜별로 이어서 곱하며, 금액은 공개하지 않습니다.</p>` : ''}
      <p><strong>매도분 매입원가 대비 순이익률</strong> 비용 차감 후 누적 순손익 ÷ 매도된 수량의 매입원가 합. 같은 돈을 여러 번 쓰면 원가가 계속 쌓이므로 자금 성장률을 직접 나타내지는 않습니다.</p>
      <p><strong>월간 수익률</strong> 그 달(한국 시간) 거래일의 (1 + 일별 수익률)을 곱하고 1을 뺀 값입니다. 일별 수익률은 위 누적 실전 수익률과 같은 값이라, 달마다 곱해 이으면 누적 수익률과 같습니다. 월간 순손익은 그 달 성과 손익의 합으로, 이월 평가손익은 값이 움직인 달에 한 번만 들어갑니다. 월간 최대낙폭은 전월 마감을 출발점으로 그 달 안에서만 잽니다. 이번 달은 진행 중이며, 목표 달성 여부는 그 달이 마감된 뒤에만 표시합니다. 한 달을 다 운용하지 않은 첫 달은 ‘평가 제외(부분 운용)’로 표시하고 목표 평가와 달성률 집계에서 뺍니다. 월 3%는 비교용 기준이며 매매나 주문 조건에 쓰지 않습니다.</p>
      <p><strong>최대낙폭</strong> 위 누적 지수가 마감 기준 최고점에서 가장 크게 내려간 폭입니다.</p>
      <p><strong>이월 보유가 있을 때</strong> 그날 성과 = 비용 차감 후 실현손익 + 마감 평가손익 − 전일 마감 평가손익이고, 분모는 그날 기준금액에 전일 이월분의 전일 마감 평가액을 더합니다. 평가가격은 장 마감 후 증권사 시세(잠정)이며 다음 거래일 정규장 확정 종가로 확인하고, 다르면 고쳐 다시 계산합니다. 거래정지는 날짜를 밝힌 직전 가격을 쓰고, 기업행사 등으로 가격이 이어지지 않으면 평가를 보류합니다. 아직 내지 않은 매도 수수료와 세금은 넣지 않습니다.</p>
      <p>매도된 수량만 대상입니다. 남은 수량의 평가손익과 계좌 전체 수익률은 포함하지 않습니다. 당일 청산 수익률은 비용 전이며, 누적 수익률의 비용 기준은 모델별 집계에 표시합니다. 주식 연구의 모의 성과와 섞지 않습니다.</p>
    </div></details>
    <p class="links">${date ? `<a class="go" href="${esc(dayLink(date))}">이날 실전 상세 <span aria-hidden="true">→</span></a>` : ''}<a class="go quiet" href="#records">날짜별 기록 <span aria-hidden="true">→</span></a></p>
  </div>`;
}

// Month rows from the server, newest first. The goal is shown as decided only for a closed month.
// Strategy versions side by side: figures as rows, so the table stays readable on a phone.
function versionsHtml(sv?: Versions) {
  if (!sv) return '';
  const cols: { id: string; f?: VersionFigures }[] = [{ id: 'all', f: sv.all },
    ...versionIds(sv.versions.map((v) => v.id)).map((id) => ({ id, f: sv.versions.find((v) => v.id === id) }))];
  const wait = '<span class="lt-flat">집계 전</span>';
  const row = (label: string, cell: (f: VersionFigures) => string) =>
    `<tr><th scope="row">${label}</th>${cols.map(({ f }) => `<td>${!f ? '<span class="lt-flat">운용 예정</span>' : f.pct === null ? wait : cell(f)}</td>`).join('')}</tr>`;
  const carried = cols.some(({ f }) => f?.unrealized);
  const models = sv.all.models.map((m) => row(`${esc(m.model.replace(/^Claude /, ''))} 순손익<small>수익률 기여도</small>`, (f) => {
    const x = f.models.find((y) => y.model === m.model);
    return x ? `${pnlHtml(x.total)}<small>${x.contribPct > 0 ? '+' : ''}${x.contribPct.toFixed(2)}%p</small>` : DASH;
  })).join('');
  const stops = sv.all.suspendedDays > 0;
  return `<div class="lp-versions" id="versions"><h3>전략 버전별 성과</h3>
    <table><caption class="sr-only">전략 버전별 실전 성과 비교</caption>
      <thead><tr><td></td>${cols.map(({ id }) => `<th scope="col">${id === 'all' ? '전체 기간' : `${esc(id)}<small>${esc(versionName(id))}</small>`}</th>`).join('')}</tr></thead>
      <tbody><tr><th scope="row">적용 기간</th>${cols.map(({ f }) => `<td class="period">${!f ? '<span class="lt-flat">운용 예정</span>' : `${esc(periodText(f))}${f.settledThrough ? `<small>이월분 ${esc(dot(f.settledThrough))} 정리</small>` : ''}`}</td>`).join('')}</tr>
      ${row('거래일 수', (f) => `${f.days}일${f.suspendedDays ? `<small>의도적 운영 중단 ${f.suspendedDays}일 포함</small>` : ''}`)}
      ${row('실제 매매일 수', (f) => `${f.tradedDays}일`)}
      ${row('비용 전 실현손익', (f) => pnlHtml(f.gross))}
      ${row('수수료 및 세금', (f) => esc(won(f.costs)))}
      ${row('비용 후 순손익', (f) => pnlHtml(f.net))}
      ${carried ? row('이월 평가손익', (f) => pnlHtml(f.unrealized)) : ''}
      ${row('누적 수익률', (f) => pctHtml(f.pct))}
      ${row('최대낙폭', (f) => pctHtml(f.mddPct))}
      ${row('승률', (f) => `${esc(winText(f))}<small>${f.winDays}/${f.tradedDays}일</small>`)}
      ${models}</tbody></table>
    <details class="basis"><summary>버전별 계산 기준</summary><div class="basis-body">
      <p>전략 버전은 그날 장전 운영 추천을 만든 버전입니다. 각 버전은 처음 쓰인 날의 지수를 100으로 두고 따로 계산하며, 최대낙폭도 그 안에서만 잽니다. 전체 기간은 기존처럼 끊지 않고 곱한 값이고, 버전별 수익률을 이어서 곱하면 전체 수익률과 같습니다.</p>
      <p><strong>전환일의 이월 보유</strong> 주식은 매수한 날의 버전에 속합니다. 다음 버전으로 바뀐 뒤에 팔아도 매도 손익·매도 비용·마감 평가손익은 매수한 버전에만 넣고, 새 버전에는 넣지 않습니다. 같은 모델이 같은 종목을 두 버전에서 샀으면 먼저 산 주식부터 판 것으로 봅니다. 한 모델이 하루에 두 버전의 주식을 거래하면 수수료는 거래금액, 세금은 매도금액 비율로 나눕니다. 그날 수익률은 이전 버전의 성과를 먼저, 새 버전의 성과를 그다음에 반영합니다.</p>
      <p><strong>승률</strong> 체결이 있던 날 가운데 비용을 뺀 그날 성과가 이익인 날의 비율입니다. <strong>실제 매매일</strong>은 그 버전의 주식이 체결된 날이라, 전환 뒤의 이월분 매도일도 매수한 버전에 셉니다. 그래서 두 버전의 매매일 합은 전체보다 많을 수 있습니다.</p>
      <p><strong>모델별 기여도</strong> 그 모델의 손익이 누적 수익률에 보탠 크기(%p)입니다. 모델별 값을 더하면 누적 수익률과 같습니다(반올림 차이 제외).</p>
      ${stops ? '<p><strong>의도적 운영 중단</strong> 추천을 일부러 멈춘 날입니다. 추천 실행 실패와 구분하며, 당시 쓰던 버전의 거래일(신규 매수 없음)로 셉니다.</p>' : ''}
      <p>아직 확정된 거래일이 없는 버전은 0%로 쓰지 않고 ‘운용 예정’이나 ‘집계 전’으로 표시합니다. 주식 연구의 모의 성과는 시작일과 계산이 다르므로 섞지 않습니다.</p>
    </div></details></div>`;
}

function monthsHtml(cap: Capital, sv?: Versions) {
  if (!cap.months?.length) return '';
  const goal = cap.monthGoalPct ?? 3;
  const rows = cap.months.map((m) => {
    const [y, mo] = m.month.split('-');
    const parts = (sv?.versions ?? []).flatMap((v) => v.months.filter((x) => x.month === m.month).map((x) => ({ id: v.id, ...x })));
    // More than one version in the month: each one's part of it, without a goal verdict.
    const partRows = parts.length < 2 ? '' : parts.map((x) => `<tr class="part"><th scope="row" class="month">${esc(x.id)} 구간<small>${esc(dot(x.from))}~${esc(dot(x.through))}</small></th>
      <td class="num" data-label="구간 순손익">${pnlHtml(x.total)}</td>
      <td class="num" data-label="구간 수익률">${pctHtml(x.pct)}</td>
      <td class="num" data-label="최대낙폭">${DASH}</td>
      <td class="goal" data-label="월 목표">부분 기간 · 평가 안 함</td>
      <td data-label="집계 상태">${DASH}</td></tr>`).join('');
    const verdict = m.partial ? '평가 제외(부분 운용)' : m.status !== 'closed' || m.goalMet === null ? '확정 전' : m.goalMet ? '달성' : '미달';
    return `<tr><th scope="row" class="month">${esc(`${y}년 ${Number(mo)}월`)}${m.partial && m.from ? `<small>부분 운용 · ${esc(dot(m.from))}부터</small>` : ''}</th>
      <td class="num" data-label="월간 순손익">${pnlHtml(m.net)}</td>
      <td class="num" data-label="월간 수익률">${pctHtml(m.pct)}</td>
      <td class="num" data-label="월간 최대낙폭">${pctHtml(m.mddPct)}</td>
      <td class="goal" data-label="월 목표 ${esc(goal)}%">${esc(verdict)}</td>
      <td data-label="집계 상태">${tagText(MONTH_STATUS[m.status], m.status === 'open')}</td></tr>${partRows}`;
  }).join('');
  return `<div class="lp-months"><h3>월별 성과</h3>
    <table><caption class="sr-only">월별 실전 성과 (최신순)</caption>
      <thead><tr><th scope="col">연월</th><th scope="col" class="num">월간 순손익</th><th scope="col" class="num">월간 수익률</th><th scope="col" class="num">월간 최대낙폭</th><th scope="col">월 목표 ${esc(goal)}%</th><th scope="col">집계 상태</th></tr></thead>
      <tbody>${rows}</tbody></table>
    <p class="lp-account-period">비용 차감 후 · 이월 평가손익 변동 포함 · 월 목표 ${esc(goal)}%는 비교용이며 매매에 쓰지 않습니다.</p></div>`;
}

// ---------------------------------------------------------------- 날짜별 기록
export function recordsHtml(ix: Index | null, research: LiveResearchDay[], failed: boolean): { html: string; count: number } {
  if (!ix) return { html: empty(failed ? '날짜별 기록 연결 실패' : '날짜별 기록 확인 중'), count: 0 };
  const dates = [...modelRowsByDate(ix)].sort(([a], [b]) => b.localeCompare(a));
  const items = dates.map(([date, rows]) => {
    const version = ix.days.find((d) => d.date === date)?.strategyVersion;
    const lines = liveModels.filter((model) => rows.has(model.id)).map((model) => `<li><a href="${esc(modelLink(date, model))}">
      <span class="model">${esc(model.short)}</span><span class="picks">${picksCell(runFor(research, date, model))}</span>
    </a></li>`).join('');
    return `<li><a class="day-date" href="${esc(dayLink(date))}"><time datetime="${esc(date)}">${esc(date.replaceAll('-', '. '))}. (${esc(dow(date))})</time>${version ? ` <small class="lp-ver">전략 ${esc(version)}</small>` : ''}</a>
      <ul class="runs">${lines}</ul></li>`;
  });
  return { html: items.length ? `<ol class="days">${items.join('')}</ol>` : empty('아직 운영일이 없습니다'), count: dates.length };
}

// ---------------------------------------------------------------- date · model detail
type Step = { label: string; state: 'done' | 'current' | 'failed' | 'todo' | 'skip'; note: string; at?: string };
/** 매수 대기 → 매수 시도 → 주문 접수 → 체결 → 보유 → 청산 조건 감시 → 매도 주문 → 청산, from the records only. */
function actionSteps(t: Trade | undefined, d: Day, s: Snapshot, live: boolean): Step[] {
  const evs = (s.records.find((r) => r.symbol === t?.symbol)?.events ?? []).filter((e) => kstDay(Date.parse(e.at)) === d.date);
  const at = (...st: string[]) => evs.find((e) => e.status && st.includes(e.status))?.at;
  const obs = evs.filter((e) => e.id?.startsWith('o'));
  const steps: Step[] = [];
  const cur = (cond: boolean) => (cond && live ? 'current' : 'done') as Step['state'];
  steps.push({ label: '매수 대기', state: d.pick || t ? 'done' : d.pickStatus === 'waiting' ? cur(true) : 'failed', note: d.pick ? `${d.pick.name ?? d.pick.symbol} 매수 대상` : d.pickStatus === 'waiting' ? '추천 확인 전' : resultDetail(d.result, d.reason) ?? '추천 없음', at: at('planned') });
  if (!t || t.orderQty === null || t.orderState === 'planned') {
    if (d.result === 'not_attempted' || d.result === 'no_pick' || d.result === 'pick_failed') steps.push({ label: '매수 시도', state: 'failed', note: `미매수 · ${resultDetail(d.result, d.reason) ?? '사유 미확인'}` });
    else steps.push({ label: '매수 시도', state: cur(true), note: t?.orderQty ? `시가 단일가 ${shares(t.orderQty)} 주문 예정` : '주문 예정', at: at('planned') });
    return steps;
  }
  if (t.orderState === 'not_sent') { steps.push({ label: '매수 시도', state: 'failed', note: '주문 미전송 · 실행 실패' }); return steps; }
  steps.push({ label: '매수 시도', state: 'done', note: `${shares(t.orderQty)} 지정가 주문 전송` });
  if (t.orderState === 'rejected') { steps.push({ label: '주문 접수', state: 'failed', note: '증권사 거절 · 0주', at: at('rejected') }); return steps; }
  if (t.orderState === 'unconfirmed') { steps.push({ label: '주문 접수', state: cur(true), note: '접수 결과 확인 중 · 재전송 없음', at: at('unconfirmed') }); return steps; }
  steps.push({ label: '주문 접수', state: t.orderState === 'buy_submitted' ? cur(true) : 'done', note: t.orderState === 'buy_submitted' ? '접수 · 체결 전' : '증권사 접수', at: at('buy_submitted') });
  if (t.orderState === 'buy_submitted') return steps;
  const rest = Math.max(0, (t.orderQty ?? 0) - t.filledQty - t.cancelledQty);
  const cancel = t.cancelState === 'requested' ? ` · 잔량 ${shares(rest)} 취소 확인 중` : t.cancelState === 'confirmed' && t.cancelledQty ? ` · 잔량 ${shares(t.cancelledQty)} 취소 확인` : '';
  if (!t.filledQty) { steps.push({ label: '체결', state: 'failed', note: `0주 체결 · 미체결${cancel}`, at: at('cancel_confirmed', 'unfilled') }); return steps; }
  const partial = t.filledQty < (t.orderQty ?? 0);
  steps.push({ label: partial ? '일부 체결' : '체결', state: t.orderState === 'buy_partial' || t.orderState === 'cancel_requested' ? cur(true) : 'done',
    note: `${t.filledQty}/${t.orderQty}주 · 평균 매수가 ${won(t.avgBuyPrice)} · ${won(t.buyAmount)}${cancel}`, at: at('buy_partial', 'holding') });
  const holdingNow = t.heldAfter > 0 && t.sellOrderQty === null;
  steps.push({ label: '보유', state: cur(holdingNow), note: `${shares(t.filledQty)} 보유${t.heldAfter && !holdingNow ? ` → 마감 ${shares(t.heldAfter)}` : ''}` });
  steps.push({ label: '청산 조건 감시', state: cur(holdingNow), note: `−1.5%·+3% 관찰만 · 주문 아님${obs.length ? ` · ${obs.map((e) => `${kstClock(e.at, 5)} ${e.text.startsWith('+3') ? '+3%' : '−1.5%'} 도달`).join(', ')}` : ''}`, at: obs[0]?.at });
  if (t.sellOrderQty === null) return steps;
  const sellLive = t.heldAfter > 0 && t.sellCancelState !== 'confirmed';
  steps.push({ label: '매도 주문', state: cur(sellLive && !t.sellQty), note: `${shares(t.sellOrderQty)} 종가 단일가 · 접수${t.sellQty ? ` · ${t.sellQty}/${t.sellOrderQty}주 체결` : ' · 체결 전'}`, at: at('sell_submitted') });
  if (!t.heldAfter) steps.push({ label: '청산', state: 'done', note: `${shares(t.sellQty)} 매도 · 평균 매도가 ${won(t.avgSellPrice)} · ${won(t.sellAmount)}`, at: at('closed') });
  else if (t.sellCancelState === 'confirmed') steps.push({ label: '청산', state: 'failed', note: `${shares(t.sellQty)} 매도 · ${shares(t.heldAfter)} 다음 거래일 이월`, at: at('carried') });
  else steps.push({ label: '청산', state: cur(true), note: t.sellQty ? `일부 매도 ${t.sellQty}/${t.sellOrderQty}주` : '체결 대기' });
  return steps;
}
const stepsHtml = (steps: Step[], live: boolean) => `<ol class="lp-steps${live ? ' is-live' : ''}">${steps.map((s) =>
  `<li class="is-${s.state}"${s.state === 'current' ? ' aria-current="step"' : ''}><span class="lp-dot" aria-hidden="true"></span><b>${esc(s.label)}</b>${s.at ? ` <time datetime="${esc(s.at)}">${esc(kstClock(s.at))}</time>` : ''}<small>${esc(s.note)}</small>${s.state === 'failed' ? '<span class="sr-only"> (중단)</span>' : ''}</li>`).join('')}</ol>`;

export function dayDetailHtml(date: string, archive: Snapshot | null, research: LiveResearchDay[], requestedEvent: string | null,
  nav: { prev?: string; next?: string; today: string; failed: boolean; selected?: string | null }): string {
  const scoped = liveModels.map((model) => ({ model, data: modelArchive(archive, date, model.id) }));
  const matches = requestedEvent ? scoped.filter(({ data }) => eventsOf(data, date).some((e) => e.id === requestedEvent)) : [];
  const selected = scoped.find(({ model }) => model.id === nav.selected);
  const active = selected ?? (matches.length === 1 ? matches[0] : null) ?? scoped.find(({ data }) => data)
    ?? scoped.find(({ model }) => model.since === date) ?? scoped[0]!;
  const { model, data: s } = active;
  const focus = selected || matches.length === 1 ? requestedEvent : null;
  const r = runFor(research, date, model);
  const d = s?.summary ?? null, op = s?.operation;
  const live = !!d && isLive(d, op);
  const link = d ? linkOf(r, d) : null;
  const run = r?.run;
  const slug = model.id;
  const status = d ? resultLabel(d.result) : s?.records.length ? '실전 기록 수신' : nav.failed && nav.today >= model.since ? '연결 확인 중' : modelWaiting(model, date, nav.today);
  const selector = `<nav class="lp-model-switch" aria-label="날짜별 운용 모델">${scoped.map(({ model: m }) =>
    `<a href="${esc(modelLink(date, m, matches.length > 1 ? requestedEvent ?? undefined : undefined))}"${m.id === slug ? ' aria-current="page"' : ''}>${esc(m.name)}</a>`).join('')}</nav>`;
  const events = eventsOf(s, date);
  const f = focus ? events.find((e) => e.id === focus) : undefined;
  const meta = `<dl class="meta-grid">
      <div><dt>운영 모델</dt><dd>${esc(run?.name ?? model.name)}${run ? ` <small>${esc(run.model)}</small>` : ''}</dd></div>
      ${d?.strategyVersion ? `<div><dt>전략 버전</dt><dd>${esc(d.strategyVersion)} <small>${esc(versionName(d.strategyVersion))}</small></dd></div>` : ''}
      <div><dt>실전 상태</dt><dd>${esc(status)}</dd></div>
      <div><dt>기준</dt><dd>${d ? (live && s ? `마지막 확인 ${esc(kstClock(s.updatedAt, 5))} KST` : '그날 마감 기준') : DASH}</dd></div>
      <div><dt>마지막 정상 확인</dt><dd>${s ? esc(formatTime(s.updatedAt)) : DASH}</dd></div>
      <div><dt>마지막 증권사 확인</dt><dd>${s?.brokerCheckedAt ? esc(formatTime(s.brokerCheckedAt)) : DASH}</dd></div>
    </dl>`;
  const banner = f ? `<p class="lp-linked"><span>링크한 사건</span> <strong>${esc(f.who)}</strong> ${f.status ? tag(f.status) : ''} ${esc(kstClock(f.at))} · ${esc(f.text)} <a href="#focus">이력에서 보기 ↓</a></p>` : '';
  // the recommendation of that date's operating model (research record)
  const picks = run ? (run.picks.length ? `<ol class="picks">${run.picks.map((p) => {
      const target = link?.key === 'linked' && link.pick?.ticker === p.ticker;
      const bought = target && d!.trades.some((t) => !t.carry && t.symbol === p.ticker && t.orderQty !== null && t.orderState !== 'planned');
      const order = rankText(p);
      return `<li${target ? ' class="is-target"' : ''}><div class="pick-head"><span class="order">${esc(order)}${target ? (bought ? ' · 실전 대상 · 주문함' : ' · 실전 판단 대상 · 주문 없음') : ''}</span>
        <h3>${esc(p.name)} <small>${esc(p.ticker)}</small></h3><span class="score">${p.score !== null ? `${p.score}<small>점</small>` : '<small>점수 없음</small>'}</span></div>
        <div class="texts">${p.reasons.length ? `<div><h4>선정 이유</h4><ul>${p.reasons.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}${p.risks.length ? `<div><h4>위험</h4><ul>${p.risks.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}${p.conditions.length ? `<div><h4>판단이 바뀌는 조건</h4><ul>${p.conditions.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}</div></li>`;
    }).join('')}</ol>` : `<p class="detail">${esc(run.state.label)}${run.state.note ? ` · ${esc(run.state.note)}` : ''}${run.detail ? ` · ${esc(run.detail)}` : ''}</p>`)
    : `<p class="detail">${esc(linkState(r, null).text)} · ${r && r.models > 0 ? '그날 운영 모델의 추천 기록이 없습니다.' : '그날 장전 추천이 게시되면 표시합니다.'}</p>`;
  const linkNote = link && link.key !== 'linked' && link.text ? `<p class="lp-warn">${esc(link.text)}</p>` : '';
  // the live action on that recommendation
  let action = '';
  if (d) {
    const cand = d.trades.find((t) => !t.carry && (t.symbol === d.pick?.symbol || !d.pick)) ?? d.trades.find((t) => !t.carry);
    const carries = d.trades.filter((t) => t.carry);
    const heroes = stockHeroes(d, op, s!.records);
    const totals = `<dl class="lp-nums"><div><dt>실제 매수금액</dt><dd>${esc(won(d.buyAmount))}</dd></div>
      <div><dt>실제 매도금액</dt><dd>${esc(won(d.sellAmount))}</dd></div>
      ${dailyNetHtml(d)}
      <div><dt>실현손익 <small>비용 전</small></dt><dd>${pnlHtml(d.realizedPnl, d.trades.some(sold))}</dd></div>
      <div><dt>평가손익</dt><dd>${pnlHtml(d.unrealizedPnl)}</dd></div>
      <div><dt>남은 수량</dt><dd>${esc(shares(d.heldAfter))}</dd></div></dl>
      <p class="hint">청산 수익률은 그날 매도된 수량의 실현손익 ÷ 그 수량의 매입원가입니다. 남은 수량의 평가손익과 계좌 전체 수익률은 포함하지 않습니다.</p>
      <p class="hint">비용 ${d.costConfirmed ? `확정 · 수수료 ${esc(won(d.fee))} · 제세금 ${esc(won(d.tax))}` : '미확정 · 장후 보고 후 확정'}${d.reportAt ? ` · 장후 보고 ${esc(formatTime(d.reportAt))}` : ''}</p>`;
    if (model.id !== 'm-claude-sonnet-5') {
      action = `<div class="lp-action"><h3>실전 행동</h3>${holdingsHtml(s)}${d.trades.map((t) => tradeHtml(t, true)).join('')}${totals}</div>`;
    } else action = `<div class="lp-action"><h3>실전 행동</h3>
      <p class="lp-actionhead">${esc(heroes[0]?.name ?? '')}${heroes[0]?.code ? ` <small>${esc(heroes[0].code)}</small>` : ''} ${tagText(heroes[0]?.stage ?? resultLabel(d.result), heroes[0]?.live)}</p>
      ${stepsHtml(actionSteps(cand, d, s!, live), live)}
      ${holdingsHtml(s)}
      ${cand ? tradeHtml(cand) : `<p class="detail">미매수 · ${esc(resultDetail(d.result, d.reason) ?? '사유 미확인')}</p>`}
      ${carries.map((t) => {
        const bd = carryOrigin(s!, t, date);
        const rb = bd ? runFor(research, bd, model) : undefined;
        const lk = bd ? linkState(rb, t.symbol) : null;
        const origin = !bd ? '최초 매수 추천: 미연동 · 최초 매수일을 하나로 특정할 수 없음'
          : lk!.key === 'linked' ? `최초 매수 추천: <a href="${esc(modelLink(bd, model))}">${esc(longDate(bd))} ${esc(rb!.run!.name)} · ${esc(lk!.pick!.name)} ${esc(lk!.pick!.ticker)} · ${esc(rankText(lk!.pick!))}${lk!.pick!.score !== null ? ` ${lk!.pick!.score}점` : ''}</a>${rb!.version ? ` · 전략 ${esc(rb!.version)} 매수분` : ''}`
          : `최초 매수 ${esc(longDate(bd))} · ${esc(lk!.text)}`;
        return `<h3 class="lp-carry">이월 보유 · 매도 우선 — ${esc(t.name ?? t.symbol)} <small>${esc(t.symbol)}</small></h3><p class="lp-origin">${origin}</p>${tradeHtml(t)}`;
      }).join('')}
      ${totals}</div>`;
  }
  const history = `<div class="lp-history"><h3>주문·체결 이력 <small>KST</small></h3>${events.length ? timelineHtml(events, { focus, linkDate: date, model: model.id }) : empty('이날 기록된 사건이 없습니다')}</div>`;
  const section = `<section id="${esc(slug)}" class="model">
      <header class="model-head"><h2>${esc(run?.name ?? model.name)}<span class="role">${s || date >= model.since ? '운용 모델' : '연구 추천'}</span></h2>
        <p class="sessions"><span>장전 ${run ? `${esc(run.state.label)}${run.publishedAt ? ` · ${esc(run.publishedAt)}` : ''}` : esc(linkState(r, null).text)}</span><span>실전 ${esc(status)}</span></p></header>
      ${run ? `<p class="model-id">모델 ${esc(run.model)} · 추천 출처 주식 연구 · 실전 기록 출처 실전 운용 장부</p>` : ''}
      ${linkNote}${picks}${action}${s ? history : ''}
    </section>`;
  const pending = s && !d ? holdingsHtml(s) + s.records.map((record) =>
    `<p class="detail">${esc(record.name)} · ${tag(record.status)} · 주문 ${esc(shares(record.requestedQuantity))} · 체결 ${esc(shares(record.filledQuantity))} · 보유 ${esc(shares(record.heldQuantity))}</p>`).join('') : '';
  const missing = !d ? `<p class="closed"><strong>${esc(status)}</strong>${s ? '모델별 일일 집계 대기' : nav.failed ? '공개 기록에 다시 연결하고 있습니다.' : '이 날짜에 공개된 모델별 주문·체결 기록이 없습니다.'}</p>` : '';
  const ambiguous = !selected && matches.length > 1 ? '<p class="lp-warn">같은 번호의 사건이 있습니다. 위에서 모델을 선택해 주세요.</p>' : '';
  const pager = `<nav class="pager" aria-label="실전 기록 날짜 이동">${nav.prev ? `<a class="btn btn-ghost" href="${esc(modelLink(nav.prev, model))}">← ${esc(longDate(nav.prev))}</a>` : '<span></span>'}${nav.next ? `<a class="btn btn-ghost" href="${esc(modelLink(nav.next, model))}">${esc(longDate(nav.next))} →</a>` : ''}</nav>`;
  return selector + ambiguous + (s ? meta : '') + banner + missing + pending + (s || run ? section : '') + pager;
}

// The V2 research record (paper picks of two models), as the research server wrote it. A file of its own: it is never read
// together with the V1 records or the live result, so nothing here can be added to them. Missing file = 집계 전.
import { formatPct, isPct } from './research';

export interface V2Day { date: string; kind: 'pick' | 'none' | 'failed' | 'open'; final: boolean; grossPct: number | null; netPct: number | null; grossCumPct: number | null; netCumPct: number | null; ticker?: string; name?: string; open?: number; close?: number }
export interface V2Figures { cumPct: number | null; meanPct: number | null; medianPct: number | null; winPct: number | null; profitFactor: number | null; mddPct: number | null; losingStreak: number; exBest3Pct: number | null; months: Record<string, number> }
export interface V2Stats { days: number; picks: number; none: number; failed: number; open: number; smallSample: boolean; gross: V2Figures; net: V2Figures }
export interface V2Pick { rank: number; ticker: string; name: string; selector: string; score: number; confidence: string; reasons: string[]; risks: string[] }
export interface V2Run { date: string; status: 'published' | 'no-picks' | 'withheld' | 'failed' | 'pending'; publishedAt?: string; detail?: string; noPickReason?: string; picks: V2Pick[]; first?: V2Day; second?: V2Day }
export interface V2Model { key: string; label: string; model: string; days: V2Run[]; stats?: { first: V2Stats; second: V2Stats } }
export interface CompareFigures { cumPct: number | null; meanPct: number | null; medianPct: number | null; winPct: number | null; profitFactor: number | null; mddPct: number | null; exBest1Pct: number | null; exBest3Pct: number | null }
export interface CompareRow { key: string; label: string; days: number; picks: number; none: number; failed: number; open: number; failPct: number; gross: CompareFigures; net: CompareFigures; vsMarketPct?: number | null; vsCandidatesPct?: number | null }
export interface V1V2 {
  start: string; plannedDays: number; plannedEnd: string | null; through: string | null; elapsed: number; normalDays?: { v1: number; v2: number };
  rows: CompareRow[]; fills: CompareRow[]; days: { date: string; sonnet: string; fable: string; gpt: string; qwen: string }[];
}
export interface V2Record {
  strategy: string; firstDay: string; startDate: string | null; models: V2Model[];
  candidates: { date: string; status: string; list: { name: string; ticker: string; selector: string; score: number }[] } | null;
  groups: { key: string; label: string; stats: V2Stats; last: V2Day }[];
  compare?: V1V2 | null;
  pretest?: { date: string; at: string; note: string; models: { label: string; picks: string[] }[] };
}
const files = import.meta.glob<V2Record>(['../../data/v2-research.json', '../../tests/fixtures/v2-research.json'], { eager: true, import: 'default' });
const fixtures = process.env.RESEARCH_SOURCE === 'fixtures';
export const v2Record: V2Record | null = files[fixtures ? '../../tests/fixtures/v2-research.json' : '../../data/v2-research.json'] ?? null;

export const V2_STATUS = { published: '추천', 'no-picks': '추천 없음', withheld: '검증 탈락', failed: '실행 실패', pending: '발표 대기' } as const;
export const RANKS = [['1', 'first', '1순위'], ['2', 'second', '2순위']] as const;
export const COSTS = [['gross', '비용 전'], ['net', '비용 후 추정']] as const;
export const tone = (v?: number | null) => (isPct(v) && v !== 0 ? (v > 0 ? 'up' : 'down') : undefined);
export const pctText = (v: number | null | undefined, none = '집계 전') => (isPct(v) ? formatPct(v) : v === null ? '미확정' : none);
export const md = (d: string) => d.slice(5).replace('-', '.');

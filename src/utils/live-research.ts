import { liveModels } from './live-models';
import { getResearchDays, premarketState, formatStamp, tableNames, displayName, modelSlug, homePicks } from './research';

export type LiveResearchDay = {
  date: string;
  modelId: string;
  market: string;
  version: string | null;  // strategy version of that morning's run
  models: number;  // runs of any model that day (0 = nothing published yet)
  run: null | {
    model: string; slug: string; name: string; publishedAt: string | null; published: boolean;
    state: { key: string; label: string; note: string | null }; detail: string | null;
    top: string | null;  // ticker of the final first pick (what the executor buys)
    picks: { name: string; ticker: string; score: number | null; rank: number | null; order: number; reasons: string[]; risks: string[]; conditions: string[] }[];
  };
};

export async function liveResearchDays(): Promise<LiveResearchDay[]> {
  const days = await getResearchDays();
  return days.flatMap((d) => liveModels.map((model) => {
    const info = { date: d.id, modelId: model.id, market: d.data.market, version: d.data.strategyVersion ?? null, models: d.data.models.length };
    const run = d.data.models.find((m) => modelSlug(m.model) === model.id);
    if (!run) return { ...info, run: null };
    const st = premarketState(run);
    return {
      ...info,
      run: {
        model: run.model, slug: modelSlug(run.model), name: tableNames(d.data.models).get(run.model) ?? displayName(run),
        publishedAt: run.premarket.publishedAt ? formatStamp(run.premarket.publishedAt, false) ?? null : null,
        published: run.premarket.status === 'published', state: { key: st.key, label: st.label, note: st.note ?? null },
        detail: run.premarket.detail ?? null, top: homePicks(run)[0]?.ticker ?? null,
        picks: run.premarket.picks.map((p) => ({ name: p.name, ticker: p.ticker, score: p.score ?? null, rank: p.finalRank ?? p.rank ?? null, order: p.order,
          reasons: p.reasons, risks: p.risks, conditions: p.changeConditions })),
      },
    };
  }));
}

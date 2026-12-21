import { describe, expect, it } from 'vitest';
import * as M from './data/metrics';
import { generate } from './data/generate';

const L = M.ALL;
describe('dataset', () => {
  it('is deterministic', () => {
    expect(JSON.stringify(generate())).toBe(JSON.stringify(L));
  });
  it('has 175 records over 12 cohorts', () => {
    expect(L.length).toBe(175);
    const months = new Set(M.real(L).map((a) => new Date(a.signedAt).getUTCMonth()));
    expect(months.size).toBe(12);
  });
  it('reconciles CRM vs Billing to the dollar', () => {
    const r = M.reconStats(L);
    expect([r.crm.n, r.crm.mrr]).toEqual([140, 158400]);
    expect([r.paying.n, r.paying.mrr]).toEqual([118, 134800]);
    const want: Record<string, [number, number]> = {
      'Failed Payments / Past Due': [6, 6494], 'Paused Accounts Marked Live in CRM': [5, 5495], 'Unlogged Cancellations': [4, 4596],
      'Free Trials & Replacement Comps': [3, 2997], 'Billing Cycle Timing Lags': [2, 1998], 'Duplicate CRM Records': [2, 2020],
    };
    for (const c of r.cats) expect([c.n, c.mrr]).toEqual(want[c.cat]);
    expect(r.residual).toBe(0);
    expect(r.unexplained.length).toBe(0);
    expect(r.ledger.length).toBe(22);
  });
  it('story 1: specialist matching bottleneck', () => {
    const s = M.pipelineStats(L).role;
    const spec = s.find((x) => x.group === 'Specialist roles')!, gen = s.find((x) => x.group === 'General VA')!;
    expect(spec.breachRate).toBeCloseTo(0.62, 5);
    expect(spec.medianMatch).toBe(31);
    expect(gen.medianMatch).toBe(11);
  });
  it('story 2: 72h activation cliff is 3.2x', () => {
    const i = M.indicatorStats(L)[0];
    expect(i.no.rate / i.yes.rate).toBeCloseTo(3.2, 5);
  });
  it('story 3: Pod B holds 3 of 4 unlogged and the lowest Day-7 rate', () => {
    const r = M.reconStats(L);
    expect(r.pods.find((p) => p.pod === 'B')!.unlogged).toBe(3);
    const low = [...r.pods].sort((a, b) => a.d7Rate - b.d7Rate)[0];
    expect(low.pod).toBe('B');
  });
  it('story 4: Outbound SMB month-1 churn above Referral', () => {
    const cs = M.channelSegmentM1(L);
    const ob = cs.find((x) => x.key === 'Outbound · SMB')!;
    const ref = cs.filter((x) => x.channel === 'Referral');
    const refRate = ref.reduce((s, x) => s + x.m1, 0) / ref.reduce((s, x) => s + x.n, 0);
    expect(ob.m1Rate).toBeGreaterThan(refRate * 3);
    const refRep = ref.reduce((s, x) => s + x.repRate * x.n, 0) / ref.reduce((s, x) => s + x.n, 0);
    expect(ob.repRate).toBeGreaterThan(refRep);
  });
  it('KPI strip matches recon and stays consistent under every filter', () => {
    const k = M.execKpis(L);
    expect(k.paying.mrr).toBe(134800);
    expect(k.variance).toEqual({ n: 22, mrr: 23600 });
    for (const pod of ['A', 'B', 'C', 'D'] as const) {
      const sub = M.applyFilters(L, { ...M.DEFAULT_FILTERS, pod });
      const r = M.reconStats(sub);
      expect(r.residual).toBe(0);
      expect(M.execKpis(sub).variance.mrr).toBe(r.cats.reduce((s, c) => s + c.mrr, 0));
    }
    const segs = (['SMB', 'Mid-Market'] as const).map((segment) => M.applyFilters(L, { ...M.DEFAULT_FILTERS, segment }));
    expect(segs.reduce((s, x) => s + M.execKpis(x).paying.mrr, 0)).toBe(134800);
    expect(segs.reduce((s, x) => s + M.execKpis(x).variance.mrr, 0)).toBe(23600);
    for (const x of segs) expect(M.reconStats(x).residual).toBe(0);
    const parts = (['PT', 'FT', 'SPEC', 'EXEC'] as const).map((tier) => M.execKpis(M.applyFilters(L, { ...M.DEFAULT_FILTERS, tier })).paying.mrr);
    expect(parts.reduce((a, b) => a + b, 0)).toBe(134800);
  });
  it('weekly brief and what-if compute', () => {
    const md = M.briefMarkdown(L, 'All');
    expect(md).toContain('$134,800');
    expect(md).toContain('## Fix first');
    const w0 = M.whatIf(L, { matchCut: 0, recoverPct: 0, actLift: 0 });
    expect(w0.total).toBe(0);
    const w1 = M.whatIf(L, { matchCut: 10, recoverPct: 50, actLift: 10 });
    expect(w1.arr2).toBe(0.5 * 6494 * 12);
    expect(w1.arr1).toBeGreaterThan(0);
    expect(w1.arr3).toBeGreaterThan(0);
  });
});

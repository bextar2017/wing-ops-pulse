import { useMemo, useState } from 'react';
import { ArrowRight, ClipboardCopy, Sparkles } from 'lucide-react';
import type { Account } from '../data/types';
import { bottlenecks, execKpis, hrs, pct, usd, whatChanged, whatIf, day, ANCHOR } from '../data/metrics';
import { Delta, Kpi, PageTitle, Panel, Badge } from '../components/ui';

export default function Brief({ list, go, onCopy }: { list: Account[]; go: (tab: string) => void; onCopy: () => void }) {
  const k = useMemo(() => execKpis(list), [list]);
  const changes = useMemo(() => whatChanged(list), [list]);
  const top = useMemo(() => bottlenecks(list).slice(0, 3), [list]);
  const lead = top[0];
  return (
    <div>
      <PageTitle
        kicker={`Weekly Executive Brief · week ending Fri ${day(ANCHOR)}, 2026`}
        title={lead ? <>Fix first: {lead.title}</> : 'No open bottlenecks in this filter'}
      >
        {lead ? `${usd(lead.mrr)} of monthly revenue is tied up here. ${lead.why}` : 'Widen the filters to see bottlenecks.'}
      </PageTitle>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        <Kpi testId="kpi-mrr" label="Active paying MRR" value={usd(k.paying.mrr)} sub={<><Delta v={k.paying.mrr - k.payingLW.mrr} fmt={usd} /> · {k.paying.n} accts</>} />
        <Kpi testId="kpi-sla" label="48h go-live SLA rate" value={pct(k.sla.rate)} tone={k.sla.rate < 0.8 ? 'bad' : undefined} sub={`${k.sla.ok} of ${k.sla.n} go-lives · this week ${k.slaWeek.ok}/${k.slaWeek.n}`} />
        <Kpi testId="kpi-median" label="Median time to go-live" value={hrs(k.medianGoLive)} sub={`This week: ${hrs(k.medianWeek)}`} />
        <Kpi testId="kpi-d90" label="Day-90 logo retention" value={pct(k.d90.rate, 1)} sub={<><Delta v={(k.d90.rate - k.d90LW.rate) * 100} fmt={(n) => n.toFixed(1) + ' pts'} /> · {k.d90.n} matured</>} />
        <Kpi testId="kpi-variance" label="CRM vs Billing variance" value={usd(k.variance.mrr)} tone={k.variance.mrr > 0 ? 'warn' : 'good'} sub={<>{k.variance.n} accts · <Delta v={k.variance.mrr - k.varianceLW.mrr} fmt={usd} goodWhenUp={false} /></>} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-5">
        <Panel
          className="lg:col-span-2"
          title="What changed this week"
          sub="Written from the filtered data, Dec 12 to Dec 18"
          right={
            <button onClick={onCopy} className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-accent px-3.5 text-[14px] font-medium" style={{ color: "var(--panel)" }}>
              <ClipboardCopy size={16} /> Copy Weekly Brief
            </button>
          }
        >
          <ul className="space-y-2.5" data-testid="changes">
            {changes.map((c, i) => (
              <li key={i} className="flex gap-2.5 text-[14px] leading-snug">
                <span className="mt-[7px] h-1.5 w-1.5 flex-none rounded-full bg-accent" />
                <span>{c}</span>
              </li>
            ))}
          </ul>
        </Panel>

        <div className="lg:col-span-3">
          <h3 className="mb-2 text-[15px] font-semibold">Top 3 bottlenecks to fix first</h3>
          <div className="grid gap-3" data-testid="bottlenecks">
            {top.map((b, i) => (
              <div key={b.key} className="rounded-xl border border-line bg-panel p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="flex items-baseline gap-2.5">
                    <span className="tnum text-[13px] font-semibold text-muted">#{i + 1}</span>
                    <h4 className="text-[15px] font-semibold leading-snug">{b.title}</h4>
                  </div>
                  <div className="text-right">
                    <div className="tnum text-[20px] font-semibold text-bad">{usd(b.mrr)}</div>
                    <div className="text-[12px] text-muted">{b.mrrLabel}</div>
                  </div>
                </div>
                <p className="mt-1.5 text-[14px] text-muted">{b.why}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <Badge tone="accent">Stage: {b.stage}</Badge>
                  <Badge>Owner: {b.team}</Badge>
                </div>
                <p className="mt-2 text-[14px]"><span className="font-medium">Intervention:</span> {b.fix}</p>
                <button onClick={() => go(b.tab)} className="mt-1 inline-flex min-h-[44px] items-center gap-1 text-[14px] font-medium text-accent">
                  See the evidence <ArrowRight size={15} />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>

      <WhatIf list={list} />
    </div>
  );
}

function WhatIf({ list }: { list: Account[] }) {
  const [matchCut, setMatchCut] = useState(10);
  const [recoverPct, setRecover] = useState(50);
  const [actLift, setAct] = useState(10);
  const w = useMemo(() => whatIf(list, { matchCut, recoverPct, actLift }), [list, matchCut, recoverPct, actLift]);
  const rows = [
    {
      id: 'wi-match', label: 'Cut Specialist matching time by', value: matchCut, set: setMatchCut, min: 0, max: 24, step: 1, unit: 'h', arr: w.arr1,
      note: `${w.avoided} of ${w.specBreaches} Specialist breaches would have landed inside 48h. Late go-lives churned ${pct(w.rB)} in months 1–3 vs ${pct(w.rOK)} on time.`,
    },
    {
      id: 'wi-fail', label: 'Recover failed payments', value: recoverPct, set: setRecover, min: 0, max: 100, step: 5, unit: '%', arr: w.arr2,
      note: `${usd(w.failed)} MRR is past due today.`,
    },
    {
      id: 'wi-act', label: 'Lift first-task-in-72h rate by', value: actLift, set: setAct, min: 0, max: 30, step: 1, unit: ' pts', arr: w.arr3,
      note: `Non-activated accounts churn ${pct(w.rNo, 1)} in months 1–3 vs ${pct(w.rYes, 1)} activated, on about ${Math.round(w.yearlyGoLives)} go-lives a year.`,
    },
  ];
  return (
    <Panel
      className="mt-4"
      title={<span className="inline-flex items-center gap-2"><Sparkles size={16} className="text-accent" /> What-If ARR impact estimator</span>}
      sub="Move a slider to test an intervention. Estimates use this filter's own churn rates and average MRR."
      right={<div className="text-right"><div className="text-[12px] text-muted">Estimated ARR protected or recovered</div><div data-testid="whatif-total" className="tnum text-[28px] font-semibold text-accent">{usd(w.total)}</div></div>}
    >
      <div className="grid gap-4 md:grid-cols-3">
        {rows.map((r) => (
          <div key={r.id} className="rounded-lg bg-sunk p-3.5">
            <label htmlFor={r.id} className="flex items-baseline justify-between gap-2 text-[14px] font-medium">
              <span>{r.label}</span>
              <span className="tnum text-accent">{r.value}{r.unit}</span>
            </label>
            <input id={r.id} type="range" min={r.min} max={r.max} step={r.step} value={r.value} onChange={(e) => r.set(Number(e.target.value))} />
            <div className="tnum text-[20px] font-semibold" data-testid={`${r.id}-arr`}>{usd(r.arr)} <span className="text-[13px] font-normal text-muted">ARR</span></div>
            <p className="mt-1 text-[13px] text-muted">{r.note}</p>
          </div>
        ))}
      </div>
      <p className="mt-3 text-[13px] text-muted">Assumes a retained account stays for 12 months at its starting MRR. Directional only; this is synthetic data.</p>
    </Panel>
  );
}

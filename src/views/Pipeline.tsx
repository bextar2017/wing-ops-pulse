import { useMemo } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { Account } from '../data/types';
import { pipelineStats, hrs, pct, usd, STAGES, SLA_H, execKpis, STEPS } from '../data/metrics';
import { TIER_SHORT } from '../data/generate';
import { Badge, ClickRow, Empty, Kpi, PageTitle, Panel, Td, Th, tip } from '../components/ui';

export default function Pipeline({ list, onOpen }: { list: Account[]; onOpen: (a: Account) => void }) {
  const s = useMemo(() => pipelineStats(list), [list]);
  const k = useMemo(() => execKpis(list), [list]);
  const spec = s.role.find((r) => r.group === 'Specialist roles')!;
  const gen = s.role.find((r) => r.group === 'General VA')!;
  const maxN = Math.max(1, s.funnel[0].n);
  const p90 = useMemo(() => {
    const v = s.golive.map((a) => (a.liveAt! - a.signedAt) / 3_600_000).sort((a, b) => a - b);
    return v.length ? v[Math.min(v.length - 1, Math.ceil(0.9 * v.length) - 1)] : NaN;
  }, [s]);
  const worstStep = [...s.steps].sort((a, b) => b.breachesDriven - a.breachesDriven)[0];
  return (
    <div>
      <PageTitle kicker="Onboarding Pipeline · 48h go-live SLA" title={Number.isFinite(spec.breachRate) ? `${pct(spec.breachRate)} of Specialist-role go-lives miss the 48h promise` : `${pct(k.sla.rate)} of go-lives land inside 48h`}>
        {worstStep && worstStep.breachesDriven > 0 ? `${worstStep.name} drives ${worstStep.breachesDriven} of ${s.golive.filter((a) => (a.liveAt! - a.signedAt) / 3_600_000 > SLA_H).length} SLA breaches. Owner: ${worstStep.owner === 'Customer Success' && worstStep.name === 'Client intake' ? 'Sales and CS' : worstStep.owner}.` : 'No SLA breaches in this filter.'}
      </PageTitle>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="48h SLA rate" value={pct(k.sla.rate)} tone={k.sla.rate < 0.8 ? 'bad' : undefined} sub={`${k.sla.n - k.sla.ok} breaches of ${k.sla.n}`} />
        <Kpi label="Median time to go-live" value={hrs(k.medianGoLive)} sub={`P90 ${hrs(p90)}`} />
        <Kpi testId="kpi-stalled" label="Stalled right now" value={s.stalled.length} tone={s.stalled.length ? 'bad' : 'good'} sub={`${usd(s.stalled.reduce((x, y) => x + y.a.basePrice, 0))} MRR waiting`} />
        <Kpi label="In pipeline, on track" value={s.onTrack.length} sub="Under 48h and under 18h in stage" />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-5">
        <Panel className="lg:col-span-3" title="Six-stage funnel" sub="Accounts that reached each stage, and hours spent getting to the next one">
          <div className="space-y-2">
            {s.funnel.map((f, i) => {
              const step = s.steps[i];
              const conv = i === 0 ? 1 : f.n / Math.max(1, s.funnel[i - 1].n);
              return (
                <div key={f.name}>
                  <div className="flex items-baseline justify-between gap-2 text-[14px]">
                    <span className="font-medium">{f.name}</span>
                    <span className="tnum text-muted">{f.n}{i > 0 && <> · {pct(conv, 1)}</>}</span>
                  </div>
                  <div className="mt-1 h-3 rounded bg-sunk">
                    <div className="h-3 rounded bg-accent" style={{ width: `${(f.n / maxN) * 100}%` }} />
                  </div>
                  {step && (
                    <div className="tnum mt-1 flex flex-wrap gap-x-3 gap-y-0.5 pl-3 text-[12px] text-muted">
                      <span>↓ {step.name}</span>
                      <span>median {hrs(step.median)}</span>
                      <span className={step.p90 > 18 ? 'text-bad' : ''}>P90 {hrs(step.p90)}</span>
                      {step.breachesDriven > 0 && <span className="text-bad">{step.breachesDriven} breaches</span>}
                      {step.waiting > 0 && <span>{step.waiting} waiting now</span>}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </Panel>

        <Panel id="role-compare" className="lg:col-span-2" title="Specialist roles vs General VA" sub="Go-lives in this filter">
          <div className="grid grid-cols-2 gap-3">
            {[gen, spec].map((r) => (
              <div key={r.group} className="rounded-lg bg-sunk p-3">
                <div className="text-[13px] font-medium">{r.group}</div>
                <div className="text-[12px] text-muted">{r.group === 'General VA' ? '$699 – $999 / mo' : '$1,499 – $1,999 / mo'}</div>
                <div className={`tnum mt-2 text-[24px] font-semibold ${r.breachRate > 0.4 ? 'text-bad' : ''}`} data-testid={`breach-${r.group === 'General VA' ? 'gen' : 'spec'}`}>{pct(r.breachRate)}</div>
                <div className="text-[12px] text-muted">miss 48h ({r.breaches} of {r.n})</div>
                <div className="tnum mt-2 text-[20px] font-semibold" data-testid={`match-${r.group === 'General VA' ? 'gen' : 'spec'}`}>{hrs(r.medianMatch)}</div>
                <div className="text-[12px] text-muted">median PH Recruiting match</div>
              </div>
            ))}
          </div>
          <MatchBar gen={gen.medianMatch} spec={spec.medianMatch} />
        </Panel>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-5">
        <Panel className="lg:col-span-2" title="Who owns the delay" sub="SLA breaches and current stalls, by the team that held the slowest step">
          <div style={{ height: 250 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={s.teams} layout="vertical" margin={{ left: 8, right: 16, top: 4, bottom: 4 }}>
                <CartesianGrid horizontal={false} />
                <XAxis type="number" allowDecimals={false} tickLine={false} axisLine={false} />
                <YAxis type="category" dataKey="team" width={118} tickLine={false} axisLine={false} />
                <Tooltip {...tip} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="specialist" name="Specialist roles" stackId="a" fill="var(--bad)" />
                <Bar dataKey="general" name="General VA" stackId="a" fill="var(--chart-2)" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel className="lg:col-span-3" title={`Stalled accounts (${s.stalled.length})`} sub={`Over ${SLA_H}h since signing, or over 18h in one stage. Select a row for the timeline.`}>
          {s.stalled.length === 0 ? <Empty>No stalled onboardings in this filter.</Empty> : (
            <div className="scroll -mx-1">
              <table className="w-full min-w-[560px] border-collapse">
                <thead><tr><Th>Account</Th><Th>Stuck at</Th><Th right>In stage</Th><Th right>Since signing</Th><Th>Owner</Th><Th right>MRR</Th></tr></thead>
                <tbody>
                  {s.stalled.map(({ a, stage, inStage, elapsed }) => (
                    <ClickRow key={a.id} onOpen={() => onOpen(a)} label={`Open ${a.company}`}>
                      <Td><div className="font-medium">{a.company}</div><div className="text-[12px] text-muted">{a.id} · {TIER_SHORT[a.tier]}</div></Td>
                      <Td><div>{STEPS[stage - 1]}</div><div className="text-[12px] text-muted">{a.frictionReason}</div></Td>
                      <Td right><span className={inStage > 18 ? 'text-bad' : ''}>{hrs(inStage)}</span></Td>
                      <Td right><span className={elapsed > SLA_H ? 'font-medium text-bad' : ''}>{hrs(elapsed)}</span></Td>
                      <Td><Badge tone={a.frictionTeam === 'PH Recruiting' ? 'bad' : 'neutral'}>{a.frictionTeam}</Badge></Td>
                      <Td right>{usd(a.basePrice)}</Td>
                    </ClickRow>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="mt-2 text-[12px] text-muted">Stages: {STAGES.join(' → ')}</p>
        </Panel>
      </div>
    </div>
  );
}

function MatchBar({ gen, spec }: { gen: number; spec: number }) {
  const scale = 48;
  const rows = [
    { label: 'General VA', v: gen, c: 'var(--chart-2)' },
    { label: 'Specialist', v: spec, c: 'var(--bad)' },
  ];
  return (
    <div className="mt-4">
      <div className="mb-1 text-[12px] text-muted">Median matching hours against the 48h budget</div>
      {rows.map((r) => (
        <div key={r.label} className="mb-1.5 flex items-center gap-2">
          <span className="w-20 text-[12px] text-muted">{r.label}</span>
          <div className="relative h-4 flex-1 rounded bg-sunk">
            <div className="h-4 rounded" style={{ width: `${Math.min(100, ((Number.isFinite(r.v) ? r.v : 0) / scale) * 100)}%`, background: r.c }} />
          </div>
          <span className="tnum w-12 text-right text-[12px]">{hrs(r.v)}</span>
        </div>
      ))}
    </div>
  );
}

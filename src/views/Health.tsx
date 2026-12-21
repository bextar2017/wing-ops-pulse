import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, LabelList, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { Account } from '../data/types';
import { healthRows, indicatorStats, pct, usd, currentMrr } from '../data/metrics';
import { TIER_SHORT } from '../data/generate';
import { Badge, ClickRow, Empty, Kpi, PageTitle, Panel, Td, Th, tip } from '../components/ui';

const tone = (b: string) => (b === 'At-Risk' ? 'bad' : b === 'Watch' ? 'warn' : 'good') as 'bad' | 'warn' | 'good';

export default function Health({ list, onOpen }: { list: Account[]; onOpen: (a: Account) => void }) {
  const rows = useMemo(() => healthRows(list), [list]);
  const ind = useMemo(() => indicatorStats(list), [list]);
  const [showAll, setShowAll] = useState(false);
  const buckets = (['Healthy', 'Watch', 'At-Risk'] as const).map((b) => {
    const ys = rows.filter((r) => r.bucket === b);
    return { b, n: ys.length, mrr: ys.reduce((s, r) => s + currentMrr(r.a), 0) };
  });
  const queue = rows.filter((r) => r.bucket !== 'Healthy').sort((p, q) => currentMrr(q.a) - currentMrr(p.a));
  const shown = showAll ? rows : queue;
  const act = ind[0];
  const ratio = act.no.rate / act.yes.rate;
  const chart = ind.map((i) => ({ name: i.name, good: i.yes.rate * 100, bad: i.no.rate * 100, gl: i.yesLabel, bl: i.noLabel, gn: i.yes.n, bn: i.no.n }));
  const firstTask = rows.filter((r) => r.a.firstTaskH !== null && r.a.firstTaskH <= 72).length;
  const total = Math.max(1, rows.length);
  return (
    <div>
      <PageTitle kicker="Activation & Early-Life Health · days 0–90" title={Number.isFinite(ratio) ? `Clients with no first task in 72h churn ${ratio.toFixed(1)}x as often in months 1–3` : 'Early-life health'}>
        {Number.isFinite(ratio) ? `${pct(act.no.rate, 1)} of non-activated accounts left within 90 days of go-live, against ${pct(act.yes.rate, 1)} of accounts that logged a task in Wing Workspace within 72 hours (${act.no.n} and ${act.yes.n} matured accounts).` : ''}
      </PageTitle>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Accounts in days 0–90" value={rows.length} sub={`${usd(rows.reduce((s, r) => s + currentMrr(r.a), 0))} MRR`} />
        <Kpi label="First task within 72h" value={pct(firstTask / total)} sub={`${firstTask} of ${rows.length}`} />
        <Kpi testId="kpi-atrisk" label="At-Risk" value={buckets[2].n} tone={buckets[2].n ? 'bad' : 'good'} sub={`${usd(buckets[2].mrr)} MRR`} />
        <Kpi label="Watch" value={buckets[1].n} tone={buckets[1].n ? 'warn' : undefined} sub={`${usd(buckets[1].mrr)} MRR`} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-5">
        <Panel className="lg:col-span-2" title="Health score distribution" sub="0–100 from first task, weekly tasks, CSM check-ins, replacements and client response lag">
          <div className="space-y-3">
            {buckets.map((x) => (
              <div key={x.b}>
                <div className="flex items-baseline justify-between text-[14px]">
                  <span className="font-medium">{x.b} <span className="font-normal text-muted">{x.b === 'Healthy' ? '70+' : x.b === 'Watch' ? '45–69' : 'under 45'}</span></span>
                  <span className="tnum text-muted">{x.n} · {usd(x.mrr)}</span>
                </div>
                <div className="mt-1 h-3 rounded bg-sunk"><div className="h-3 rounded" style={{ width: `${(x.n / total) * 100}%`, background: `var(--${tone(x.b)})` }} /></div>
              </div>
            ))}
          </div>
          <div className="mt-4 rounded-lg bg-sunk p-3 text-[13px] text-muted">
            Weights: first task in 72h 30, weekly task volume 25, Day-7 and Day-30 check-ins 20, client response lag 15, replacement requests 10.
          </div>
        </Panel>

        <Panel id="indicators" className="lg:col-span-3" title="Leading indicators vs month 1–3 churn" sub="Matured accounts (live 90+ days). Bars show the share that churned within 90 days of go-live.">
          <div style={{ height: 270 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chart} margin={{ top: 22, right: 8, left: -12, bottom: 0 }} barCategoryGap="22%">
                <CartesianGrid vertical={false} />
                <XAxis dataKey="name" tickLine={false} axisLine={false} interval={0} tick={{ fontSize: 11 }} />
                <YAxis unit="%" tickLine={false} axisLine={false} />
                <Tooltip {...tip} formatter={(v: number, n: string, p: any) => [`${v.toFixed(1)}% (${n === 'Healthy signal' ? p.payload.gn : p.payload.bn} accts)`, n === 'Healthy signal' ? p.payload.gl : p.payload.bl]} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="good" name="Healthy signal" fill="var(--chart-2)" radius={[4, 4, 0, 0]}>
                  <LabelList dataKey="good" position="top" formatter={(v: number) => v.toFixed(0) + '%'} style={{ fill: 'var(--muted)', fontSize: 11 }} />
                </Bar>
                <Bar dataKey="bad" name="Warning signal" fill="var(--bad)" radius={[4, 4, 0, 0]}>
                  <LabelList dataKey="bad" position="top" formatter={(v: number) => v.toFixed(0) + '%'} style={{ fill: 'var(--bad)', fontSize: 11, fontWeight: 600 }} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>
      </div>

      <Panel
        className="mt-4"
        title={showAll ? `All early-life accounts (${rows.length})` : `Intervention queue (${queue.length})`}
        sub={showAll ? 'Lowest score first' : 'Watch and At-Risk accounts, highest MRR first. Select a row for detail.'}
        right={<button onClick={() => setShowAll((x) => !x)} className="min-h-[44px] rounded-lg border border-line px-3 text-[14px] font-medium">{showAll ? 'Show queue only' : 'Show all accounts'}</button>}
      >
        {shown.length === 0 ? <Empty>No early-life accounts need intervention in this filter.</Empty> : (
          <div className="scroll -mx-1">
            <table className="w-full min-w-[640px] border-collapse" id="health-queue">
              <thead><tr><Th>Account</Th><Th right>Score</Th><Th>Top risk signal</Th><Th right>Days live</Th><Th>CSM</Th><Th>Playbook action</Th><Th right>MRR</Th></tr></thead>
              <tbody>
                {shown.map((r) => (
                  <ClickRow key={r.a.id} onOpen={() => onOpen(r.a)} label={`Open ${r.a.company}`}>
                    <Td><div className="font-medium">{r.a.company}</div><div className="text-[12px] text-muted">{TIER_SHORT[r.a.tier]} · {r.a.channel} · {r.a.segment}</div></Td>
                    <Td right><Badge tone={tone(r.bucket)}>{r.score}</Badge></Td>
                    <Td>{r.topSignal}</Td>
                    <Td right>{r.daysLive}</Td>
                    <Td><div>{r.a.csm}</div><div className="text-[12px] text-muted">Pod {r.a.pod}</div></Td>
                    <Td className="text-[13px]">{r.action}</Td>
                    <Td right>{usd(currentMrr(r.a))}</Td>
                  </ClickRow>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}

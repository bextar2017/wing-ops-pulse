import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, ReferenceArea, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { Account } from '../data/types';
import { channelSegmentM1, cohortGrid, d90Retention, d90RetentionCrm, earlyChurn, headlineRetention, pct, real, survival, type CompareBy } from '../data/metrics';
import { Kpi, PageTitle, Panel, tip } from '../components/ui';

const COLORS = ['var(--accent)', 'var(--bad)', 'var(--warn)', 'var(--chart-2)', 'var(--good)'];
const MODES = [
  { k: 'logo', label: 'Logo retention' },
  { k: 'grr', label: 'Revenue: GRR' },
  { k: 'nrr', label: 'Revenue: NRR' },
] as const;

export default function Retention({ list }: { list: Account[] }) {
  const [mode, setMode] = useState<'logo' | 'grr' | 'nrr'>('logo');
  const [by, setBy] = useState<CompareBy>('all');
  const curve = useMemo(() => survival(list, mode, by), [list, mode, by]);
  const grid = useMemo(() => cohortGrid(list, mode), [list, mode]);
  const head = useMemo(() => headlineRetention(list), [list]);
  const cs = useMemo(() => channelSegmentM1(list), [list]);
  const crm = useMemo(() => d90RetentionCrm(list), [list]);
  const truth = useMemo(() => d90Retention(list), [list]);
  const churned = real(list).filter((a) => a.churnedAt !== null);
  const earlyShare = churned.length ? churned.filter(earlyChurn).length / churned.length : NaN;
  const data = curve.rows.map((r) => {
    const o: Record<string, number | null> = { month: r.month as number };
    for (const g of curve.groups) o[g] = r[g] === null ? null : Math.round((r[g] as number) * 1000) / 10;
    return o;
  });
  const ob = cs.find((r) => r.key === 'Outbound · SMB');
  const chartCs = cs.map((r) => ({ ...r, m1: r.m1Rate * 100, rep: r.repRate * 100 }));
  return (
    <div>
      <PageTitle kicker="Retention, Cohorts & Survival" title={Number.isFinite(earlyShare) ? `${pct(earlyShare)} of all cancellations happen in the first 90 days` : 'Retention'}>
        Early life (months 1–3) is where the curve drops; after month 4 it is close to flat. Month-to-month plans mean every early stumble shows up as churn right away.
      </PageTitle>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Month-3 logo retention" value={pct(head.m3, 1)} />
        <Kpi label={`Month-${head.m12Month} logo retention`} value={pct(head.m12, 1)} />
        <Kpi label={`GRR at month ${head.revMonth}`} value={pct(head.grr, 1)} />
        <Kpi label={`NRR at month ${head.revMonth}`} value={pct(head.nrr, 1)} sub="Add-ons partly offset churn" />
      </div>

      <Panel
        className="mt-4"
        title="Survival curve, months 0–12 since go-live"
        sub="Life-table method: each month uses every account old enough to be observed that month. Shaded band = early life (M1–M3)."
        right={
          <div className="flex flex-wrap gap-2">
            <div role="tablist" aria-label="Retention measure" className="inline-flex rounded-lg border border-line p-0.5">
              {MODES.map((m) => (
                <button key={m.k} role="tab" aria-selected={mode === m.k} onClick={() => setMode(m.k)} className={`min-h-[40px] rounded-md px-3 text-[13px] font-medium ${mode === m.k ? 'bg-accent-soft text-accent' : 'text-muted'}`}>{m.label}</button>
              ))}
            </div>
            <label className="inline-flex items-center gap-2 text-[13px] text-muted">
              Compare by
              <select id="compare-by" value={by} onChange={(e) => setBy(e.target.value as CompareBy)} className="min-h-[44px] rounded-lg border border-line bg-panel px-2">
                <option value="all">All accounts</option>
                <option value="tier">Role tier</option>
                <option value="segment">Client segment</option>
                <option value="channel">Acquisition channel</option>
                <option value="pod">CSM pod</option>
              </select>
            </label>
          </div>
        }
      >
        <div style={{ height: 300 }}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 8, right: 16, left: -8, bottom: 4 }}>
              <CartesianGrid vertical={false} />
              <ReferenceArea x1={0} x2={3} fill="var(--bad)" fillOpacity={0.07} label={{ value: 'Early life', position: 'insideTopLeft', fill: 'var(--bad)', fontSize: 12 }} />
              <XAxis dataKey="month" type="number" domain={[0, 12]} ticks={[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]} tickFormatter={(m) => 'M' + m} tickLine={false} axisLine={false} />
              <YAxis domain={[50, 105]} ticks={[50, 60, 70, 80, 90, 100]} unit="%" tickLine={false} axisLine={false} />
              <Tooltip {...tip} cursor={{ stroke: 'var(--line)' }} labelFormatter={(m) => 'Month ' + m} formatter={(v: number) => v.toFixed(1) + '%'} />
              {curve.groups.length > 1 && <Legend wrapperStyle={{ fontSize: 12 }} />}
              {curve.groups.map((g, i) => (
                <Line key={g} type="monotone" dataKey={g} stroke={COLORS[i % COLORS.length]} strokeWidth={2.5} dot={{ r: 2.5 }} connectNulls={false} isAnimationActive={false} />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </Panel>

      <div className="mt-4 grid gap-4 lg:grid-cols-5">
        <Panel id="channel-m1" className="lg:col-span-3" title="Month-1 churn by channel and segment" sub="Accounts live 30+ days. Red bar = churned within 30 days of go-live; grey = asked for a VA replacement.">
          <div style={{ height: 280 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartCs} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="key" tickLine={false} axisLine={false} interval={0} tick={{ fontSize: 10 }} tickFormatter={(k: string) => k.replace('Paid Search', 'Paid').replace('Mid-Market', 'MM')} />
                <YAxis unit="%" tickLine={false} axisLine={false} />
                <Tooltip {...tip} formatter={(v: number, n: string, p: any) => [`${v.toFixed(1)}%${n === 'Month-1 churn' ? ` (${p.payload.m1} of ${p.payload.n})` : ''}`, n]} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="m1" name="Month-1 churn" radius={[4, 4, 0, 0]}>
                  {chartCs.map((r) => <Cell key={r.key} fill={r.key === 'Outbound · SMB' ? 'var(--bad)' : 'var(--accent)'} />)}
                </Bar>
                <Bar dataKey="rep" name="Asked for replacement" fill="var(--chart-2)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          {ob && <p className="mt-2 text-[14px]"><span className="font-medium">Outbound SMB:</span> {pct(ob.m1Rate)} month-1 churn and {pct(ob.repRate)} replacement requests, the highest of any channel and segment.</p>}
        </Panel>

        <Panel className="lg:col-span-2" title="CRM-reported vs true Day-90 retention" sub="Cancellations that never reached CRM make retention look better than it is">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-lg bg-sunk p-3"><div className="text-[13px] text-muted">CRM says</div><div className="tnum text-[24px] font-semibold">{pct(crm.rate, 1)}</div></div>
            <div className="rounded-lg bg-sunk p-3"><div className="text-[13px] text-muted">Billing truth</div><div className="tnum text-[24px] font-semibold text-bad">{pct(truth.rate, 1)}</div></div>
          </div>
          <p className="mt-3 text-[14px] text-muted">{truth.lost - crm.lost > 0 ? `${truth.lost - crm.lost} early cancellation${truth.lost - crm.lost === 1 ? '' : 's'} in matured cohorts never made it into CRM.` : 'CRM and Billing agree for matured cohorts in this filter.'} See the Reconciliation tab for the rows.</p>
        </Panel>
      </div>

      <Panel className="mt-4" title={`Cohort grid: ${MODES.find((m) => m.k === mode)!.label.toLowerCase()} by go-live month`} sub="Each row is a go-live cohort; each column a month since go-live. Blank = not observed yet.">
        <div className="scroll">
          <table className="w-full min-w-[720px] border-collapse text-[13px]">
            <thead>
              <tr>
                <th className="px-2 py-1.5 text-left font-medium text-muted">Cohort</th>
                <th className="px-2 py-1.5 text-right font-medium text-muted">Accts</th>
                {Array.from({ length: 12 }, (_, m) => <th key={m} className="px-1 py-1.5 text-center font-medium text-muted">M{m}</th>)}
              </tr>
            </thead>
            <tbody>
              {grid.map((row) => (
                <tr key={row.label}>
                  <td className="whitespace-nowrap px-2 py-1 font-medium">{row.label}</td>
                  <td className="tnum px-2 py-1 text-right text-muted">{row.n}</td>
                  {row.cells.map((c, m) => (
                    <td key={m} className="p-0.5">
                      {c === null ? <div className="h-7" /> : (
                        <div className="tnum flex h-7 items-center justify-center rounded text-[12px]" style={{ background: `color-mix(in srgb, var(--accent) ${Math.max(8, Math.min(90, (c - 0.5) * 180))}%, var(--panel))`, color: c > 0.85 ? 'var(--panel)' : 'var(--ink)' }}>
                          {Math.round(c * 100)}
                        </div>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}

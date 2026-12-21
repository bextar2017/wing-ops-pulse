import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Search } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { Account, VarianceCat } from '../data/types';
import { reconStats, usd, pct, day } from '../data/metrics';
import { VARIANCE_CATS } from '../data/generate';
import { Badge, ClickRow, Empty, PageTitle, Panel, Td, Th, tip } from '../components/ui';

const SHORT: Record<VarianceCat, string> = {
  'Failed Payments / Past Due': 'Failed payments',
  'Paused Accounts Marked Live in CRM': 'Paused, still Live',
  'Unlogged Cancellations': 'Unlogged cancels',
  'Free Trials & Replacement Comps': 'Trials & comps',
  'Billing Cycle Timing Lags': 'Timing lags',
  'Duplicate CRM Records': 'Duplicates',
};

export default function Recon({ list, onOpen }: { list: Account[]; onOpen: (a: Account) => void }) {
  const r = useMemo(() => reconStats(list), [list]);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<'all' | VarianceCat>('all');
  const ledger = r.ledger.filter((l) => (cat === 'all' || l.a.varianceCat === cat) && (!q || `${l.a.id} ${l.a.company} ${l.owner} ${l.a.csm} ${l.a.billingStatus}`.toLowerCase().includes(q.toLowerCase())));
  const variance = { n: r.crm.n - r.paying.n, mrr: r.crm.mrr - r.paying.mrr };

  // waterfall: CRM total, then each category down, then Billing
  const wf = useMemo(() => {
    const rows: { name: string; base: number; val: number; kind: 'total' | 'step' }[] = [{ name: 'CRM Live', base: 0, val: r.crm.mrr, kind: 'total' }];
    let level = r.crm.mrr;
    for (const c of r.cats) { level -= c.mrr; rows.push({ name: SHORT[c.cat], base: level, val: c.mrr, kind: 'step' }); }
    rows.push({ name: 'Billing Paying', base: 0, val: r.paying.mrr, kind: 'total' });
    return rows;
  }, [r]);

  useEffect(() => {
    const h = (e: any) => e.detail?.setRows?.('#ledger', r.ledger.map((l) => ({
      'Account ID': l.a.id, Company: l.a.company, 'CRM status': 'Live', 'Billing status': l.a.billingStatus, 'Monthly amount': usd(l.amount),
      'Variance category': l.a.varianceCat ?? '', 'Days unresolved': String(l.days), Owner: l.owner, Note: l.a.varianceNote ?? '',
    })));
    addEventListener('claude:export', h);
    return () => removeEventListener('claude:export', h);
  }, [r]);

  return (
    <div>
      <PageTitle kicker="CRM vs Billing Reconciliation · row level" title={`CRM overstates live MRR by ${usd(variance.mrr)} across ${variance.n} accounts`}>
        Every dollar of the gap is tied to a named account and an owner below. Accounts still onboarding sit on neither side.
      </PageTitle>

      <Panel title="Reconciliation bridge" right={
        r.residual === 0 && r.unexplained.length === 0
          ? <Badge tone="good"><CheckCircle2 size={14} className="mr-1" /> Reconciled to $0</Badge>
          : <Badge tone="bad">Unexplained {usd(r.residual)}</Badge>
      }>
        <div className="grid items-center gap-3 sm:grid-cols-[1fr_auto_1fr_auto_1fr]">
          <BridgeBox label="CRM Live accounts" n={r.crm.n} mrr={r.crm.mrr} testId="bridge-crm" />
          <span className="hidden text-center text-[22px] text-muted sm:block">−</span>
          <BridgeBox label="Variance (6 root causes)" n={variance.n} mrr={variance.mrr} tone="warn" testId="bridge-var" />
          <span className="hidden text-center text-[22px] text-muted sm:block">=</span>
          <BridgeBox label="Billing Active Paying" n={r.paying.n} mrr={r.paying.mrr} testId="bridge-billing" />
        </div>
        <div className="mt-4" style={{ height: 260 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={wf} margin={{ top: 20, right: 8, left: 8, bottom: 0 }}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="name" tickLine={false} axisLine={false} interval={0} tick={{ fontSize: 11 }} />
              <YAxis hide domain={[Math.floor((r.paying.mrr * 0.8) / 10000) * 10000, 'dataMax']} />
              <Tooltip {...tip} formatter={(v: number, n: string) => (n === 'base' ? [null, null] : [usd(v), 'MRR'])} />
              <Bar dataKey="base" stackId="w" fill="transparent" isAnimationActive={false} />
              <Bar dataKey="val" stackId="w" isAnimationActive={false} radius={[3, 3, 0, 0]}>
                {wf.map((d) => <Cell key={d.name} fill={d.kind === 'total' ? 'var(--accent)' : 'var(--bad)'} />)}
                <LabelList dataKey="val" position="top" formatter={(v: number) => usd(v)} style={{ fill: 'var(--muted)', fontSize: 11 }} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Panel>

      <div className="mt-4 grid gap-4 lg:grid-cols-5">
        <Panel className="lg:col-span-3" title="Variance by root cause">
          <div className="scroll -mx-1">
            <table className="w-full min-w-[480px] border-collapse">
              <thead><tr><Th>Variance category</Th><Th right>Accounts</Th><Th right>Monthly MRR gap</Th><Th>Operational owner</Th></tr></thead>
              <tbody>
                {r.cats.map((c) => (
                  <tr key={c.cat}>
                    <Td><button onClick={() => setCat(c.cat)} className="text-left font-medium text-accent hover:underline">{c.cat}</button></Td>
                    <Td right>{c.n}</Td>
                    <Td right>{usd(c.mrr)}</Td>
                    <Td>{c.owner}</Td>
                  </tr>
                ))}
                <tr>
                  <Td className="font-semibold">Total variance ({r.crm.n} CRM vs {r.paying.n} Billing)</Td>
                  <Td right className="font-semibold">{r.cats.reduce((s, c) => s + c.n, 0)}</Td>
                  <Td right className="font-semibold" >{usd(r.cats.reduce((s, c) => s + c.mrr, 0))}</Td>
                  <Td className="font-semibold">{r.residual === 0 ? 'Reconciled to $0' : `${usd(r.residual)} unexplained`}</Td>
                </tr>
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel id="pod-hygiene" className="lg:col-span-2" title="CSM pod hygiene" sub="Unlogged cancellations sit with the pod that owns the account">
          <div className="space-y-2.5">
            {r.pods.map((p) => {
              const worst = p.d7Rate === Math.min(...r.pods.map((x) => (Number.isFinite(x.d7Rate) ? x.d7Rate : 9)));
              return (
                <div key={p.pod} className="grid grid-cols-[64px_1fr_auto] items-center gap-2">
                  <span className="text-[14px] font-medium">Pod {p.pod}</span>
                  <div>
                    <div className="h-3 rounded bg-sunk"><div className="h-3 rounded" style={{ width: `${(Number.isFinite(p.d7Rate) ? p.d7Rate : 0) * 100}%`, background: worst ? 'var(--bad)' : 'var(--chart-2)' }} /></div>
                    <div className="tnum mt-0.5 text-[12px] text-muted">Day-7 check-ins {pct(p.d7Rate)} · Day-30 {pct(p.d30Rate)}</div>
                  </div>
                  <span className="tnum text-right text-[13px]" data-testid={`pod-${p.pod}-unlogged`}>
                    <span className={p.unlogged ? 'font-semibold text-bad' : 'text-muted'}>{p.unlogged}</span> <span className="text-muted">unlogged</span>
                  </span>
                </div>
              );
            })}
          </div>
        </Panel>
      </div>

      <Panel className="mt-4" title={`Exception ledger (${ledger.length} of ${r.ledger.length})`} sub="Every CRM-live account that Billing does not show as paying. Select a row for detail.">
        <div className="mb-3 flex flex-wrap gap-2">
          <label className="relative flex-1 basis-56">
            <span className="sr-only">Search the ledger</span>
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input id="ledger-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search account, company, owner" className="min-h-[44px] w-full rounded-lg border border-line bg-panel pl-9 pr-3" />
          </label>
          <select id="ledger-cat" aria-label="Variance category" value={cat} onChange={(e) => setCat(e.target.value as any)} className="min-h-[44px] rounded-lg border border-line bg-panel px-2">
            <option value="all">All categories</option>
            {VARIANCE_CATS.map((c) => <option key={c.cat} value={c.cat}>{c.cat}</option>)}
          </select>
        </div>
        {ledger.length === 0 ? <Empty>No exceptions match.</Empty> : (
          <div className="scroll -mx-1">
            <table id="ledger" className="w-full min-w-[820px] border-collapse">
              <thead><tr><Th>Account ID</Th><Th>Company</Th><Th>CRM status</Th><Th>Billing status</Th><Th right>Monthly amount</Th><Th>Variance category</Th><Th right>Days unresolved</Th><Th>Owner</Th></tr></thead>
              <tbody>
                {ledger.map((l) => (
                  <ClickRow key={l.a.id} onOpen={() => onOpen(l.a)} label={`Open ${l.a.company}`}>
                    <Td className="tnum">{l.a.id}</Td>
                    <Td><div className="font-medium">{l.a.company}</div><div className="text-[12px] text-muted">since {day(l.a.varianceSince!)}</div></Td>
                    <Td><Badge tone="accent">Live</Badge></Td>
                    <Td><Badge tone={l.a.billingStatus === 'Cancelled' || l.a.billingStatus === 'Past Due' ? 'bad' : 'warn'}>{l.a.billingStatus}</Badge></Td>
                    <Td right>{usd(l.amount)}</Td>
                    <Td className="text-[13px]">{l.a.varianceCat}</Td>
                    <Td right><span className={l.days > 30 ? 'text-bad' : ''}>{l.days}</span></Td>
                    <Td className="text-[13px]">{l.owner}</Td>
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

function BridgeBox({ label, n, mrr, tone, testId }: { label: string; n: number; mrr: number; tone?: 'warn'; testId: string }) {
  return (
    <div className={`rounded-lg p-3.5 ${tone ? 'bg-warn-soft' : 'bg-sunk'}`}>
      <div className="text-[13px] text-muted">{label}</div>
      <div data-testid={testId} className={`tnum text-[26px] font-semibold leading-tight ${tone ? 'text-warn' : ''}`}>{usd(mrr)}</div>
      <div className="tnum text-[13px] text-muted">{n} accounts</div>
    </div>
  );
}

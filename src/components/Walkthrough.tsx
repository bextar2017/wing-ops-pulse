import { ArrowLeft, ArrowRight, X } from 'lucide-react';
import { ALL, findings, hrs, pct } from '../data/metrics';

export interface Step { tab: string; hl: string; title: string; body: string; act: string }

export function buildSteps(): Step[] {
  const f = findings(ALL);
  const ratio = f.ind.no.rate / f.ind.yes.rate;
  const others = f.pods.filter((p) => p.pod !== f.lowest.pod).map((p) => p.d7Rate);
  const refRate = f.ref.n ? f.ref.m1 / f.ref.n : NaN;
  const refRep = f.ref.n ? f.ref.rep / f.ref.n : NaN;
  const podB = f.unlogged.filter((l) => l.a.pod === 'B').length;
  return [
    {
      tab: 'pipeline', hl: 'role-compare',
      title: 'Specialist matching is the 48-hour bottleneck',
      body: `${pct(f.spec.breachRate)} of Specialist and Executive go-lives miss the 48h promise, against ${pct(f.gen.breachRate)} for General VAs. PH Recruiting matching alone takes ${hrs(f.spec.medianMatch)} median for these roles vs ${hrs(f.gen.medianMatch)}.`,
      act: 'So what: these are the highest-priced plans ($1,499–$1,999). Start sourcing at Signed Deal from a pre-vetted bench; the What-If slider on the Brief tab prices the fix.',
    },
    {
      tab: 'health', hl: 'indicators',
      title: 'The 72-hour activation cliff',
      body: `Clients who log no first task in Wing Workspace within 72h of go-live churned ${pct(f.ind.no.rate, 1)} in months 1–3, against ${pct(f.ind.yes.rate, 1)} for activated clients: ${ratio.toFixed(1)}x the rate.`,
      act: 'So what: the first task is the leading indicator to manage. Book a first-task session before go-live and alert the CSM at hour 48 if nothing is logged.',
    },
    {
      tab: 'recon', hl: 'pod-hygiene',
      title: 'Pod B has a process hygiene gap',
      body: `Pod B holds ${podB} of the ${f.unlogged.length} cancellations that never reached CRM, and has the lowest Day-7 check-in rate at ${pct(f.lowest.d7Rate)} (other pods ${pct(Math.min(...others))}–${pct(Math.max(...others))}).`,
      act: 'So what: one team\'s drift makes company retention and MRR look better than they are. Auto-close CRM records from Billing and review Pod B check-ins weekly.',
    },
    {
      tab: 'retention', hl: 'channel-m1',
      title: 'Outbound SMB clients arrive with the wrong expectations',
      body: `Outbound SMB clients churn in month 1 at ${pct(f.ob?.m1Rate ?? NaN)}, against ${pct(refRate)} for Referral clients, and ${pct(f.ob?.repRate ?? NaN)} ask for a VA replacement (Referral ${pct(refRep)}).`,
      act: 'So what: the gap opens at the Sales-to-CS handoff. Add a scope-and-hours checklist to every Outbound close and a joint kickoff call.',
    },
  ];
}

export default function Walkthrough({ steps, i, setI, onExit }: { steps: Step[]; i: number; setI: (n: number) => void; onExit: () => void }) {
  const s = steps[i];
  return (
    <div className="fixed inset-x-3 bottom-3 z-40 sm:left-auto sm:right-5 sm:bottom-5 sm:w-[400px]" role="region" aria-label="Interview walkthrough">
      <div className="rounded-xl border border-line bg-panel p-4 shadow-2xl">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[13px] font-medium text-accent">Finding {i + 1} of {steps.length}</span>
          <button onClick={onExit} aria-label="Exit walkthrough" className="flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-sunk"><X size={17} /></button>
        </div>
        <h3 className="mt-1 text-[17px] font-semibold leading-snug" data-testid="wt-title">{s.title}</h3>
        <p className="mt-1.5 text-[14px]">{s.body}</p>
        <p className="mt-1.5 text-[13px] text-muted">{s.act}</p>
        <div className="mt-3 flex items-center justify-between gap-2">
          <div className="flex gap-1.5">{steps.map((_, k) => <span key={k} className={`h-1.5 w-6 rounded-full ${k === i ? 'bg-accent' : 'bg-line'}`} />)}</div>
          <div className="flex gap-2">
            <button disabled={i === 0} onClick={() => setI(i - 1)} className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-line px-3 text-[14px] disabled:opacity-40"><ArrowLeft size={15} /> Back</button>
            {i < steps.length - 1
              ? <button onClick={() => setI(i + 1)} className="inline-flex min-h-[40px] items-center gap-1 rounded-lg bg-accent px-3 text-[14px] font-medium" style={{ color: 'var(--panel)' }}>Next <ArrowRight size={15} /></button>
              : <button onClick={onExit} className="inline-flex min-h-[40px] items-center rounded-lg bg-accent px-3 text-[14px] font-medium" style={{ color: 'var(--panel)' }}>Explore freely</button>}
          </div>
        </div>
      </div>
    </div>
  );
}

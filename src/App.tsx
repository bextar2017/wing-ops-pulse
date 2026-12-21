import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Compass, HeartPulse, Newspaper, RotateCcw, Scale, TrendingDown, Workflow, X } from 'lucide-react';
import type { Account, Filters } from './data/types';
import { ALL, ANCHOR, DEFAULT_FILTERS, applyFilters, briefMarkdown, day, filterLabel, real } from './data/metrics';
import { TIER_SHORT } from './data/generate';
import { HighlightCtx } from './components/ui';
import Drawer from './components/Drawer';
import Walkthrough, { buildSteps } from './components/Walkthrough';
import Brief from './views/Brief';
import Pipeline from './views/Pipeline';
import Health from './views/Health';
import Retention from './views/Retention';
import Recon from './views/Recon';

const TABS = [
  { k: 'brief', label: 'Executive Brief', icon: Newspaper },
  { k: 'pipeline', label: 'Onboarding Pipeline', icon: Workflow },
  { k: 'health', label: 'Early-Life Health', icon: HeartPulse },
  { k: 'retention', label: 'Retention & Cohorts', icon: TrendingDown },
  { k: 'recon', label: 'CRM vs Billing', icon: Scale },
] as const;
type Tab = (typeof TABS)[number]['k'];
const isTab = (s: string): s is Tab => TABS.some((t) => t.k === s);

export interface Saved { tab?: Tab; filters?: Filters }

export default function App({ initial = {} }: { initial?: Saved }) {
  const fromHash = typeof location !== 'undefined' ? location.hash.slice(1) : '';
  const [tab, setTabState] = useState<Tab>(isTab(fromHash) ? fromHash : initial.tab ?? 'brief');
  const [filters, setFilters] = useState<Filters>({ ...DEFAULT_FILTERS, ...(initial.filters ?? {}) });
  const [open, setOpen] = useState<Account | null>(null);
  const [wt, setWt] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [copyText, setCopyText] = useState<string | null>(null);
  const steps = useMemo(() => buildSteps(), []);
  const list = useMemo(() => applyFilters(ALL, filters), [filters]);

  const setTab = useCallback((t: Tab) => {
    setTabState(t);
    try { if (location.hash !== '#' + t) history.replaceState(null, '', '#' + t); } catch { /* sandboxed */ }
  }, []);
  useEffect(() => {
    const h = () => { const k = location.hash.slice(1); if (isTab(k)) setTabState(k); };
    addEventListener('hashchange', h);
    return () => removeEventListener('hashchange', h);
  }, []);

  const state = useRef<Saved>({});
  state.current = { tab, filters };
  useEffect(() => { (window as any).claude?.hot?.snapshot?.(() => state.current); }, []);

  // walkthrough: switch tab, reset filters, scroll to the finding
  useEffect(() => {
    if (wt === null) return;
    const s = steps[wt];
    setTab(s.tab as Tab);
    const t = setTimeout(() => document.querySelector(`[data-hl="${s.hl}"]`)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' }), 80);
    return () => clearTimeout(t);
  }, [wt, steps, setTab]);
  const startWalkthrough = () => { setFilters(DEFAULT_FILTERS); setOpen(null); setWt(0); };

  const copyBrief = async () => {
    const md = briefMarkdown(list, filterLabel(filters));
    try {
      await navigator.clipboard.writeText(md);
      setToast('Weekly brief copied as Markdown');
      setTimeout(() => setToast(null), 2600);
    } catch {
      setCopyText(md);
    }
  };

  const set = <K extends keyof Filters>(k: K, v: Filters[K]) => setFilters((f) => ({ ...f, [k]: v }));
  const nReal = real(list).length;
  const changed = JSON.stringify(filters) !== JSON.stringify(DEFAULT_FILTERS);

  return (
    <HighlightCtx.Provider value={wt === null ? null : steps[wt].hl}>
      <div className="min-h-screen">
        <header className="border-b border-line bg-panel">
          <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
            <div className="flex items-center gap-3">
              <svg width="36" height="36" viewBox="0 0 36 36" aria-hidden="true">
                <rect width="36" height="36" rx="9" fill="var(--accent)" />
                <path d="M7 22 C12 22 14 12 18 12 C22 12 24 22 29 22" fill="none" stroke="var(--panel)" strokeWidth="3" strokeLinecap="round" />
                <circle cx="18" cy="12" r="2.6" fill="var(--panel)" />
              </svg>
              <div>
                <h1 className="text-[20px] font-semibold leading-tight tracking-tight">Wing Ops Pulse</h1>
                <p className="text-[13px] text-muted">Onboarding &amp; Early-Life Diagnostics · week ending Fri {day(ANCHOR)}, 2026</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-line bg-warn-soft px-3 py-1 text-[12px] font-medium text-warn" data-testid="synthetic-tag">
                Synthetic Demo Dataset — Illustrative Wing Assistant Post-Sale Operations
              </span>
              <button
                aria-pressed={wt !== null}
                onClick={() => (wt === null ? startWalkthrough() : setWt(null))}
                className={`inline-flex min-h-[44px] items-center gap-2 rounded-lg px-3.5 text-[14px] font-medium ${wt === null ? 'border border-accent text-accent' : 'bg-accent'}`}
                style={wt === null ? undefined : { color: 'var(--panel)' }}
              >
                <Compass size={16} /> Interview Walkthrough {wt === null ? '' : 'on'}
              </button>
            </div>
          </div>
        </header>

        <div className="z-30 border-b border-line bg-bg md:sticky md:top-0">
          <div className="mx-auto max-w-[1240px] px-4 sm:px-6">
            <div className="flex flex-wrap items-end gap-2 py-2.5" role="group" aria-label="Global filters">
              <Sel id="f-range" label="Signed" value={filters.range} onChange={(v) => set('range', v as Filters['range'])}
                opts={[['all', 'All 12 cohorts'], ['6m', 'Last 6 months'], ['90d', 'Last 90 days'], ['30d', 'Last 30 days']]} />
              <Sel id="f-tier" label="Role tier" value={filters.tier} onChange={(v) => set('tier', v as Filters['tier'])}
                opts={[['all', 'All tiers'], ...(['PT', 'FT', 'SPEC', 'EXEC'] as const).map((t) => [t, TIER_SHORT[t]] as [string, string])]} />
              <Sel id="f-channel" label="Channel" value={filters.channel} onChange={(v) => set('channel', v as Filters['channel'])}
                opts={[['all', 'All channels'], ['Paid Search', 'Paid Search'], ['Outbound', 'Outbound'], ['Referral', 'Referral'], ['Partner', 'Partner']]} />
              <Sel id="f-pod" label="CSM pod" value={filters.pod} onChange={(v) => set('pod', v as Filters['pod'])}
                opts={[['all', 'All pods'], ['A', 'Pod A'], ['B', 'Pod B'], ['C', 'Pod C'], ['D', 'Pod D']]} />
              <Sel id="f-segment" label="Client segment" value={filters.segment} onChange={(v) => set('segment', v as Filters['segment'])}
                opts={[['all', 'All segments'], ['SMB', 'SMB'], ['Mid-Market', 'Mid-Market']]} />
              {changed && (
                <button onClick={() => setFilters(DEFAULT_FILTERS)} className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-2.5 text-[14px] text-accent">
                  <RotateCcw size={15} /> Reset
                </button>
              )}
              <span className="tnum ml-auto pb-2.5 text-[13px] text-muted" data-testid="acct-count">{nReal} accounts in view</span>
            </div>
            <nav className="scroll -mb-px flex gap-1" aria-label="Views">
              {TABS.map(({ k, label, icon: Icon }) => (
                <a
                  key={k}
                  href={'#' + k}
                  onClick={(e) => { e.preventDefault(); setTab(k); }}
                  aria-current={tab === k ? 'page' : undefined}
                  className={`inline-flex min-h-[44px] flex-none items-center gap-2 border-b-2 px-3 text-[14px] font-medium ${tab === k ? 'border-accent text-ink' : 'border-transparent text-muted hover:text-ink'}`}
                >
                  <Icon size={16} /> {label}
                </a>
              ))}
            </nav>
          </div>
        </div>

        <main className="mx-auto max-w-[1240px] px-4 pb-40 pt-6 sm:px-6">
          {nReal === 0 ? (
            <div className="rounded-xl border border-line bg-panel p-8 text-center text-muted">No accounts match these filters. <button className="text-accent" onClick={() => setFilters(DEFAULT_FILTERS)}>Reset filters</button></div>
          ) : (
            <>
              {tab === 'brief' && <Brief list={list} go={(t) => setTab(t as Tab)} onCopy={copyBrief} />}
              {tab === 'pipeline' && <Pipeline list={list} onOpen={setOpen} />}
              {tab === 'health' && <Health list={list} onOpen={setOpen} />}
              {tab === 'retention' && <Retention list={list} />}
              {tab === 'recon' && <Recon list={list} onOpen={setOpen} />}
            </>
          )}
          <footer className="mt-10 border-t border-line pt-4 text-[13px] text-muted">
            Synthetic, illustrative data: 175 records (173 accounts plus 2 duplicate CRM records) across 12 monthly cohorts, generated from a fixed seed. Every KPI, chart and table is computed from the same account rows, so totals agree across tabs. Wing Assistant plan prices ($699, $999, $1,499, $1,999 a month) are used for realism; no real client data.
          </footer>
        </main>

        {open && <Drawer a={open} onClose={() => setOpen(null)} />}
        {wt !== null && <Walkthrough steps={steps} i={wt} setI={setWt} onExit={() => setWt(null)} />}
        {toast && (
          <div role="status" className="fixed left-1/2 top-4 z-50 -translate-x-1/2 rounded-lg bg-ink px-4 py-2.5 text-[14px] shadow-lg" style={{ color: 'var(--panel)' }}>
            <Check size={15} className="mr-1.5 inline" />{toast}
          </div>
        )}
        {copyText !== null && <CopyModal text={copyText} onClose={() => setCopyText(null)} />}
      </div>
    </HighlightCtx.Provider>
  );
}

function Sel({ id, label, value, onChange, opts }: { id: string; label: string; value: string; onChange: (v: string) => void; opts: [string, string][] }) {
  return (
    <label htmlFor={id} className="flex flex-col text-[12px] font-medium text-muted">
      {label}
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={`mt-0.5 min-h-[44px] rounded-lg border bg-panel px-2.5 text-[15px] text-ink ${value !== 'all' ? 'border-accent' : 'border-line'}`}>
        {opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );
}

function CopyModal({ text, onClose }: { text: string; onClose: () => void }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { ref.current?.focus(); ref.current?.select(); }, []);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label="Copy weekly brief">
      <button className="absolute inset-0 bg-black/30" aria-label="Close" onClick={onClose} />
      <div className="relative w-full max-w-[640px] rounded-xl border border-line bg-panel p-4 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="text-[17px] font-semibold">Weekly brief (Markdown)</h2>
          <button onClick={onClose} aria-label="Close" className="flex h-10 w-10 items-center justify-center rounded-lg"><X size={18} /></button>
        </div>
        <p className="mt-1 text-[13px] text-muted">This browser blocked automatic copying. The text is selected: press Ctrl+C or ⌘C.</p>
        <textarea id="brief-text" ref={ref} readOnly value={text} className="mt-3 h-[50vh] w-full rounded-lg border border-line bg-sunk p-3 font-mono text-[13px]" />
      </div>
    </div>
  );
}

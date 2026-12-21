import { createContext, useContext, type ReactNode } from 'react';

export const HighlightCtx = createContext<string | null>(null);

export function Panel({ id, title, sub, right, children, className = '' }: { id?: string; title?: ReactNode; sub?: ReactNode; right?: ReactNode; children: ReactNode; className?: string }) {
  const hl = useContext(HighlightCtx);
  return (
    <section data-hl={id} className={`rounded-xl border border-line bg-panel p-4 sm:p-5 ${hl && hl === id ? 'hl' : ''} ${className}`}>
      {(title || right) && (
        <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
          <div>
            {title && <h3 className="text-[15px] font-semibold leading-snug">{title}</h3>}
            {sub && <p className="mt-0.5 text-[13px] text-muted">{sub}</p>}
          </div>
          {right}
        </div>
      )}
      {children}
    </section>
  );
}

export function Kpi({ label, value, sub, tone, testId }: { label: string; value: ReactNode; sub?: ReactNode; tone?: 'bad' | 'good' | 'warn'; testId?: string }) {
  const c = tone === 'bad' ? 'text-bad' : tone === 'good' ? 'text-good' : tone === 'warn' ? 'text-warn' : '';
  return (
    <div className="rounded-xl border border-line bg-panel px-4 py-3">
      <div className="text-[13px] text-muted">{label}</div>
      <div data-testid={testId} className={`tnum mt-1 text-[26px] font-semibold leading-tight tracking-tight ${c}`}>{value}</div>
      {sub && <div className="tnum mt-1 text-[13px] text-muted">{sub}</div>}
    </div>
  );
}

export function Delta({ v, fmt, goodWhenUp = true }: { v: number; fmt: (n: number) => string; goodWhenUp?: boolean }) {
  if (!Number.isFinite(v) || Math.abs(v) < 1e-9) return <span className="text-muted">no change WoW</span>;
  const up = v > 0;
  const good = up === goodWhenUp;
  return <span className={good ? 'text-good' : 'text-bad'}>{up ? '▲' : '▼'} {fmt(Math.abs(v))} WoW</span>;
}

export function Badge({ children, tone = 'neutral' }: { children: ReactNode; tone?: 'neutral' | 'bad' | 'warn' | 'good' | 'accent' }) {
  const cls = {
    neutral: 'bg-sunk text-muted', bad: 'bg-bad-soft text-bad', warn: 'bg-warn-soft text-warn', good: 'bg-good-soft text-good', accent: 'bg-accent-soft text-accent',
  }[tone];
  return <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-[12px] font-medium ${cls}`}>{children}</span>;
}

export function PageTitle({ kicker, title, children }: { kicker: string; title: ReactNode; children?: ReactNode }) {
  return (
    <div className="mb-5">
      <div className="text-[13px] font-medium text-accent">{kicker}</div>
      <h2 className="mt-1 text-[26px] font-semibold leading-[1.1] tracking-tight sm:text-[32px]">{title}</h2>
      {children && <p className="mt-2 max-w-3xl text-[15px] text-muted">{children}</p>}
    </div>
  );
}

export function Th({ children, right }: { children?: ReactNode; right?: boolean }) {
  return <th className={`whitespace-nowrap border-b border-line px-3 py-2 text-[12px] font-medium text-muted ${right ? 'text-right' : 'text-left'}`}>{children}</th>;
}
export function Td({ children, right, className = '' }: { children?: ReactNode; right?: boolean; className?: string }) {
  return <td className={`border-b border-line px-3 py-2.5 align-top text-[14px] ${right ? 'tnum text-right' : ''} ${className}`}>{children}</td>;
}

export function ClickRow({ onOpen, children, label }: { onOpen: () => void; children: ReactNode; label: string }) {
  return (
    <tr
      tabIndex={0}
      role="button"
      aria-label={label}
      onClick={onOpen}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(); } }}
      className="cursor-pointer hover:bg-sunk focus-visible:bg-sunk"
    >
      {children}
    </tr>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-lg bg-sunk px-4 py-6 text-center text-[14px] text-muted">{children}</div>;
}

export const tip = {
  contentStyle: { background: 'var(--panel)', border: '1px solid var(--line)', borderRadius: 8, color: 'var(--ink)', fontSize: 13 },
  labelStyle: { color: 'var(--ink)', fontWeight: 600 },
  itemStyle: { color: 'var(--ink)' },
  cursor: { fill: 'var(--sunk)' },
};

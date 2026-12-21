import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import type { Account } from '../data/types';
import { ANCHOR, H, SLA_H, STAGES, STEPS, STEP_OWNER, currentMrr, dayTime, day, hrs, healthRows, pipelineInfo, usd, ownerOf, mrrAt } from '../data/metrics';
import { TIER_LABEL } from '../data/generate';
import { Badge } from './ui';

const NEXT: Record<string, string> = {
  'Failed Payments / Past Due': 'Finance to send a card-update link today and call at day 3; pause service at day 10.',
  'Paused Accounts Marked Live in CRM': 'CS to set CRM status to Paused with a restart date, and book a restart call.',
  'Unlogged Cancellations': 'CSM to close the CRM record with the cancellation reason, then RevOps to re-run the bridge.',
  'Free Trials & Replacement Comps': 'Sales or CS to confirm the end date of the $0 period and the first paid invoice.',
  'Billing Cycle Timing Lags': 'Finance to confirm the first invoice goes out on the next billing run.',
  'Duplicate CRM Records': 'RevOps to merge this record into the original and lock manual amount edits.',
};

export default function Drawer({ a, onClose }: { a: Account; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    addEventListener('keydown', k);
    ref.current?.focus();
    return () => removeEventListener('keydown', k);
  }, [onClose]);
  const pipe = a.liveAt === null ? pipelineInfo(a) : null;
  const health = a.liveAt && a.liveAt > ANCHOR - 90 * 24 * H && !a.churnedAt ? healthRows([a])[0] : null;
  const goLiveH = a.liveAt ? (a.liveAt - a.signedAt) / H : null;
  const mrr = a.isDuplicate ? a.crmAmount : a.churnedAt ? mrrAt(a, a.churnedAt) : currentMrr(a);
  const next = a.varianceCat ? NEXT[a.varianceCat]
    : pipe?.stalled ? `Escalate to ${a.frictionTeam ?? STEP_OWNER[pipe.step]}: ${a.frictionReason ?? 'stage running long'}.`
    : pipe ? 'On track. Keep watching the 48h clock.'
    : a.churnedAt ? 'Closed. Add the cancellation reason to the churn review.'
    : health && health.bucket !== 'Healthy' ? health.action
    : 'No action needed this week.';
  const maxW = Math.max(1, ...a.weeklyTasks);
  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={`${a.company} details`}>
      <button aria-label="Close details" className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div ref={ref} tabIndex={-1} className="relative h-full w-full max-w-[460px] overflow-y-auto border-l border-line bg-panel p-5 shadow-2xl outline-none">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="tnum text-[13px] text-muted">{a.id}{a.isDuplicate && ` · duplicate of ${a.duplicateOf}`}</div>
            <h2 className="text-[22px] font-semibold leading-tight" data-testid="drawer-title">{a.company}</h2>
            <div className="mt-1 text-[13px] text-muted">{TIER_LABEL[a.tier]} · {a.segment} · {a.channel}</div>
          </div>
          <button onClick={onClose} aria-label="Close" className="flex h-11 w-11 flex-none items-center justify-center rounded-lg border border-line"><X size={18} /></button>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          <Badge tone="accent">CRM: {a.crmStatus}</Badge>
          <Badge tone={a.billingStatus === 'Active — Paying' ? 'good' : a.billingStatus === 'Cancelled' || a.billingStatus === 'Past Due' ? 'bad' : 'warn'}>Billing: {a.billingStatus}</Badge>
          {health && <Badge tone={health.bucket === 'At-Risk' ? 'bad' : health.bucket === 'Watch' ? 'warn' : 'good'}>Health {health.score} · {health.bucket}</Badge>}
        </div>

        <Section title="Next action">
          <p className="rounded-lg bg-accent-soft p-3 text-[14px]">{next}</p>
          <p className="mt-2 text-[13px] text-muted">CSM owner: {a.csm} (Pod {a.pod}){a.varianceCat && <> · Variance owner: {ownerOf(a)}</>}</p>
        </Section>

        {(a.varianceCat || a.frictionReason) && (
          <Section title="What happened">
            {a.varianceCat && <p className="text-[14px]"><span className="font-medium">{a.varianceCat}:</span> {a.varianceNote} <span className="text-muted">(since {day(a.varianceSince!)})</span></p>}
            {a.frictionReason && <p className="mt-1 text-[14px]"><span className="font-medium">Onboarding friction ({a.frictionTeam}):</span> {a.frictionReason}</p>}
          </Section>
        )}

        <Section title="Monthly revenue">
          <Line l={`Plan: ${TIER_LABEL[a.tier]}`} r={usd(a.basePrice)} />
          {a.addOns.map((x) => <Line key={x.name} l={`Add-on: ${x.name} (from ${day(x.addedAt)})`} r={'+' + usd(x.amount)} />)}
          {a.discount > 0 && <Line l={a.discountNote ?? 'Discount'} r={'−' + usd(a.discount)} />}
          {a.isDuplicate && <Line l="Amount keyed on duplicate record" r={usd(a.crmAmount)} />}
          <Line l={a.liveAt === null ? 'MRR at risk' : a.churnedAt ? 'MRR at cancellation' : 'MRR'} r={usd(mrr)} strong />
        </Section>

        <Section title={a.liveAt ? `Onboarding: ${hrs(goLiveH)} to go-live ${goLiveH! > SLA_H ? '(missed 48h)' : '(inside 48h)'}` : `Onboarding: ${hrs(pipe!.elapsed)} since signing`}>
          <ol className="relative ml-1.5 border-l border-line">
            {STAGES.map((s, i) => {
              const t = a.stageAt[i];
              const prev = i > 0 ? a.stageAt[i - 1] : null;
              const h = t != null && prev != null ? (t - prev) / H : null;
              const isCurrent = pipe && pipe.stage === i;
              return (
                <li key={s} className="mb-2 ml-4">
                  <span className={`absolute -left-[5px] mt-1.5 h-2.5 w-2.5 rounded-full ${t != null ? 'bg-accent' : isCurrent ? 'bg-bad' : 'bg-line'}`} />
                  <div className="flex justify-between gap-2 text-[14px]">
                    <span className={t == null && !isCurrent ? 'text-muted' : 'font-medium'}>{s}</span>
                    <span className="tnum text-[13px] text-muted">{t != null ? dayTime(t) : isCurrent ? 'waiting' : ''}</span>
                  </div>
                  {h !== null && <div className={`tnum text-[12px] ${h > 18 ? 'text-bad' : 'text-muted'}`}>{STEPS[i - 1]}: {hrs(h)} · {STEP_OWNER[i - 1]}</div>}
                  {isCurrent && <div className="tnum text-[12px] text-bad">{STEPS[i - 1]}: {hrs(pipe!.inStage)} so far · {a.frictionTeam ?? STEP_OWNER[i - 1]}</div>}
                </li>
              );
            })}
          </ol>
        </Section>

        {a.liveAt && !a.isDuplicate && (
          <Section title="Wing Workspace activity">
            <Line l="First task logged" r={a.firstTaskH === null ? 'Not yet' : `${hrs(a.firstTaskH)} after go-live`} warn={a.firstTaskH === null || a.firstTaskH > 72} />
            <Line l="Client response lag" r={hrs(a.responseLagH)} warn={a.responseLagH > 12} />
            <Line l="VA replacement requests" r={String(a.replacements)} warn={a.replacements > 0} />
            <Line l="Day-7 / Day-30 CSM check-in" r={`${fmtCheck(a.d7Done)} / ${fmtCheck(a.d30Done)}`} warn={a.d7Done === false || a.d30Done === false} />
            <div className="mt-2 text-[12px] text-muted">Tasks logged per week, last 6 weeks</div>
            <div className="mt-1 flex h-12 items-end gap-1">
              {a.weeklyTasks.map((w, i) => (
                <div key={i} className="flex-1 rounded-t bg-accent" style={{ height: `${Math.max(3, (w / maxW) * 100)}%`, opacity: w ? 1 : 0.25 }} title={`${w} tasks`} />
              ))}
            </div>
            <div className="tnum flex justify-between text-[11px] text-muted"><span>{a.weeklyTasks[0]}</span><span>{a.weeklyTasks[5]} this week</span></div>
          </Section>
        )}

        {a.churnedAt && (
          <Section title="Cancellation">
            <Line l="Cancelled in Billing" r={day(a.churnedAt)} />
            <Line l="Logged in CRM" r={a.churnLoggedAt ? day(a.churnLoggedAt) : 'Never'} warn={!a.churnLoggedAt} />
            <Line l="Days after go-live" r={String(Math.round((a.churnedAt - a.liveAt!) / (24 * H)))} />
          </Section>
        )}
        <p className="mt-5 text-[12px] text-muted">Synthetic demo record. Signed {dayTime(a.signedAt)}.</p>
      </div>
    </div>
  );
}

const fmtCheck = (v: boolean | null) => (v === null ? 'not due' : v ? 'done' : 'missed');
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mt-5">
      <h3 className="mb-2 text-[13px] font-semibold text-muted">{title}</h3>
      {children}
    </div>
  );
}
function Line({ l, r, strong, warn }: { l: string; r: string; strong?: boolean; warn?: boolean }) {
  return (
    <div className={`flex justify-between gap-3 border-b border-line py-1.5 text-[14px] ${strong ? 'font-semibold' : ''}`}>
      <span>{l}</span><span className={`tnum text-right ${warn ? 'text-bad' : ''}`}>{r}</span>
    </div>
  );
}

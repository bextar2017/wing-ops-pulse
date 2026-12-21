import type { Account, Channel, Filters, Pod, Segment, Team, Tier, VarianceCat } from './types';
import {
  ANCHOR, DAY, H, MONTH, WEEK, SLA_H, STAGE_STALL_H, STAGES, STEPS, STEP_OWNER, TEAMS, VARIANCE_CATS,
  generate, isSpecialist, TIER_SHORT,
} from './generate';

export const ALL: Account[] = generate();
export const DEFAULT_FILTERS: Filters = { range: 'all', tier: 'all', channel: 'all', pod: 'all', segment: 'all' };
export const LAST_WEEK = ANCHOR - WEEK;

// ---------- formatting ----------
export const usd = (n: number) => (n < 0 ? '−' : '') + '$' + Math.round(Math.abs(n)).toLocaleString('en-US');
export const usdK = (n: number) => (Math.abs(n) >= 10_000 ? (n < 0 ? '−' : '') + '$' + (Math.abs(n) / 1000).toFixed(Math.abs(n) >= 100_000 ? 0 : 1) + 'k' : usd(n));
export const pct = (x: number, d = 0) => (Number.isFinite(x) ? (x * 100).toFixed(d) + '%' : '—');
export const hrs = (h: number | null) => (h === null || !Number.isFinite(h) ? '—' : (Math.round(h * 10) / 10).toLocaleString('en-US') + 'h');
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const day = (t: number) => { const d = new Date(t); return `${MON[d.getUTCMonth()]} ${d.getUTCDate()}`; };
export const dayTime = (t: number) => {
  const d = new Date(t); const h = d.getUTCHours(); const m = d.getUTCMinutes();
  return `${day(t)}, ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')} UTC`;
};
export const monthLabel = (t: number) => { const d = new Date(t); return `${MON[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };

export function median(v: number[]) {
  if (!v.length) return NaN;
  const s = [...v].sort((a, b) => a - b);
  const n = s.length;
  return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2;
}
export function p90(v: number[]) {
  if (!v.length) return NaN;
  const s = [...v].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.ceil(0.9 * s.length) - 1)];
}
const sum = <T,>(xs: T[], f: (x: T) => number) => xs.reduce((s, x) => s + f(x), 0);

// ---------- filters ----------
const RANGE_DAYS: Record<Filters['range'], number> = { all: 9999, '6m': 182, '90d': 90, '30d': 30 };
export const RANGE_LABEL: Record<Filters['range'], string> = { all: 'All 12 cohorts', '6m': 'Last 6 months', '90d': 'Last 90 days', '30d': 'Last 30 days' };
export function applyFilters(list: Account[], f: Filters) {
  const from = ANCHOR - RANGE_DAYS[f.range] * DAY;
  return list.filter((a) =>
    a.signedAt >= from && (f.tier === 'all' || a.tier === f.tier) && (f.channel === 'all' || a.channel === f.channel) && (f.pod === 'all' || a.pod === f.pod) && (f.segment === 'all' || a.segment === f.segment));
}
export function filterLabel(f: Filters) {
  const parts = [RANGE_LABEL[f.range]];
  if (f.tier !== 'all') parts.push(TIER_SHORT[f.tier]);
  if (f.channel !== 'all') parts.push(f.channel);
  if (f.pod !== 'all') parts.push('CSM Pod ' + f.pod);
  if (f.segment !== 'all') parts.push(f.segment + ' clients');
  return parts.join(' · ');
}

// ---------- per-account facts ----------
export const real = (list: Account[]) => list.filter((a) => !a.isDuplicate);
export const mrrAt = (a: Account, t: number) => a.basePrice + sum(a.addOns.filter((x) => x.addedAt <= t), (x) => x.amount) - a.discount;
export const startMrr = (a: Account) => (a.liveAt ? mrrAt(a, a.liveAt) : a.basePrice);
export const currentMrr = (a: Account) => mrrAt(a, ANCHOR);
const NONPAY: VarianceCat[] = ['Failed Payments / Past Due', 'Paused Accounts Marked Live in CRM', 'Free Trials & Replacement Comps', 'Billing Cycle Timing Lags'];
export function payingAt(a: Account, t: number) {
  if (a.isDuplicate || a.liveAt === null || a.liveAt > t) return false;
  if (a.churnedAt !== null && a.churnedAt <= t) return false;
  if (a.varianceCat && NONPAY.includes(a.varianceCat) && a.varianceSince !== null && a.varianceSince <= t) return false;
  return true;
}
export function crmLiveAt(a: Account, t: number) {
  if (a.isDuplicate) return (a.varianceSince ?? 0) <= t;
  if (a.liveAt === null || a.liveAt > t) return false;
  if (a.churnedAt === null) return true;
  return a.churnLoggedAt === null || a.churnLoggedAt > t;
}
export const crmAmountAt = (a: Account, t: number) => (a.isDuplicate ? a.crmAmount : mrrAt(a, Math.min(t, a.churnedAt ?? t)));
export const goLiveHours = (a: Account) => (a.liveAt === null ? null : (a.liveAt - a.signedAt) / H);
export const stepHours = (a: Account) => STEPS.map((_, i) => (a.stageAt[i + 1] != null && a.stageAt[i] != null ? (a.stageAt[i + 1]! - a.stageAt[i]!) / H : null));
export const breached = (a: Account) => { const h = goLiveHours(a); return h !== null && h > SLA_H; };
export const activated = (a: Account) => a.firstTaskH !== null && a.firstTaskH <= 72;
export const earlyChurn = (a: Account) => a.churnedAt !== null && a.liveAt !== null && a.churnedAt - a.liveAt <= 90 * DAY;
export const m1Churn = (a: Account) => a.churnedAt !== null && a.liveAt !== null && a.churnedAt - a.liveAt <= 30 * DAY;
export const matured = (a: Account, t = ANCHOR) => a.liveAt !== null && a.liveAt <= t - 90 * DAY;
export const ownerOf = (a: Account) => {
  if (a.varianceCat === 'Unlogged Cancellations') return `CSM Pod ${a.pod}`;
  return VARIANCE_CATS.find((v) => v.cat === a.varianceCat)?.owner ?? '';
};
export const tierGroup = (t: Tier) => (isSpecialist(t) ? 'Specialist roles' : 'General VA');

export function currentStage(a: Account) {
  const k = a.stageAt.findIndex((x) => x === null);
  return k === -1 ? 5 : k; // index of the stage being worked toward
}
export function pipelineInfo(a: Account) {
  const k = currentStage(a);
  const elapsed = (ANCHOR - a.signedAt) / H;
  const inStage = (ANCHOR - (a.stageAt[k - 1] ?? a.signedAt)) / H;
  return { stage: k, step: k - 1, elapsed, inStage, stalled: elapsed > SLA_H || inStage > STAGE_STALL_H };
}

// ---------- KPIs ----------
export function paying(list: Account[], t = ANCHOR) {
  const xs = list.filter((a) => payingAt(a, t));
  return { n: xs.length, mrr: sum(xs, (a) => mrrAt(a, t)), list: xs };
}
export function crmLive(list: Account[], t = ANCHOR) {
  const xs = list.filter((a) => crmLiveAt(a, t));
  return { n: xs.length, mrr: sum(xs, (a) => crmAmountAt(a, t)), list: xs };
}
export function d90Retention(list: Account[], t = ANCHOR) {
  const xs = real(list).filter((a) => matured(a, t));
  const lost = xs.filter((a) => a.churnedAt !== null && a.churnedAt <= t && a.churnedAt - a.liveAt! <= 90 * DAY);
  return { n: xs.length, lost: lost.length, rate: xs.length ? 1 - lost.length / xs.length : NaN };
}
export function d90RetentionCrm(list: Account[]) {
  // what CRM would report: cancellations that were never logged look retained
  const xs = real(list).filter((a) => matured(a));
  const lost = xs.filter((a) => earlyChurn(a) && a.churnLoggedAt !== null);
  return { n: xs.length, lost: lost.length, rate: xs.length ? 1 - lost.length / xs.length : NaN };
}

export function execKpis(list: Account[]) {
  const golive = real(list).filter((a) => a.liveAt !== null);
  const wk = golive.filter((a) => a.liveAt! > LAST_WEEK);
  const P = paying(list), PL = paying(list, LAST_WEEK);
  const C = crmLive(list), CL = crmLive(list, LAST_WEEK);
  return {
    paying: P, payingLW: PL,
    sla: { n: golive.length, ok: golive.filter((a) => !breached(a)).length, rate: golive.length ? golive.filter((a) => !breached(a)).length / golive.length : NaN },
    slaWeek: { n: wk.length, ok: wk.filter((a) => !breached(a)).length },
    medianGoLive: median(golive.map((a) => goLiveHours(a)!)),
    medianWeek: median(wk.map((a) => goLiveHours(a)!)),
    d90: d90Retention(list), d90LW: d90Retention(list, LAST_WEEK),
    variance: { n: C.n - P.n, mrr: C.mrr - P.mrr },
    varianceLW: { n: CL.n - PL.n, mrr: CL.mrr - PL.mrr },
  };
}

// ---------- pipeline ----------
export function pipelineStats(list: Account[]) {
  const xs = real(list);
  const funnel = STAGES.map((name, k) => ({ name, n: xs.filter((a) => a.stageAt[k] != null).length }));
  const steps = STEPS.map((name, i) => {
    const hs = xs.map((a) => stepHours(a)[i]).filter((h): h is number => h !== null);
    const waiting = xs.filter((a) => a.liveAt === null && currentStage(a) === i + 1);
    return {
      name, owner: STEP_OWNER[i], median: median(hs), p90: p90(hs), n: hs.length,
      breachesDriven: xs.filter((a) => breached(a) && a.frictionStep === i).length,
      waiting: waiting.length, stalledNow: waiting.filter((a) => pipelineInfo(a).stalled).length,
    };
  });
  const golive = xs.filter((a) => a.liveAt !== null);
  const role = (['General VA', 'Specialist roles'] as const).map((g) => {
    const ys = golive.filter((a) => tierGroup(a.tier) === g);
    return {
      group: g, n: ys.length, breaches: ys.filter(breached).length,
      breachRate: ys.length ? ys.filter(breached).length / ys.length : NaN,
      medianMatch: median(ys.map((a) => stepHours(a)[2]!)),
      medianGoLive: median(ys.map((a) => goLiveHours(a)!)),
    };
  });
  const stalled = xs.filter((a) => a.liveAt === null && pipelineInfo(a).stalled)
    .map((a) => ({ a, ...pipelineInfo(a) }))
    .sort((p, q) => q.elapsed - p.elapsed);
  const onTrack = xs.filter((a) => a.liveAt === null && !pipelineInfo(a).stalled);
  const friction = [...golive.filter(breached), ...stalled.map((s) => s.a)];
  const teams = TEAMS.map((team) => ({
    team,
    general: friction.filter((a) => a.frictionTeam === team && !isSpecialist(a.tier)).length,
    specialist: friction.filter((a) => a.frictionTeam === team && isSpecialist(a.tier)).length,
  }));
  return { funnel, steps, role, stalled, onTrack, teams, golive };
}

// ---------- early-life health ----------
export interface HealthRow {
  a: Account; score: number; bucket: 'Healthy' | 'Watch' | 'At-Risk'; daysLive: number; weekly: number;
  parts: { label: string; got: number; max: number }[]; topSignal: string; action: string;
}
export function healthRows(list: Account[]): HealthRow[] {
  return real(list)
    .filter((a) => a.liveAt !== null && a.liveAt > ANCHOR - 90 * DAY && a.churnedAt === null)
    .map((a) => {
      const hLive = (ANCHOR - a.liveAt!) / H;
      const daysLive = Math.floor(hLive / 24);
      const recent = a.weeklyTasks.slice(-2).filter((_, k) => (k === 0 ? hLive > 7 * 24 : true));
      const weekly = recent.length ? sum(recent, (x) => x) / recent.length : 0;
      const ft = a.firstTaskH === null ? (hLive < 72 ? 15 : 0) : a.firstTaskH <= 72 ? 30 : 12;
      const vol = Math.min(25, (weekly / 16) * 25);
      const ci = (a.d7Done === false ? 0 : 10) + (a.d30Done === false ? 0 : 10);
      const rep = a.replacements === 0 ? 10 : a.replacements === 1 ? 4 : 0;
      const lag = Math.max(0, Math.min(15, ((24 - a.responseLagH) / 20) * 15));
      const parts = [
        { label: a.firstTaskH === null && hLive >= 72 ? 'No first task yet' : a.firstTaskH !== null && a.firstTaskH > 72 ? `First task took ${Math.round(a.firstTaskH)}h` : 'First task in 72h', got: ft, max: 30 },
        { label: `${Math.round(weekly)} tasks / week`, got: vol, max: 25 },
        { label: a.d7Done === false ? 'Missed Day-7 check-in' : a.d30Done === false ? 'Missed Day-30 check-in' : 'Check-ins on time', got: ci, max: 20 },
        { label: a.replacements ? `${a.replacements} replacement request${a.replacements > 1 ? 's' : ''}` : 'No replacement requests', got: rep, max: 10 },
        { label: `Client replies in ~${Math.round(a.responseLagH)}h`, got: lag, max: 15 },
      ];
      const score = Math.round(sum(parts, (p) => p.got));
      const bucket = score >= 70 ? 'Healthy' : score >= 45 ? 'Watch' : 'At-Risk';
      const worst = [...parts].sort((p, q) => p.got / p.max - q.got / q.max)[0];
      const k = parts.indexOf(worst);
      const actions = [
        'Book a 30-min first-task session with the VA and client this week',
        'Run a task-mapping call: list 10 recurring tasks to hand over',
        'CSM to complete the overdue check-in within 24h',
        'Do a root-cause call on the replacement before re-matching',
        'Agree a daily 15-min sync slot that overlaps US and PH hours',
      ];
      return { a, score, bucket, daysLive, weekly, parts, topSignal: worst.label, action: actions[k] } as HealthRow;
    })
    .sort((p, q) => p.score - q.score);
}
export function indicatorStats(list: Account[]) {
  const xs = real(list).filter((a) => matured(a));
  const rate = (ys: Account[]) => ({ n: ys.length, churn: ys.filter(earlyChurn).length, rate: ys.length ? ys.filter(earlyChurn).length / ys.length : NaN });
  return [
    { name: 'First task in 72h', yes: rate(xs.filter(activated)), no: rate(xs.filter((a) => !activated(a))), yesLabel: 'Yes', noLabel: 'No' },
    { name: 'Day-7 check-in', yes: rate(xs.filter((a) => a.d7Done === true)), no: rate(xs.filter((a) => a.d7Done === false)), yesLabel: 'Done', noLabel: 'Missed' },
    { name: 'Replacement requested', yes: rate(xs.filter((a) => a.replacements === 0)), no: rate(xs.filter((a) => a.replacements > 0)), yesLabel: 'None', noLabel: '1 or more' },
    { name: 'Client response lag', yes: rate(xs.filter((a) => a.responseLagH <= 12)), no: rate(xs.filter((a) => a.responseLagH > 12)), yesLabel: '≤12h', noLabel: '>12h' },
  ];
}

// ---------- retention ----------
export type CompareBy = 'all' | 'tier' | 'segment' | 'channel' | 'pod';
export const groupOf = (a: Account, by: CompareBy): string =>
  by === 'all' ? 'All accounts' : by === 'tier' ? tierGroup(a.tier) : by === 'segment' ? a.segment : by === 'channel' ? a.channel : 'Pod ' + a.pod;
export function survival(list: Account[], mode: 'logo' | 'grr' | 'nrr', by: CompareBy) {
  const xs = real(list).filter((a) => a.liveAt !== null);
  const groups = [...new Set(xs.map((a) => groupOf(a, by)))].sort();
  // chained (life-table) retention: each month's step uses only accounts observed through that month
  const val = (a: Account, m: number) => {
    const at = a.liveAt! + m * MONTH;
    if (a.churnedAt !== null && a.churnedAt <= at) return 0;
    if (mode === 'logo') return 1;
    return mode === 'grr' ? Math.min(mrrAt(a, at), startMrr(a)) : mrrAt(a, at);
  };
  const level: Record<string, number> = {};
  const rows = Array.from({ length: 13 }, (_, m) => {
    const row: Record<string, number | string | null> = { month: m };
    for (const g of groups) {
      if (m === 0) { level[g] = 1; row[g] = 1; continue; }
      const obs = xs.filter((a) => groupOf(a, by) === g && a.liveAt! + m * MONTH <= ANCHOR);
      const prev = sum(obs, (a) => val(a, m - 1));
      if (obs.length < 4 || prev === 0 || level[g] === undefined) { row[g] = null; delete level[g]; continue; }
      level[g] = level[g] * (sum(obs, (a) => val(a, m)) / prev);
      row[g] = level[g];
    }
    return row;
  });
  return { groups, rows };
}
export function cohortGrid(list: Account[], mode: 'logo' | 'grr' | 'nrr') {
  const xs = real(list).filter((a) => a.liveAt !== null);
  const key = (t: number) => { const d = new Date(t); return d.getUTCFullYear() * 12 + d.getUTCMonth(); };
  const keys = [...new Set(xs.map((a) => key(a.liveAt!)))].sort((a, b) => a - b);
  return keys.map((k) => {
    const ys = xs.filter((a) => key(a.liveAt!) === k);
    const cells = Array.from({ length: 12 }, (_, m) => {
      const obs = ys.filter((a) => a.liveAt! + m * MONTH <= ANCHOR);
      if (!obs.length || obs.length < ys.length) return null;
      const at = (a: Account) => a.liveAt! + m * MONTH;
      const alive = obs.filter((a) => a.churnedAt === null || a.churnedAt > at(a));
      if (mode === 'logo') return alive.length / obs.length;
      const base = sum(obs, startMrr);
      return sum(alive, (a) => (mode === 'grr' ? Math.min(mrrAt(a, at(a)), startMrr(a)) : mrrAt(a, at(a)))) / base;
    });
    return { label: MON[k % 12] + ' ' + String(Math.floor(k / 12)).slice(2), n: ys.length, cells };
  });
}
export function channelSegmentM1(list: Account[]) {
  const xs = real(list).filter((a) => a.liveAt !== null && a.liveAt <= ANCHOR - 30 * DAY);
  const chans: Channel[] = ['Paid Search', 'Outbound', 'Referral', 'Partner'];
  const segs: Segment[] = ['SMB', 'Mid-Market'];
  return chans.flatMap((c) => segs.map((s) => {
    const ys = xs.filter((a) => a.channel === c && a.segment === s);
    return {
      key: `${c} · ${s}`, channel: c, segment: s, n: ys.length,
      m1: ys.filter(m1Churn).length, m1Rate: ys.length ? ys.filter(m1Churn).length / ys.length : NaN,
      repRate: ys.length ? ys.filter((a) => a.replacements > 0).length / ys.length : NaN,
    };
  })).filter((r) => r.n > 0);
}
export function headlineRetention(list: Account[]) {
  const s = (mode: 'logo' | 'grr' | 'nrr') => survival(list, mode, 'all').rows;
  const pick = (rows: Record<string, unknown>[], m: number) => (rows[m]?.['All accounts'] as number | null) ?? NaN;
  const L = s('logo'), G = s('grr'), N = s('nrr');
  const last = (rows: Record<string, unknown>[]) => { for (let m = 12; m >= 0; m--) if (rows[m]['All accounts'] != null) return m; return 0; };
  const lm = last(L);
  return { m3: pick(L, 3), m12: pick(L, lm), m12Month: lm, grr: pick(G, last(G)), nrr: pick(N, last(N)), revMonth: last(G) };
}

// ---------- reconciliation ----------
export function reconStats(list: Account[]) {
  const C = crmLive(list), P = paying(list);
  const exceptions = C.list.filter((a) => !payingAt(a, ANCHOR));
  const cats = VARIANCE_CATS.map(({ cat, owner }) => {
    const ys = exceptions.filter((a) => a.varianceCat === cat);
    return { cat, owner, n: ys.length, mrr: sum(ys, (a) => crmAmountAt(a, ANCHOR)) };
  });
  const unexplained = exceptions.filter((a) => !a.varianceCat);
  const residual = C.mrr - sum(cats, (c) => c.mrr) - P.mrr;
  const ledger = exceptions.map((a) => ({
    a, amount: crmAmountAt(a, ANCHOR), days: Math.max(0, Math.floor((ANCHOR - (a.varianceSince ?? ANCHOR)) / DAY)), owner: ownerOf(a),
  })).sort((p, q) => q.amount - p.amount || q.days - p.days);
  const pods = (['A', 'B', 'C', 'D'] as Pod[]).map((p) => {
    const ys = real(list).filter((a) => a.pod === p && a.liveAt !== null);
    const d7 = ys.filter((a) => a.d7Done !== null);
    const d30 = ys.filter((a) => a.d30Done !== null);
    return {
      pod: p, n: ys.length,
      unlogged: exceptions.filter((a) => a.pod === p && a.varianceCat === 'Unlogged Cancellations').length,
      d7Rate: d7.length ? d7.filter((a) => a.d7Done).length / d7.length : NaN,
      d30Rate: d30.length ? d30.filter((a) => a.d30Done).length / d30.length : NaN,
    };
  });
  return { crm: C, paying: P, cats, ledger, residual, unexplained, pods };
}

// ---------- brief: what changed, bottlenecks ----------
export function whatChanged(list: Account[]) {
  const out: string[] = [];
  const now = paying(list), lw = paying(list, LAST_WEEK);
  const gained = now.list.filter((a) => !payingAt(a, LAST_WEEK));
  const lost = lw.list.filter((a) => !payingAt(a, ANCHOR));
  const delta = now.mrr - lw.mrr;
  out.push(`Active paying MRR is ${usd(now.mrr)}, ${delta >= 0 ? 'up' : 'down'} ${usd(Math.abs(delta))} on last week: ${gained.length} account${gained.length === 1 ? '' : 's'} started paying (+${usd(sum(gained, currentMrr))}) and ${lost.length} stopped (−${usd(sum(lost, (a) => mrrAt(a, LAST_WEEK)))}).`);
  const wk = real(list).filter((a) => a.liveAt !== null && a.liveAt > LAST_WEEK);
  if (wk.length) {
    const br = wk.filter(breached);
    const spec = br.filter((a) => isSpecialist(a.tier)).length;
    out.push(`${wk.length} account${wk.length === 1 ? '' : 's'} went live this week; ${br.length ? `${br.length} missed the 48h promise${spec ? ` (${spec} of them Specialist roles)` : ''}` : 'all inside the 48h promise'}.`);
  }
  const ps = pipelineStats(list);
  if (ps.stalled.length) {
    const top = ps.stalled[0];
    const inMatch = ps.stalled.filter((s) => s.step === 2).length;
    out.push(`${ps.stalled.length} onboarding${ps.stalled.length === 1 ? ' is' : 's are'} stalled now with ${usd(sum(ps.stalled, (s) => s.a.basePrice))} MRR waiting${inMatch ? `; ${inMatch} sit in PH Recruiting matching` : ''}. Longest: ${top.a.company}, ${Math.round(top.elapsed)}h since signing.`);
  }
  const canc = real(list).filter((a) => a.churnedAt !== null && a.churnedAt > LAST_WEEK && a.churnedAt <= ANCHOR);
  if (canc.length) {
    const unl = canc.filter((a) => a.churnLoggedAt === null).length;
    out.push(`${canc.length} cancellation${canc.length === 1 ? '' : 's'} this week (${usd(sum(canc, (a) => mrrAt(a, a.churnedAt!)))} MRR)${unl ? `; ${unl} not yet logged in CRM` : ''}.`);
  }
  const fails = real(list).filter((a) => a.varianceCat === 'Failed Payments / Past Due' && a.varianceSince! > LAST_WEEK);
  if (fails.length) out.push(`${fails.length} new failed payment${fails.length === 1 ? '' : 's'} this week (${usd(sum(fails, currentMrr))} MRR now past due).`);
  const k = execKpis(list);
  const dv = k.variance.mrr - k.varianceLW.mrr;
  out.push(`CRM shows ${usd(k.variance.mrr)} more live MRR than Billing across ${k.variance.n} accounts${dv ? `, ${dv > 0 ? 'up' : 'down'} ${usd(Math.abs(dv))} on last week` : ''}.`);
  return out;
}

export interface Bottleneck { key: string; title: string; mrr: number; mrrLabel: string; stage: string; team: string; why: string; fix: string; tab: string }
export function bottlenecks(list: Account[]): Bottleneck[] {
  const ps = pipelineStats(list);
  const hr = healthRows(list);
  const rc = reconStats(list);
  const specStalled = ps.stalled.filter((s) => s.step === 2);
  const specBreachEarly = hr.filter((h) => isSpecialist(h.a.tier) && breached(h.a));
  const role = ps.role.find((r) => r.group === 'Specialist roles')!;
  const gen = ps.role.find((r) => r.group === 'General VA')!;
  const noTask = hr.filter((h) => !activated(h.a) && (ANCHOR - h.a.liveAt!) / H >= 72);
  const obSmb = hr.filter((h) => h.a.channel === 'Outbound' && h.a.segment === 'SMB' && h.bucket !== 'Healthy');
  const cat = (c: VarianceCat) => rc.cats.find((x) => x.cat === c)!;
  const cands: Bottleneck[] = [
    {
      key: 'spec', title: 'Specialist matching is too slow for the 48h promise',
      mrr: sum(specStalled, (s) => s.a.basePrice) + sum(specBreachEarly, (h) => currentMrr(h.a)), mrrLabel: 'MRR stalled in matching or late to go live (last 90 days)',
      stage: 'PH Recruiting Match', team: 'PH Recruiting',
      why: Number.isFinite(role.breachRate) ? `${pct(role.breachRate)} of Specialist-role go-lives miss 48h; matching takes ${hrs(role.medianMatch)} median vs ${hrs(gen.medianMatch)} for General VAs.` : 'No Specialist-role go-lives in this filter.',
      fix: 'Keep a pre-vetted bench per specialist role family and start sourcing at Signed Deal, not at Intake.', tab: 'pipeline',
    },
    {
      key: 'act', title: 'New clients who skip the first task in 72h',
      mrr: sum(noTask, (h) => currentMrr(h.a)), mrrLabel: 'MRR in early-life accounts with no first task in 72h',
      stage: 'Days 0–3 after go-live', team: 'Customer Success',
      why: `${noTask.length} early-life account${noTask.length === 1 ? '' : 's'} missed the 72h first task; that group churns about 3x as often in months 1–3.`,
      fix: 'Book a first-task session with VA and client before go-live, and alert the CSM at hour 48 if nothing is logged.', tab: 'health',
    },
    {
      key: 'fail', title: 'Failed payments still not recovered',
      mrr: cat('Failed Payments / Past Due').mrr, mrrLabel: 'MRR past due', stage: 'Billing renewal', team: 'Finance / Billing',
      why: `${cat('Failed Payments / Past Due').n} live accounts are past due; CRM still counts them as live.`,
      fix: 'Send a card-update link the same day, call at day 3, and pause service at day 10 with CS looped in.', tab: 'recon',
    },
    {
      key: 'pause', title: 'Paused accounts counted as live',
      mrr: cat('Paused Accounts Marked Live in CRM').mrr, mrrLabel: 'MRR paused but shown live', stage: 'Account status', team: 'Customer Success',
      why: `${cat('Paused Accounts Marked Live in CRM').n} paused accounts still read Live in CRM, so the pipeline to restart them is invisible.`,
      fix: 'Add a Paused status in CRM with a restart date and a CSM call 7 days before it.', tab: 'recon',
    },
    {
      key: 'podb', title: 'Cancellations not logged in CRM',
      mrr: cat('Unlogged Cancellations').mrr, mrrLabel: 'MRR overstated in CRM', stage: 'Offboarding', team: 'CSM Pod B / RevOps',
      why: `${cat('Unlogged Cancellations').n} cancellations never reached CRM, ${rc.cats ? rc.ledger.filter((l) => l.a.varianceCat === 'Unlogged Cancellations' && l.a.pod === 'B').length : 0} of them in Pod B, which also has the lowest Day-7 check-in rate.`,
      fix: 'Make a Billing cancellation auto-close the CRM record, and review Pod B check-ins weekly.', tab: 'recon',
    },
    {
      key: 'obsmb', title: 'Outbound SMB clients arrive with the wrong expectations',
      mrr: sum(obSmb, (h) => currentMrr(h.a)), mrrLabel: 'MRR in Outbound SMB early-life accounts on Watch or At-Risk',
      stage: 'Sales → CS handoff', team: 'Sales + Customer Success',
      why: 'Outbound SMB clients churn more in month 1 and ask for more VA replacements than Referral clients.',
      fix: 'Add a scope-and-hours checklist to every Outbound close and a joint Sales-CS kickoff call.', tab: 'retention',
    },
  ];
  return cands.filter((c) => c.mrr > 0).sort((a, b) => b.mrr - a.mrr);
}

// ---------- what-if ----------
export function whatIf(list: Account[], p: { matchCut: number; recoverPct: number; actLift: number }) {
  const xs = real(list).filter((a) => a.liveAt !== null);
  const span = Math.max(1, (ANCHOR - Math.min(...real(ALL).map((a) => a.signedAt))) / MONTH);
  const yearly = (n: number) => (n * 12) / Math.min(12, Math.max(1, span));
  const mat = xs.filter((a) => matured(a));
  const rate = (ys: Account[]) => (ys.length ? ys.filter(earlyChurn).length / ys.length : 0);
  // 1. matching cut
  const spec = xs.filter((a) => isSpecialist(a.tier));
  const newBreach = (a: Account) => {
    const sh = stepHours(a);
    const cut = Math.min(p.matchCut, Math.max(0, (sh[2] ?? 0) - 6));
    return goLiveHours(a)! - cut > SLA_H;
  };
  const avoided = spec.filter((a) => breached(a) && !newBreach(a)).length;
  const rB = rate(mat.filter(breached)), rOK = rate(mat.filter((a) => !breached(a)));
  const avgSpec = spec.length ? sum(spec, startMrr) / spec.length : 0;
  const arr1 = yearly(avoided) * Math.max(0, rB - rOK) * avgSpec * 12;
  // 2. failed payments
  const failed = sum(xs.filter((a) => a.varianceCat === 'Failed Payments / Past Due' && a.churnedAt === null), currentMrr);
  const arr2 = (p.recoverPct / 100) * failed * 12;
  // 3. activation lift
  const rNo = rate(mat.filter((a) => !activated(a))), rYes = rate(mat.filter(activated));
  const avgAll = xs.length ? sum(xs, startMrr) / xs.length : 0;
  const arr3 = yearly(xs.length) * (p.actLift / 100) * Math.max(0, rNo - rYes) * avgAll * 12;
  return {
    arr1, arr2, arr3, total: arr1 + arr2 + arr3,
    avoided, specBreaches: spec.filter(breached).length, rB, rOK, avgSpec, failed, rNo, rYes, avgAll, yearlyGoLives: yearly(xs.length),
  };
}

// ---------- weekly brief markdown ----------
export function briefMarkdown(list: Account[], label: string) {
  const k = execKpis(list);
  const b = bottlenecks(list).slice(0, 3);
  const lines = [
    `# Wing Ops Pulse — weekly post-sale brief`,
    `Week ending Fri ${day(ANCHOR)} 2026 · ${label} · synthetic demo data`,
    ``,
    `## Headline numbers`,
    `- Active paying MRR: **${usd(k.paying.mrr)}** (${k.paying.mrr - k.payingLW.mrr >= 0 ? '+' : '−'}${usd(Math.abs(k.paying.mrr - k.payingLW.mrr))} WoW) across ${k.paying.n} accounts`,
    `- 48h go-live SLA: **${pct(k.sla.rate)}** of ${k.sla.n} go-lives (this week ${k.slaWeek.ok} of ${k.slaWeek.n})`,
    `- Median time to go-live: **${hrs(k.medianGoLive)}**`,
    `- Day-90 logo retention: **${pct(k.d90.rate, 1)}**`,
    `- CRM vs Billing variance: **${usd(k.variance.mrr)}** across ${k.variance.n} accounts`,
    ``,
    `## What changed this week`,
    ...whatChanged(list).map((s) => `- ${s}`),
    ``,
    `## Fix first`,
    ...b.map((x, i) => `${i + 1}. **${x.title}** — ${usd(x.mrr)} ${x.mrrLabel.toLowerCase()}. Owner: ${x.team}. ${x.fix}`),
  ];
  return lines.join('\n');
}

export const findings = (list: Account[]) => {
  const ps = pipelineStats(list);
  const spec = ps.role.find((r) => r.group === 'Specialist roles')!;
  const gen = ps.role.find((r) => r.group === 'General VA')!;
  const ind = indicatorStats(list)[0];
  const rc = reconStats(list);
  const pods = rc.pods;
  const lowest = [...pods].sort((a, b) => a.d7Rate - b.d7Rate)[0];
  const cs = channelSegmentM1(list);
  const ob = cs.find((r) => r.key === 'Outbound · SMB');
  const refN = cs.filter((r) => r.channel === 'Referral');
  const ref = { n: sum(refN, (r) => r.n), m1: sum(refN, (r) => r.m1), rep: sum(refN, (r) => r.repRate * r.n) };
  return { spec, gen, ind, pods, lowest, ob, ref, unlogged: rc.ledger.filter((l) => l.a.varianceCat === 'Unlogged Cancellations') };
};

export { STAGES, STEPS, STEP_OWNER, TEAMS, SLA_H, ANCHOR, DAY, H, MONTH, WEEK };
export type { Team };

import type { Account, AddOn, Channel, Pod, Segment, Team, Tier, VarianceCat } from './types';

export const H = 3_600_000;
export const DAY = 24 * H;
/** Snapshot moment for the demo: Friday 18 Dec 2026, end of the US business day. */
export const ANCHOR = Date.UTC(2026, 11, 18, 23, 0);
export const WEEK = 7 * DAY;
export const MONTH = 30.44 * DAY;

export const PRICES: Record<Tier, number> = { PT: 699, FT: 999, SPEC: 1499, EXEC: 1999 };
export const TIER_LABEL: Record<Tier, string> = {
  PT: 'General VA · Part-Time',
  FT: 'General VA · Full-Time',
  SPEC: 'Specialist',
  EXEC: 'Executive / Technical',
};
export const TIER_SHORT: Record<Tier, string> = { PT: 'GVA Part-Time', FT: 'GVA Full-Time', SPEC: 'Specialist', EXEC: 'Exec / Technical' };
export const isSpecialist = (t: Tier) => t === 'SPEC' || t === 'EXEC';

export const STAGES = ['Signed Deal', 'Payment Verified', 'Intake Complete', 'PH Recruiting Match', 'Training & Workspace Setup', 'Go-Live'];
/** step i runs from STAGES[i] to STAGES[i+1] */
export const STEPS = ['Payment verification', 'Client intake', 'PH Recruiting match', 'Training & workspace setup', 'Go-live handoff'];
export const STEP_OWNER: Team[] = ['Finance / Billing', 'Customer Success', 'PH Recruiting', 'PH Ops', 'Customer Success'];
export const TEAMS: Team[] = ['Sales', 'Finance / Billing', 'Customer Success', 'PH Recruiting', 'PH Ops'];
export const SLA_H = 48;
export const STAGE_STALL_H = 18;

export const VARIANCE_CATS: { cat: VarianceCat; owner: string }[] = [
  { cat: 'Failed Payments / Past Due', owner: 'Finance / Billing' },
  { cat: 'Paused Accounts Marked Live in CRM', owner: 'Customer Success' },
  { cat: 'Unlogged Cancellations', owner: 'CSM Pod B' },
  { cat: 'Free Trials & Replacement Comps', owner: 'Sales / CS' },
  { cat: 'Billing Cycle Timing Lags', owner: 'Finance / Billing' },
  { cat: 'Duplicate CRM Records', owner: 'RevOps' },
];

const CSMS: Record<Pod, string[]> = {
  A: ['Jess Alvarez', 'Marco Reyes'],
  B: ['Dana Cruz', 'Leo Santos'],
  C: ['Priya Nair', 'Carla Mendoza'],
  D: ['Tom Bautista', 'Aileen Go'],
};

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generate(seed = 20261218): Account[] {
  const r = mulberry32(seed);
  const u = (a: number, b: number) => a + (b - a) * r();
  const half = (x: number) => Math.round(x * 2) / 2;
  const ri = (a: number, b: number) => Math.floor(u(a, b + 1));
  const shuffle = <T,>(arr: T[]) => {
    const x = [...arr];
    for (let i = x.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [x[i], x[j]] = [x[j], x[i]];
    }
    return x;
  };
  const normal = () => {
    const a = Math.max(1e-9, r()), b = r();
    return Math.sqrt(-2 * Math.log(a)) * Math.cos(2 * Math.PI * b);
  };
  const weighted = <T,>(items: T[], w: (t: T) => number): T => {
    const ws = items.map(w);
    const total = ws.reduce((s, x) => s + x, 0);
    let k = r() * total;
    for (let i = 0; i < items.length; i++) {
      k -= ws[i];
      if (k <= 0) return items[i];
    }
    return items[items.length - 1];
  };

  // ---------- company names ----------
  const pre = ['Harbor', 'Brightline', 'Cedar', 'Summit', 'Northfield', 'Bluewater', 'Ironwood', 'Lakeshore', 'Redwood', 'Silverpine', 'Meridian', 'Keystone', 'Oakridge', 'Westbrook', 'Stonegate', 'Pinecrest', 'Riverbend', 'Clearview', 'Highland', 'Maplewood', 'Sterling', 'Copperleaf', 'Granite', 'Fairway', 'Sunridge', 'Evergreen', 'Bayside', 'Foxglove', 'Kingsley', 'Larkspur', 'Millbrook', 'Northstar', 'Parkside', 'Quarry', 'Ridgeway', 'Sagebrush', 'Tidewater', 'Vantage', 'Willowbrook', 'Ashford'];
  const suf = ['Dental Group', 'Realty', 'Law PLLC', 'Home Services', 'Insurance Agency', 'Logistics', 'Wealth Advisors', 'Property Management', 'Roofing', 'Physical Therapy', 'Accounting', 'Marketing Co.', 'Medical Billing', 'Construction', 'Recruiting', 'Commerce', 'HVAC', 'Title & Escrow', 'Pediatrics', 'Capital'];
  const names = shuffle(pre.flatMap((p) => suf.map((s) => `${p} ${s}`)));
  let nameIdx = 0;

  // ---------- slots (time-ordered) ----------
  const ELIG = 121, REC = 42;
  const eligStart = Date.UTC(2026, 0, 5), eligEnd = Date.UTC(2026, 8, 13);
  const recStart = Date.UTC(2026, 8, 21), recEnd = Date.UTC(2026, 11, 12);
  type Life = 'eligible' | 'recent' | 'pipeline';
  interface Slot {
    life: Life; i: number; signedAt: number; tier?: Tier; act: boolean; breach?: boolean;
    churn?: 'm1' | 'm23' | 'late'; churnAt?: number; unlogged?: boolean;
    exc?: VarianceCat; excSince?: number; excNote?: string;
    acct?: Partial<Account>;
  }
  const bizHour = () => ri(14, 22) * H + ri(0, 3) * 15 * 60_000;
  const elig: Slot[] = Array.from({ length: ELIG }, (_, i) => ({
    life: 'eligible', i, act: true,
    signedAt: eligStart + Math.floor(((i + 0.5) / ELIG) * (eligEnd - eligStart) / DAY) * DAY + bizHour(),
  }));
  const rec: Slot[] = Array.from({ length: REC }, (_, i) => ({
    life: 'recent', i, act: true,
    signedAt: recStart + Math.floor(((i + 0.5) / REC) * (recEnd - recStart) / DAY) * DAY + bizHour(),
  }));
  const live = [...elig, ...rec];

  // ---------- forced roles ----------
  // timing lags: the two newest go-lives; free trial: a fresh go-live
  rec[41].tier = 'FT'; rec[40].tier = 'FT'; rec[38].tier = 'FT';
  // unlogged cancellations (true churn, CRM still says Live)
  rec[6].tier = 'PT'; rec[6].act = false; rec[6].churn = 'm1'; rec[6].unlogged = true; rec[6].churnAt = ANCHOR - 52 * DAY;
  rec[19].tier = 'SPEC'; rec[19].act = false; rec[19].churn = 'm1'; rec[19].unlogged = true; rec[19].churnAt = ANCHOR - 21 * DAY;
  elig[112].tier = 'SPEC'; elig[112].churn = 'm23'; elig[112].unlogged = true; elig[112].churnAt = ANCHOR - 37 * DAY;
  elig[60].tier = 'FT'; elig[60].churn = 'late'; elig[60].unlogged = true; elig[60].churnAt = ANCHOR - 8 * DAY;
  // a logged early churn among recent go-lives
  rec[24].churn = 'm1';

  // ---------- tiers ----------
  const pool: Tier[] = [];
  const evCounts: Record<Tier, number> = { PT: 42, FT: 71, SPEC: 35, EXEC: 15 };
  for (const s of live) if (s.tier) evCounts[s.tier]--;
  (Object.keys(evCounts) as Tier[]).forEach((t) => { for (let k = 0; k < evCounts[t]; k++) pool.push(t); });
  const sh = shuffle(pool);
  for (const s of live) if (!s.tier) s.tier = sh.pop()!;

  // ---------- activation (first task in 72h) ----------
  const nonActElig = shuffle(elig.filter((s) => s.i !== 112 && s.i !== 60)).slice(0, 25);
  nonActElig.forEach((s) => (s.act = false));
  const recNonActNeeded = 9 - rec.filter((s) => !s.act).length;
  shuffle(rec.filter((s) => s.act && s.i <= 35 && s.i !== 24)).slice(0, recNonActNeeded).forEach((s) => (s.act = false));

  // ---------- onboarding hours & SLA breach ----------
  const gen = live.filter((s) => !isSpecialist(s.tier!));
  const spec = live.filter((s) => isSpecialist(s.tier!));
  const matchH = new Map<Slot, number>();
  {
    const raw = gen.map(() => Math.min(30, Math.max(3, Math.exp(Math.log(11) + 0.42 * normal()))));
    const sorted = [...raw].sort((a, b) => a - b);
    const m = sorted[Math.floor(sorted.length / 2)];
    gen.forEach((s, k) => matchH.set(s, half((raw[k] * 11) / m)));
    // force exact median 11
    const byVal = [...gen].sort((a, b) => matchH.get(a)! - matchH.get(b)!);
    matchH.set(byVal[Math.floor(byVal.length / 2)], 11);
  }
  {
    const raw = spec.map(() => Math.min(64, Math.max(12, Math.exp(Math.log(31) + 0.33 * normal()))));
    const order = spec.map((_, k) => k).sort((a, b) => raw[a] - raw[b]);
    const vals = order.map((k) => raw[k]);
    const m = (vals[24] + vals[25]) / 2;
    const scaled = vals.map((v) => half((v * 31) / m));
    scaled[24] = 31; scaled[25] = 31;
    for (let k = 23; k >= 0; k--) scaled[k] = Math.min(scaled[k], scaled[k + 1]);
    for (let k = 26; k < scaled.length; k++) scaled[k] = Math.max(scaled[k], scaled[k - 1]);
    order.forEach((k, rank) => {
      matchH.set(spec[k], scaled[rank]);
      spec[k].breach = rank >= 19; // top 31 by matching time breach the SLA
    });
    // a little realism: two near-boundary swaps (driven by other stages)
    const rk = (rank: number) => spec[order[rank]];
    for (const [a, b] of [[17, 20], [18, 22]]) {
      rk(a).breach = true;
      rk(b).breach = false;
    }
  }
  const genBreach = new Set(shuffle(gen).slice(0, 12));
  gen.forEach((s) => (s.breach = genBreach.has(s)));

  const steps = new Map<Slot, number[]>();
  const friction = new Map<Slot, { step: number; team: Team; reason: string }>();
  const genReasons: { step: number; team: Team; reason: string }[] = [
    { step: 0, team: 'Finance / Billing', reason: 'Card declined at signup; payment retried two days later' },
    { step: 0, team: 'Finance / Billing', reason: 'Client paid by wire; transfer took 3 days to clear' },
    { step: 1, team: 'Sales', reason: 'Sales handoff notes missing role scope; intake call re-run' },
    { step: 1, team: 'Sales', reason: 'Deal closed with unclear start date; intake rescheduled' },
    { step: 1, team: 'Customer Success', reason: 'Client missed the intake call; rebooked next day' },
    { step: 3, team: 'PH Ops', reason: 'Client tool access (CRM, inbox) not granted for training' },
    { step: 3, team: 'PH Ops', reason: 'Workspace setup waited on client SSO approval' },
  ];
  for (const s of live) {
    const st = [half(u(1, 5)), half(u(3, 9)), matchH.get(s)!, half(u(4, 11)), half(u(1, 4))];
    const total = () => st.reduce((a, b) => a + b, 0);
    if (s.breach) {
      if (isSpecialist(s.tier!) && st[2] >= 24) {
        friction.set(s, { step: 2, team: 'PH Recruiting', reason: pickSpecReason(st[2]) });
        if (total() <= SLA_H) st[3] += half(SLA_H + 0.5 + u(0, 10) - total());
      } else {
        const fr = isSpecialist(s.tier!) ? genReasons[5] : genReasons[ri(0, genReasons.length - 1)];
        friction.set(s, fr);
        if (total() <= SLA_H) st[fr.step] += half(SLA_H + 1 + u(0, 22) - total());
      }
    } else {
      // keep on-time accounts on time
      let over = total() - (SLA_H - 0.5);
      for (const k of [3, 1, 0, 4]) {
        if (over <= 0) break;
        const cut = Math.min(over, st[k] - [1, 2, 0, 3, 1][k]);
        st[k] = half(st[k] - cut);
        over = total() - (SLA_H - 0.5);
      }
    }
    steps.set(s, st);
  }
  function pickSpecReason(h: number) {
    const opts = [
      'Thin bench for this specialist skill set; shortlist re-sourced',
      'Client rejected first two specialist candidates',
      'Skills test scheduling across PH and US time zones',
      'Specialist candidate pool exhausted; widened search',
    ];
    return opts[Math.floor(h * 7) % opts.length];
  }

  // ---------- churn (true cancellations) ----------
  // quotas: eligible nonAct 10 early (7 M1, 3 M2-3) + 1 late; act 12 early (5 M1, 7 M2-3) + 3 late; recent 3 M1.
  const tierChurnLeft: Record<Tier, number> = { PT: 9, FT: 10, SPEC: 7, EXEC: 3 };
  for (const s of live) if (s.churn) tierChurnLeft[s.tier!]--;
  const pickChurn = (cands: Slot[], kind: 'm1' | 'm23' | 'late') => {
    const ok = cands.filter((s) => !s.churn && tierChurnLeft[s.tier!] > 0);
    const s = weighted(ok, (x) => (x.breach ? 2.4 : 1) * (tierChurnLeft[x.tier!] + 0.5));
    s.churn = kind;
    tierChurnLeft[s.tier!]--;
  };
  const quota = (life: Slot[], act: boolean, kind: 'm1' | 'm23' | 'late', n: number) => {
    const have = life.filter((s) => s.act === act && s.churn === kind).length;
    for (let k = have; k < n; k++)
      pickChurn(life.filter((s) => s.act === act && (kind !== 'late' || s.i < 90) && s.i !== 112 && s.i !== 60), kind);
  };
  quota(elig, false, 'm1', 7);
  quota(elig, false, 'm23', 3);
  quota(elig, false, 'late', 1);
  quota(elig, true, 'm1', 5);
  quota(elig, true, 'm23', 7);
  quota(elig, true, 'late', 3);

  // ---------- channel / segment / pod ----------
  const chW: Record<Channel, number> = { 'Paid Search': 0.3, Outbound: 0.26, Referral: 0.29, Partner: 0.15 };
  const m1Mix: [Channel, Segment][] = shuffle([
    ['Outbound', 'SMB'], ['Outbound', 'SMB'], ['Outbound', 'SMB'], ['Outbound', 'SMB'], ['Outbound', 'SMB'], ['Outbound', 'SMB'], ['Outbound', 'SMB'], ['Outbound', 'SMB'],
    ['Paid Search', 'SMB'], ['Paid Search', 'SMB'], ['Paid Search', 'Mid-Market'], ['Partner', 'SMB'], ['Referral', 'SMB'], ['Outbound', 'Mid-Market'], ['Paid Search', 'SMB'],
  ]);
  const seg = (t: Tier): Segment => (r() < (isSpecialist(t) ? 0.5 : 0.8) ? 'SMB' : 'Mid-Market');
  const chan = (): Channel => weighted(Object.keys(chW) as Channel[], (c) => chW[c]);
  const podPick = (): Pod => (['A', 'B', 'C', 'D'] as Pod[])[ri(0, 3)];
  const meta = new Map<Slot, { channel: Channel; segment: Segment; pod: Pod }>();
  for (const s of live) {
    if (s.churn === 'm1') {
      const [c, g] = m1Mix.pop()!;
      meta.set(s, { channel: c, segment: g, pod: podPick() });
    } else {
      let c = chan();
      let g = seg(s.tier!);
      // the other early leavers lean outbound too, but less
      if (s.churn && r() < 0.35) { c = 'Outbound'; g = 'SMB'; }
      // keep surviving Outbound SMB from looking healthier than it is: some move to other channels
      if (!s.churn && c === 'Outbound' && g === 'SMB' && r() < 0.25) c = 'Paid Search';
      meta.set(s, { channel: c, segment: g, pod: podPick() });
    }
  }
  meta.get(rec[6])!.pod = 'B';
  meta.get(rec[19])!.pod = 'B';
  meta.get(elig[112])!.pod = 'B';
  meta.get(elig[60])!.pod = 'D';
  // Pod B should hold no other unlogged cases (by construction) — and no pod has more.

  // ---------- go-live & churn dates ----------
  const liveAtOf = new Map<Slot, number>();
  for (const s of live) liveAtOf.set(s, s.signedAt + steps.get(s)!.reduce((a, b) => a + b, 0) * H);
  for (const s of live) {
    if (!s.churn || s.churnAt) continue;
    const L = liveAtOf.get(s)!;
    const maxDays = Math.floor((ANCHOR - L) / DAY) - 2;
    let d: number;
    if (s.churn === 'm1') d = ri(9, Math.min(30, maxDays));
    else if (s.churn === 'm23') d = ri(32, Math.min(88, maxDays));
    else d = ri(96, Math.max(97, Math.min(230, maxDays)));
    s.churnAt = L + d * DAY + ri(14, 22) * H;
  }

  // ---------- non-paying live exceptions ----------
  const active = live.filter((s) => !s.churn);
  const takeExc = (cands: Slot[], tier: Tier, cat: VarianceCat, since: (s: Slot) => number, note: string, pref?: (s: Slot) => number) => {
    const ok = cands.filter((s) => !s.exc && s.tier === tier);
    const s = pref ? weighted(ok, pref) : ok[ri(0, ok.length - 1)];
    s.exc = cat;
    s.excSince = since(s);
    s.excNote = note;
    return s;
  };
  rec[41].exc = 'Billing Cycle Timing Lags'; rec[41].excSince = liveAtOf.get(rec[41]); rec[41].excNote = 'Went live after the billing run; first invoice goes out Mon 21 Dec';
  rec[40].exc = 'Billing Cycle Timing Lags'; rec[40].excSince = liveAtOf.get(rec[40]); rec[40].excNote = 'Went live after the billing run; first invoice goes out Mon 21 Dec';
  rec[38].exc = 'Free Trials & Replacement Comps'; rec[38].excSince = liveAtOf.get(rec[38]); rec[38].excNote = '14-day free trial agreed by Sales; converts on 24 Dec';
  const failedDays = [3, 6, 9, 13, 19, 26];
  const failedTiers: Tier[] = ['FT', 'FT', 'SPEC', 'FT', 'FT', 'FT'];
  failedDays.forEach((d, k) => {
    const since = ANCHOR - d * DAY - ri(1, 6) * H;
    takeExc(active.filter((s) => liveAtOf.get(s)! < since - 30 * DAY), failedTiers[k], 'Failed Payments / Past Due', () => since,
      ['Card expired; dunning emails unanswered', 'Insufficient funds on renewal', 'Bank flagged the charge as unusual', 'Card replaced after fraud alert', 'Renewal declined twice', 'ACH return: account closed'][k]);
  });
  const pausedDays = [11, 17, 24, 33, 46];
  const pausedTiers: Tier[] = ['FT', 'SPEC', 'FT', 'FT', 'FT'];
  pausedDays.forEach((d, k) => {
    const since = ANCHOR - d * DAY;
    takeExc(active.filter((s) => s.life === 'eligible'), pausedTiers[k], 'Paused Accounts Marked Live in CRM', () => since,
      ['Client paused for holiday slowdown', 'Paused while client restructures team', 'Seasonal pause until January', 'Paused pending budget approval', 'Paused after VA leave; no replacement requested'][k]);
  });
  [5, 15].forEach((d, k) => {
    const since = ANCHOR - d * DAY;
    takeExc(active.filter((s) => liveAtOf.get(s)! < since - 20 * DAY), 'FT', 'Free Trials & Replacement Comps', () => since,
      k === 0 ? 'Free month comped after VA replacement' : 'Replacement comp: two weeks free after mismatch');
  });

  // ---------- assemble accounts ----------
  const accounts: Account[] = [];
  const addOnPlan: { name: string; amount: number }[] = [
    ...Array(6).fill({ name: 'Tool licence pass-through', amount: 129 }),
    ...Array(3).fill({ name: 'Weekend coverage', amount: 149 }),
    ...Array(3).fill({ name: 'Bilingual support', amount: 199 }),
  ];
  const payingSlots = live.filter((s) => !s.churn && !s.exc);
  const early = shuffle(payingSlots.filter((s) => liveAtOf.get(s)! < Date.UTC(2026, 4, 1)));
  const expanders = early.slice(0, 5);
  const starters = shuffle(payingSlots.filter((s) => !expanders.includes(s)))
    .sort((a, b) => (meta.get(b)!.segment === 'Mid-Market' ? 1 : 0) - (meta.get(a)!.segment === 'Mid-Market' ? 1 : 0))
    .slice(0, 7);
  const addOnMap = new Map<Slot, AddOn[]>();
  [...starters, ...expanders].forEach((s, k) => {
    const L = liveAtOf.get(s)!;
    const at = k >= 7 ? L + ri(45, 140) * DAY : L;
    addOnMap.set(s, [{ ...addOnPlan[(k * 5) % 12], addedAt: at }]);
  });

  // check-in quotas per pod
  const d7Rate: Record<Pod, number> = { A: 0.91, B: 0.58, C: 0.86, D: 0.88 };
  const d30Rate: Record<Pod, number> = { A: 0.88, B: 0.6, C: 0.84, D: 0.86 };
  const d7 = new Map<Slot, boolean>();
  const d30 = new Map<Slot, boolean>();
  (['A', 'B', 'C', 'D'] as Pod[]).forEach((p) => {
    const inPod = live.filter((s) => meta.get(s)!.pod === p);
    const due7 = inPod.filter((s) => liveAtOf.get(s)! + 7 * DAY <= Math.min(ANCHOR, s.churnAt ?? Infinity));
    const n7 = Math.round(d7Rate[p] * due7.length);
    const order7 = [...due7].sort((a, b) => (a.act ? 0 : 1) + (a.churn ? 1 : 0) + r() * 1.6 - ((b.act ? 0 : 1) + (b.churn ? 1 : 0) + r() * 1.6));
    order7.forEach((s, k) => d7.set(s, k < n7));
    const due30 = inPod.filter((s) => liveAtOf.get(s)! + 30 * DAY <= Math.min(ANCHOR, s.churnAt ?? Infinity));
    const n30 = Math.round(d30Rate[p] * due30.length);
    shuffle(due30).sort((a, b) => (a.act ? 0 : 1) - (b.act ? 0 : 1)).forEach((s, k) => d30.set(s, k < n30));
  });

  let idNo = 1001;
  const allSlots = [...live].sort((a, b) => a.signedAt - b.signedAt);
  for (const s of allSlots) {
    const m = meta.get(s)!;
    const L = liveAtOf.get(s)!;
    const st = steps.get(s)!;
    const stageAt: number[] = [s.signedAt];
    st.forEach((h) => stageAt.push(stageAt[stageAt.length - 1] + h * H));
    const end = Math.min(ANCHOR, s.churnAt ?? ANCHOR);
    const hoursLive = (end - L) / H;
    const outboundSMB = m.channel === 'Outbound' && m.segment === 'SMB';
    let firstTaskH: number | null = s.act ? half(u(3, 66)) : r() < (s.churn ? 0.5 : 0.25) ? null : half(u(80, 180));
    if (firstTaskH !== null && firstTaskH > hoursLive) firstTaskH = null;
    const base = s.act ? u(11, 26) : u(1.5, 6);
    const weeklyTasks = Array.from({ length: 6 }, (_, w) => {
      const wkEnd = ANCHOR - (5 - w) * WEEK;
      const wkStart = wkEnd - WEEK;
      if (wkEnd <= L || (s.churnAt && wkStart >= s.churnAt)) return 0;
      if (s.exc === 'Paused Accounts Marked Live in CRM' && s.excSince && wkStart >= s.excSince) return 0;
      const fade = s.churnAt && s.churnAt - wkStart < 3 * WEEK ? 0.45 : 1;
      const partial = Math.min(1, (wkEnd - Math.max(L, wkStart)) / WEEK);
      return Math.max(0, Math.round((base + normal() * 2) * fade * partial));
    });
    const replacements = (() => {
      const p = (outboundSMB ? 0.42 : 0.12) + (s.churn ? 0.25 : 0) + (s.act ? 0 : 0.1);
      return r() < p ? (r() < 0.3 ? 2 : 1) : 0;
    })();
    const responseLagH = half((s.act ? u(1.5, 9) : u(9, 30)) + (outboundSMB ? u(0, 6) : 0));
    const discount = s === rec[19] ? 100 : 0;
    const addOns = addOnMap.get(s) ?? [];
    const crmAmount = PRICES[s.tier!] + addOns.reduce((a, x) => a + x.amount, 0) - discount;
    const churnLogged = s.churn && !s.unlogged ? Math.min(ANCHOR - H, s.churnAt! + ri(1, 3) * DAY) : null;
    const crmStatus: Account['crmStatus'] = s.churn && !s.unlogged ? 'Churned' : 'Live';
    let billingStatus = 'Active — Paying';
    if (s.churn) billingStatus = 'Cancelled';
    else if (s.exc === 'Failed Payments / Past Due') billingStatus = 'Past Due';
    else if (s.exc === 'Paused Accounts Marked Live in CRM') billingStatus = 'Paused';
    else if (s.exc === 'Free Trials & Replacement Comps') billingStatus = 'Trial / Comp ($0)';
    else if (s.exc === 'Billing Cycle Timing Lags') billingStatus = 'Pending first invoice';
    const fr = friction.get(s);
    const pod = m.pod;
    accounts.push({
      id: `WA-${idNo++}`,
      company: names[nameIdx++],
      tier: s.tier!,
      segment: m.segment,
      channel: m.channel,
      pod,
      csm: CSMS[pod][ri(0, 1)],
      signedAt: s.signedAt,
      stageAt,
      liveAt: L,
      basePrice: PRICES[s.tier!],
      addOns,
      discount,
      discountNote: discount ? 'Legacy promo rate' : undefined,
      firstTaskH,
      weeklyTasks,
      responseLagH,
      replacements,
      d7Done: d7.has(s) ? d7.get(s)! : null,
      d30Done: d30.has(s) ? d30.get(s)! : null,
      churnedAt: s.churnAt ?? null,
      churnLoggedAt: churnLogged,
      crmStatus,
      billingStatus,
      varianceCat: s.unlogged ? 'Unlogged Cancellations' : s.exc ?? null,
      varianceSince: s.unlogged ? s.churnAt! : s.excSince ?? null,
      varianceNote: s.unlogged
        ? 'Cancelled in Billing; CSM never closed the CRM record'
        : s.excNote,
      isDuplicate: false,
      crmAmount,
      frictionStep: s.breach && fr ? fr.step : null,
      frictionTeam: s.breach && fr ? fr.team : null,
      frictionReason: s.breach && fr ? fr.reason : null,
    });
  }

  // ---------- pipeline (still onboarding) ----------
  const pipe: { tier: Tier; ago: number; stage: number; inStage: number; team: Team | null; reason: string | null }[] = [
    { tier: 'SPEC', ago: 96, stage: 3, inStage: 70, team: 'PH Recruiting', reason: 'Bookkeeping specialist with US GAAP; no shortlist yet' },
    { tier: 'EXEC', ago: 82, stage: 3, inStage: 58, team: 'PH Recruiting', reason: 'Technical EA with Salesforce admin skills; 2 candidates declined' },
    { tier: 'SPEC', ago: 74, stage: 3, inStage: 50, team: 'PH Recruiting', reason: 'Paralegal specialist; skills test pending' },
    { tier: 'SPEC', ago: 60, stage: 3, inStage: 37, team: 'PH Recruiting', reason: 'Medical billing specialist; client rejected first candidate' },
    { tier: 'SPEC', ago: 30, stage: 3, inStage: 14, team: null, reason: null },
    { tier: 'FT', ago: 66, stage: 1, inStage: 66, team: 'Finance / Billing', reason: 'Card declined at signup; awaiting new card' },
    { tier: 'FT', ago: 52, stage: 2, inStage: 40, team: 'Sales', reason: 'Sales handoff notes missing tasks and hours; intake on hold' },
    { tier: 'PT', ago: 40, stage: 4, inStage: 20, team: 'PH Ops', reason: 'Waiting on client to grant inbox and CRM access' },
    { tier: 'FT', ago: 20, stage: 2, inStage: 12, team: null, reason: null },
    { tier: 'PT', ago: 8, stage: 1, inStage: 8, team: null, reason: null },
  ];
  // map stage = index of the stage the account is WAITING to reach (1..5); completed stageAt for < stage
  for (const p of pipe.sort((a, b) => b.ago - a.ago)) {
    const signedAt = ANCHOR - p.ago * H;
    const done = p.ago - p.inStage; // hours spent on completed steps
    const stageAt: (number | null)[] = [signedAt];
    const nDone = p.stage - 1;
    for (let k = 1; k <= 5; k++) {
      if (k <= nDone) stageAt.push(signedAt + Math.round((done * k) / nDone * 2) / 2 * H);
      else stageAt.push(null);
    }
    const g = (p.tier === 'PT' || p.tier === 'FT') ? 'SMB' : r() < 0.5 ? 'SMB' : 'Mid-Market';
    const pod = podPick();
    accounts.push({
      id: `WA-${idNo++}`,
      company: names[nameIdx++],
      tier: p.tier,
      segment: g as Segment,
      channel: chan(),
      pod,
      csm: CSMS[pod][ri(0, 1)],
      signedAt,
      stageAt,
      liveAt: null,
      basePrice: PRICES[p.tier],
      addOns: [],
      discount: 0,
      firstTaskH: null,
      weeklyTasks: [0, 0, 0, 0, 0, 0],
      responseLagH: 0,
      replacements: 0,
      d7Done: null,
      d30Done: null,
      churnedAt: null,
      churnLoggedAt: null,
      crmStatus: 'Onboarding',
      billingStatus: p.stage === 1 ? 'Invoice open' : 'Paid — pre-live',
      varianceCat: null,
      varianceSince: null,
      isDuplicate: false,
      crmAmount: PRICES[p.tier],
      frictionStep: p.team ? p.stage - 1 : null,
      frictionTeam: p.team,
      frictionReason: p.reason,
    });
  }

  // ---------- duplicate CRM records (phantoms) ----------
  const dupSources = accounts.filter((a) => a.billingStatus === 'Active — Paying' && a.tier === 'FT' && a.addOns.length === 0);
  [30, 64].forEach((d, k) => {
    const src = dupSources[k * 7 + 3];
    accounts.push({
      ...src,
      id: `WA-${idNo++}`,
      company: src.company.replace(/ (\S+)$/, ' $1') + (k === 0 ? ' Inc' : ' (2)'),
      addOns: [],
      discount: 0,
      crmAmount: 1010,
      billingStatus: 'No subscription',
      varianceCat: 'Duplicate CRM Records',
      varianceSince: ANCHOR - d * DAY,
      varianceNote: `Rep re-keyed the deal as a new record; amount typed with 1.1% card surcharge ($999 → $1,010). Duplicate of ${src.id}`,
      isDuplicate: true,
      duplicateOf: src.id,
      frictionStep: null,
      frictionTeam: null,
      frictionReason: null,
    });
  });

  return accounts;
}

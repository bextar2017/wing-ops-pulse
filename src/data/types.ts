export type Tier = 'PT' | 'FT' | 'SPEC' | 'EXEC';
export type Segment = 'SMB' | 'Mid-Market';
export type Channel = 'Paid Search' | 'Outbound' | 'Referral' | 'Partner';
export type Pod = 'A' | 'B' | 'C' | 'D';
export type Team = 'Sales' | 'Finance / Billing' | 'Customer Success' | 'PH Recruiting' | 'PH Ops';
export type VarianceCat =
  | 'Failed Payments / Past Due'
  | 'Paused Accounts Marked Live in CRM'
  | 'Unlogged Cancellations'
  | 'Free Trials & Replacement Comps'
  | 'Billing Cycle Timing Lags'
  | 'Duplicate CRM Records';

export interface AddOn { name: string; amount: number; addedAt: number }

export interface Account {
  id: string;
  company: string;
  tier: Tier;
  segment: Segment;
  channel: Channel;
  pod: Pod;
  csm: string;
  signedAt: number;
  /** timestamps for the 6 stages: signed, paid, intake, match, setup, live (null = not reached) */
  stageAt: (number | null)[];
  liveAt: number | null;
  basePrice: number;
  addOns: AddOn[];
  discount: number;
  discountNote?: string;
  /** hours from go-live to first task logged in Wing Workspace; null = none yet */
  firstTaskH: number | null;
  weeklyTasks: number[]; // last 6 weeks, oldest first
  responseLagH: number;
  replacements: number;
  d7Done: boolean | null;
  d30Done: boolean | null;
  churnedAt: number | null;
  churnLoggedAt: number | null; // when CRM was updated; null = never logged
  crmStatus: 'Live' | 'Onboarding' | 'Churned';
  billingStatus: string;
  varianceCat: VarianceCat | null;
  varianceSince: number | null;
  varianceNote?: string;
  isDuplicate: boolean;
  duplicateOf?: string;
  crmAmount: number; // MRR shown in CRM
  frictionStep: number | null; // 0..4 step index that drove a breach/stall
  frictionTeam: Team | null;
  frictionReason: string | null;
}

export interface Filters {
  range: 'all' | '6m' | '90d' | '30d';
  tier: 'all' | Tier;
  channel: 'all' | Channel;
  pod: 'all' | Pod;
  segment: 'all' | Segment;
}

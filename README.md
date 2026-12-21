# Wing Ops Pulse

**Onboarding & early-life diagnostics for a managed remote-staffing business. Every number is synthetic demo data.**

Live demo: https://bextar2017.github.io/wing-ops-pulse/

An interactive dashboard that shows the operating habits a post-sale Strategic Initiatives lead needs: spotting where onboarding stalls, catching early-life churn signals in the first 90 days, reconciling CRM against Billing down to the row, and sending a crisp weekly brief to leadership.

## What's inside

| Tab | What it answers |
| --- | --- |
| Executive Brief | What changed this week, the top 3 bottlenecks ranked by MRR at stake, a What-If ARR estimator and a Copy Weekly Brief button |
| Onboarding Pipeline | Where the 48-hour go-live promise breaks: a 6-stage funnel, median and P90 hours per stage, delays by team, and a stalled-accounts queue |
| Early-Life Health | A 0–100 health score for accounts in days 0–90, leading indicators of churn, and an intervention queue |
| Retention & Cohorts | Logo, GRR and NRR survival curves for months 0–12, a cohort grid and month-1 churn by channel and segment |
| CRM vs Billing | A bridge from 140 CRM-live accounts ($158,400 MRR) to 118 paying in Billing ($134,800), with the $23,600 gap split into 6 root causes and a row-level exception ledger |

All tabs share one filter bar (signed date, role tier, channel, CSM pod, client segment). Click any account to open its detail drawer. The **Interview Walkthrough** button steps through four findings planted in the data:

1. Specialist roles miss the 48h SLA 62% of the time, because matching takes 31h median vs 11h for General VAs.
2. Clients with no first task within 72h of go-live churn 3.2x as often in months 1–3.
3. One CSM pod holds 3 of the 4 cancellations never logged in CRM, and has the lowest Day-7 check-in rate.
4. Outbound-sourced SMB clients churn more in month 1 than Referral clients.

## Data

175 records (173 accounts plus 2 duplicate CRM records) across 12 monthly cohorts, generated in the browser from a fixed seed (`src/data/generate.ts`). Every KPI, chart and table is computed from the same rows (`src/data/metrics.ts`), so totals agree across tabs to the dollar. Company names, people and figures are invented. Plan prices ($699 / $999 / $1,499 / $1,999 a month) follow public list pricing for realism only.

## Run it

```bash
npm install
npx vitest run   # 17 checks: reconciliation, the 4 findings, filters, drawer, What-If, brief, walkthrough
npx vite dev     # local dev server
npx vite build   # dist/index.html, a single self-contained page
```

Built with React, TypeScript, Tailwind CSS, Recharts and Lucide icons. Pushes to `main` deploy to GitHub Pages through `.github/workflows/pages.yml`.

# Paysnap — agent reference

One-click payroll for teams under 10. Enter variables, Run, Pay → salaries disburse via
RazorpayX, payslips email. Read this before touching the code.

## Stack
Next.js 14 (App Router) · TypeScript · Tailwind (neobrutalist) · Prisma 6 · Neon Postgres ·
NextAuth v4 (credentials) · RazorpayX Payouts. Package manager: **pnpm**. Platform: Windows.

## Non-negotiable rules (money product)
- **All amounts are integer paise.** Rupees only at the view layer ([lib/money.ts](lib/money.ts)).
  Never put a float in the DB.
- **One rounding policy: half-up, per component** (`Math.floor(n + 0.5)`).
- **Every payout carries a deterministic idempotency key** `runId:employeeId`. Double-paying is
  the worst bug. Never make it non-deterministic.
- **Webhook signature verified BEFORE any DB write** ([lib/razorpayx/webhooks.ts](lib/razorpayx/webhooks.ts)).
- **All RazorpayX calls are server-side only.** The key secret never reaches the browser; it is
  AES-256-GCM encrypted at rest ([lib/crypto.ts](lib/crypto.ts)) and never returned by any API.
- **Every API query is scoped by `orgId`** from the session ([lib/session.ts](lib/session.ts) `requireOrgId`).
  No cross-org reads, ever. NextAuth gives the session; tenant isolation is app-code.
- **Non-positive net pay blocks the payout** (`payable` flag in the engine).

## Where things live
```
lib/payroll/computeNetPay.ts   pure engine (paise, half-up). UNIT TESTED — keep it pure.
lib/payroll/run.ts             getOrCreateRun: lazy monthly run + item per active employee
lib/payroll/rollup.ts          rollupRun: items' payout states -> run status
lib/razorpayx/client.ts        server-only RazorpayX wrapper (contacts, fund accts, payouts)
lib/razorpayx/webhooks.ts      HMAC-SHA256 signature verify
lib/razorpayx/org.ts           orgCreds(): creds or null (null => simulation mode)
lib/crypto.ts                  AES-256-GCM for rzp secret at rest
lib/payslip.ts                 HTML payslip + sendPayslipForItem
lib/email/send.ts              Resend via raw fetch; no key => dev console no-op
lib/db.ts, lib/session.ts, lib/api.ts, lib/auth.ts

app/api/employees/...          CRUD; POST creates rzp Contact+FundAccount if creds set
app/api/runs/by/[month]/[year] get-or-create run (note: under /by to avoid [id] slug clash)
app/api/runs/[id]/compute      run engine, persist, FINALIZED + grand total
app/api/runs/[id]/pay          idempotent Pay All, locks run to PAYING first
app/api/runs/[id]/items/[itemId]        PATCH inputs
app/api/runs/[id]/items/[itemId]/retry  retry one FAILED payout (fetch-first, same idem key)
app/api/runs/[id]/simulate     DEMO-ONLY: drive sim_ payouts to terminal (mimics webhook)
app/api/webhooks/razorpayx     receiver: verify sig, dedupe by event id, map status, rollup
app/api/settings               org config + rzp keys (secret encrypted on write)

app/(dashboard)/run            HERO screen: editable table, Run/Pay, grand total, pills
app/(dashboard)/{team,history,settings}, app/login
components/ui.tsx (Pill, Disclaimer, PageTitle), components/Nav.tsx
prisma/schema.prisma, prisma/seed.ts
tests/payroll.test.ts, tests/webhook.test.ts, vitest.config.ts
```

## Data model
`Organization` (rzp creds + payroll config) → `User`, `Employee`, `PayrollRun`.
`PayrollRun` —unique(orgId,month,year)— → `PayrollItem` —unique(runId,employeeId).
Item holds inputs + computed (earnedGross, overtimeAmount, netPay) + payout (rzpPayoutId unique,
payoutStatus). `WebhookEvent` dedupes replays by `rzpEventId`.
Status enums: RunStatus DRAFT→FINALIZED→PAYING→PAID/PARTIALLY_PAID. PayoutStatus
PENDING/QUEUED/PROCESSING/PAID/FAILED/REVERSED.

## Simulation mode (important)
No rzp creds in Settings ⇒ `orgCreds()` returns null ⇒ Pay All marks payouts PROCESSING with
`rzpPayoutId = sim_<runId:empId>`. The **Simulate webhook → Paid** button (or `/simulate`) drives
rollup so the full loop demos without live keys or real money. Add test keys to hit the real
RazorpayX test API. `ponytail:` comments mark these deliberate shortcuts.

## Commands
```
pnpm install
npx prisma migrate dev            # schema -> DB in .env (DIRECT_URL = non-pooled Neon)
pnpm db:seed                      # demo-org, founder@acme.test / demo1234, 4 employees
pnpm dev                          # localhost:3000
pnpm test                         # 13 tests (engine + webhook sig)
pnpm build
```
Prisma is pinned to **6** on purpose: 7 moved datasource/directUrl config out of schema into
`prisma.config.ts`. Don't bump without migrating that. pnpm blocks build scripts — prisma engines
are approved via `onlyBuiltDependencies`.

## Decisions already made (don't re-litigate)
Neon Postgres (not SQLite), pnpm, IMPS default payout mode, single monthly-gross salary model,
statutory off by default, email-only payslips for MVP.

## Out of scope (PRD §2 — do not build unless asked)
Statutory filing engine, multi-country, attendance capture, employee self-service, mobile app.
Phase 2: salary breakdown, statutory toggle wiring, WhatsApp, CSV import, reports.

## Known gaps / upgrade paths
- Payslip is printable HTML, not binary PDF → puppeteer / @react-pdf.
- `computeStatutory` is a 0 stub in the engine — wire when `statutoryOn` ships.
- `.env` holds the Neon URL; it is gitignored. Rotate the credential if it leaks.
- Compliance posture: Paysnap is not a tax/compliance service; the user owns compliance
  (disclaimer shown in UI + payslip).

# Paysnap

One-click payroll for teams of fewer than 10. Enter the variable numbers, hit Run, hit Pay,
salaries land via RazorpayX and payslips go out.

## Stack
Next.js 14 (App Router) · TypeScript · Tailwind (neobrutalist) · Prisma · Neon Postgres ·
NextAuth (credentials) · RazorpayX Payouts.

## Run it
```bash
pnpm install
npx prisma migrate dev   # applies schema to the DB in .env
pnpm db:seed             # demo org + user + 4 employees
pnpm dev                 # http://localhost:3000
pnpm test                # payroll engine + webhook signature tests
```
Login: `founder@acme.test` / `demo1234`.

## The hero loop (Run screen)
1. Current month is pre-listed, one row per active employee, net = full salary.
2. Edit inline: LOP days, OT hours, bonus, reimbursements, deductions.
3. **Run Payroll** computes net pay (engine in [lib/payroll/computeNetPay.ts](lib/payroll/computeNetPay.ts), unit-tested).
4. **Pay All** creates one idempotent RazorpayX payout per employee (key `runId:employeeId`, so double-clicks never double-pay).
5. Webhooks ([app/api/webhooks/razorpayx](app/api/webhooks/razorpayx/route.ts), signature-verified) move rows to Paid/Failed and roll the run up.
6. Payslips render + email on success. Failed rows are individually retryable.

### Simulation mode
Without RazorpayX keys (Settings), Pay All marks payouts PROCESSING and a **Simulate webhook → Paid**
button drives the rollup — so the whole loop is demoable with no live keys or real money.
Add test keys in Settings to hit the real RazorpayX test API.

## Money correctness
All amounts are integer **paise**; rupees only at the view layer. One rounding policy (half-up)
per component. Non-positive net pay blocks the payout. RazorpayX secret is AES-256-GCM encrypted
at rest and never returned to the browser; every API query is scoped by `orgId`.

## Deliberate simplifications (`ponytail:`)
- Payslip is printable **HTML**, not a binary PDF (upgrade: puppeteer / @react-pdf).
- Statutory deductions (EPF/ESI/PT/TDS) stubbed off — under-10 teams are below thresholds (Phase 2).
- `/simulate` is a demo-only shortcut for the webhook; production uses the real receiver.

## Not built (out of scope per PRD §2)
Statutory filing engine, multi-country, attendance capture, employee self-service, mobile app,
WhatsApp payslips, CSV import. Paysnap is not a tax/compliance service; you own compliance.

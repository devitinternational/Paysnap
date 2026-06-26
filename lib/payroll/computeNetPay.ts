// Pure payroll engine. No side effects. All money in paise (integers).
// Section 8 of the PRD. Rounding policy: half-up, applied per component.

export type LopBasis = "CALENDAR_DAYS" | "FIXED_30" | "WORKING_DAYS";

export interface ComputeInput {
  monthlyGross: number; // paise
  daysInMonth: number;
  lopDays: number; // unpaid days (paid leave does NOT reduce pay)
  overtimeHours: number;
  bonus: number; // paise
  reimbursements: number; // paise
  manualDeduction: number; // paise
  // org config
  lopBasis: LopBasis;
  weeklyOffs: number; // only used for WORKING_DAYS
  stdHoursDay: number;
  otMultiplier: number;
  statutoryOn: boolean;
}

export interface ComputeResult {
  perDay: number;
  lopDeduction: number;
  earnedGross: number;
  overtimeAmount: number;
  grossEarnings: number;
  statutory: number;
  totalDeductions: number;
  netPay: number;
  payable: boolean; // false when netPay <= 0 -> block payout
}

// Half-up rounding for non-negative values. Money is never negative here.
function roundHalfUp(n: number): number {
  return Math.floor(n + 0.5);
}

function denomDays(input: ComputeInput): number {
  switch (input.lopBasis) {
    case "FIXED_30":
      return 30;
    case "WORKING_DAYS":
      return Math.max(1, input.daysInMonth - input.weeklyOffs);
    case "CALENDAR_DAYS":
    default:
      return input.daysInMonth;
  }
}

export function computeNetPay(input: ComputeInput): ComputeResult {
  const denom = denomDays(input);

  // Step 1: per-day rate
  const perDay = roundHalfUp(input.monthlyGross / denom);

  // Step 2: earned gross after loss of pay
  const lopDeduction = roundHalfUp(perDay * input.lopDays);
  const earnedGross = input.monthlyGross - lopDeduction;

  // Step 3: overtime
  const hourlyRate = roundHalfUp(input.monthlyGross / (denom * input.stdHoursDay));
  const overtimeAmount = roundHalfUp(
    hourlyRate * input.overtimeHours * input.otMultiplier
  );

  // Step 4: additions
  const grossEarnings =
    earnedGross + overtimeAmount + input.bonus + input.reimbursements;

  // Step 5: deductions (statutory is Phase 2; default 0)
  const statutory = input.statutoryOn ? 0 : 0; // ponytail: stub, wire computeStatutory when statutoryOn ships
  const totalDeductions = statutory + input.manualDeduction;

  // Step 6: net pay
  const netPay = grossEarnings - totalDeductions;

  return {
    perDay,
    lopDeduction,
    earnedGross,
    overtimeAmount,
    grossEarnings,
    statutory,
    totalDeductions,
    netPay,
    payable: netPay > 0,
  };
}

// Days in a given month (1-12), accounting for leap years.
export function daysInMonth(month: number, year: number): number {
  return new Date(year, month, 0).getDate();
}

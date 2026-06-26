import { describe, it, expect } from "vitest";
import { computeNetPay, daysInMonth, ComputeInput } from "../lib/payroll/computeNetPay";
import { validateGross, MAX_GROSS_PAISE } from "../lib/payroll/validate";

const base: ComputeInput = {
  monthlyGross: 5000000, // 50,000 rupees in paise
  daysInMonth: 30,
  lopDays: 0,
  overtimeHours: 0,
  bonus: 0,
  reimbursements: 0,
  manualDeduction: 0,
  lopBasis: "CALENDAR_DAYS",
  weeklyOffs: 8,
  stdHoursDay: 8,
  otMultiplier: 1.0,
  statutoryOn: false,
};

describe("computeNetPay", () => {
  it("full attendance => net equals gross", () => {
    const r = computeNetPay(base);
    expect(r.netPay).toBe(5000000);
    expect(r.payable).toBe(true);
  });

  it("LOP reduces pay by per-day rate", () => {
    // perDay = 5000000/30 = 166667 (half-up). 2 LOP days = 333334 deduction.
    const r = computeNetPay({ ...base, lopDays: 2 });
    expect(r.perDay).toBe(166667);
    expect(r.lopDeduction).toBe(333334);
    expect(r.netPay).toBe(5000000 - 333334);
  });

  it("paid leave (lopDays=0) does NOT reduce pay", () => {
    expect(computeNetPay({ ...base, lopDays: 0 }).netPay).toBe(5000000);
  });

  it("overtime adds hourlyRate * hours * multiplier", () => {
    // hourly = 5000000/(30*8)=20833 (half-up). 10h @2x = 416660.
    const r = computeNetPay({ ...base, overtimeHours: 10, otMultiplier: 2 });
    expect(r.overtimeAmount).toBe(20833 * 10 * 2);
    expect(r.netPay).toBe(5000000 + 416660);
  });

  it("bonus and reimbursements add; manual deduction subtracts", () => {
    const r = computeNetPay({
      ...base,
      bonus: 1000000,
      reimbursements: 200000,
      manualDeduction: 150000,
    });
    expect(r.netPay).toBe(5000000 + 1000000 + 200000 - 150000);
  });

  it("FIXED_30 basis uses 30 regardless of days in month", () => {
    const r = computeNetPay({ ...base, daysInMonth: 28, lopBasis: "FIXED_30", lopDays: 1 });
    expect(r.perDay).toBe(Math.floor(5000000 / 30 + 0.5));
  });

  it("WORKING_DAYS basis subtracts weekly offs", () => {
    const r = computeNetPay({ ...base, lopBasis: "WORKING_DAYS", weeklyOffs: 8, lopDays: 1 });
    expect(r.perDay).toBe(Math.floor(5000000 / 22 + 0.5));
  });

  it("non-positive net pay is flagged not payable", () => {
    const r = computeNetPay({ ...base, manualDeduction: 6000000 });
    expect(r.netPay).toBeLessThan(0);
    expect(r.payable).toBe(false);
  });

  it("net pay is always an integer (paise)", () => {
    const r = computeNetPay({ ...base, lopDays: 1.5, overtimeHours: 3.5, otMultiplier: 1.5 });
    expect(Number.isInteger(r.netPay)).toBe(true);
    expect(Number.isInteger(r.overtimeAmount)).toBe(true);
  });

  it("daysInMonth handles leap February", () => {
    expect(daysInMonth(2, 2024)).toBe(29);
    expect(daysInMonth(2, 2025)).toBe(28);
  });
});

describe("validateGross (INT4 overflow guard)", () => {
  it("rejects values over the ₹1cr cap (the INT4 overflow bug)", () => {
    expect(validateGross(676767677676700)).toBeTruthy();
    expect(validateGross(MAX_GROSS_PAISE + 1)).toBeTruthy();
  });
  it("rejects zero, negative, and non-integer", () => {
    expect(validateGross(0)).toBeTruthy();
    expect(validateGross(-100)).toBeTruthy();
    expect(validateGross(100.5)).toBeTruthy();
  });
  it("accepts a normal salary", () => {
    expect(validateGross(5000000)).toBeNull();
    expect(validateGross(MAX_GROSS_PAISE)).toBeNull();
  });
});

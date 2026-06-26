// Money columns are Int (Postgres INT4, max 2,147,483,647 paise ≈ ₹2.14 crore).
// Cap monthly gross at ₹1 crore so team totals + OT/bonus stay under INT4 for the
// under-10 persona. Returns an error string, or null if valid.
// ponytail: INT4 + a cap, not BigInt. Switch money fields to BigInt only if a
// customer genuinely pays above the cap (then the engine/JSON need bigint handling).
export const MAX_GROSS_PAISE = 100_00_00_000; // ₹1,00,00,000

export function validateGross(paise: unknown): string | null {
  const n = Number(paise);
  if (!Number.isFinite(n) || !Number.isInteger(n)) return "Salary is invalid";
  if (n <= 0) return "Salary must be positive";
  if (n > MAX_GROSS_PAISE) return "Salary exceeds the ₹1,00,00,000/month limit";
  return null;
}

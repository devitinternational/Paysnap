// Display helpers. Money is paise (int) everywhere except the view layer.

export function paiseToRupees(paise: number): string {
  const sign = paise < 0 ? "-" : "";
  const abs = Math.abs(paise);
  const rupees = Math.floor(abs / 100);
  const p = (abs % 100).toString().padStart(2, "0");
  return `${sign}${rupees.toLocaleString("en-IN")}.${p}`;
}

export function formatINR(paise: number): string {
  return `₹${paiseToRupees(paise)}`;
}

// Parse a rupees string ("50000" or "50000.50") into integer paise.
export function rupeesToPaise(rupees: string | number): number {
  const n = typeof rupees === "number" ? rupees : parseFloat(rupees);
  if (!isFinite(n)) return 0;
  return Math.round(n * 100);
}

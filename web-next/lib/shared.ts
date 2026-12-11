export const TYPES = ["Sales", "Purchase", "Expenses"] as const;
export type InvoiceType = (typeof TYPES)[number];
export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export const isType = (t: unknown): t is InvoiceType => TYPES.includes(t as InvoiceType);

/** "3" -> 3, anything outside 1-12 -> null */
export function parseMonth(v: unknown): number | null {
  const s = String(v ?? "").trim();
  if (!/^\d{1,2}$/.test(s)) return null;
  const m = Number(s);
  return m >= 1 && m <= 12 ? m : null;
}

/** "RM 1,250.50" -> 125050 cents; invalid or <= 0 -> null */
export function parseAmount(v: unknown): number | null {
  const s = String(v ?? "").replace(/rm/gi, "").replace(/,/g, "").trim();
  if (!/^\d+(\.\d{1,2})?$|^\.\d{1,2}$/.test(s)) return null;
  const [whole, frac = ""] = s.split(".");
  const cents = Number(whole || 0) * 100 + Number((frac + "00").slice(0, 2));
  return cents > 0 && Number.isSafeInteger(cents) ? cents : null;
}

export const rm = (cents: number) =>
  (cents / 100).toLocaleString("en-MY", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

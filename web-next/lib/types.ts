import type { InvoiceType } from "./shared";

/** A problem the user can fix (shown in the page as a message). */
export class UserError extends Error {}
/** Not signed in (cloud mode). */
export class AuthError extends Error {}

export type Row = { id: number; month: number; cents: number };
export type Report = { company: string; fy: string; totals: Record<InvoiceType, number[]> };

/** Where invoices are kept. `user` separates people in cloud mode ("local" on the desktop). */
export interface Backend {
  getSettings(user: string): Promise<{ company: string; fy: string }>;
  saveSettings(user: string, company: string, fy: string): Promise<{ company: string; fy: string }>;
  listInvoices(user: string, type: InvoiceType): Promise<Row[]>;
  addInvoice(user: string, type: InvoiceType, month: number, cents: number): Promise<void>;
  deleteInvoice(user: string, id: number): Promise<void>;
  monthlyReport(user: string): Promise<Report>;
}

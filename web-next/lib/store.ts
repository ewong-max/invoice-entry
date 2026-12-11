import type { Backend } from "./types";
import { fileBackend } from "./backends/file";
import { sheetsBackend } from "./backends/sheets";

/** Google Sheets when GOOGLE_SHEET_ID is set (cloud); otherwise a local JSON file (desktop app). */
export const store: Backend = process.env.GOOGLE_SHEET_ID ? sheetsBackend() : fileBackend();

// Vercel's disk is temporary, so never run the file backend there.
if (process.env.VERCEL && !process.env.GOOGLE_SHEET_ID) {
  console.error("GOOGLE_SHEET_ID is not set: invoices cannot be saved on Vercel.");
}

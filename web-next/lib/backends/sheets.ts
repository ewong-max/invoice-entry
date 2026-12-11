import { JWT } from "google-auth-library";
import { TYPES, type InvoiceType } from "../shared";
import { UserError, type Backend, type Row } from "../types";

/**
 * Google Sheets as the database. Two tabs, created automatically:
 *   Settings : user | company | fy
 *   Invoices : id | user | fy | type | month | amount_sen | created_at
 * The server talks to the sheet with a Google service account; the browser never does.
 */
export function sheetsBackend(): Backend {
  const BASE = process.env.GOOGLE_SHEETS_API_BASE || "https://sheets.googleapis.com";
  const SHEET_ID = process.env.GOOGLE_SHEET_ID!;
  let jwt: JWT | null = null;

  async function token() {
    if (process.env.GOOGLE_SHEETS_TOKEN) return process.env.GOOGLE_SHEETS_TOKEN; // tests only
    jwt ??= new JWT({
      email: process.env.GOOGLE_CLIENT_EMAIL,
      key: (process.env.GOOGLE_PRIVATE_KEY || "").replace(/\\n/g, "\n"),
      scopes: ["https://www.googleapis.com/auth/spreadsheets"],
    });
    const t = await jwt.getAccessToken();
    if (!t.token) throw new Error("Could not sign in to Google with the service account key.");
    return t.token;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  async function call(path: string, method = "GET", body?: unknown): Promise<any> {
    const res = await fetch(`${BASE}/v4/spreadsheets/${SHEET_ID}${path}`, {
      method,
      headers: { Authorization: `Bearer ${await token()}`, "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      const why = res.status === 403 || res.status === 404
        ? "Cannot open the Google Sheet. Check the sheet ID and that the sheet is shared (Editor) with the service account email."
        : json?.error?.message || `Google Sheets error ${res.status}`;
      throw new Error(why);
    }
    return json;
  }

  const enc = encodeURIComponent;
  let ready: Promise<number> | null = null;

  /** Make sure both tabs and their header rows exist. Returns the Invoices tab id. */
  function ensureReady(): Promise<number> {
    ready ??= (async () => {
      const meta = await call("?fields=sheets.properties");
      const tabs = new Map<string, number>(
        (meta.sheets ?? []).map((s: { properties: { title: string; sheetId: number } }) => [s.properties.title, s.properties.sheetId]),
      );
      const missing = ["Settings", "Invoices"].filter((t) => !tabs.has(t));
      if (missing.length) {
        const r = await call(":batchUpdate", "POST", { requests: missing.map((title) => ({ addSheet: { properties: { title } } })) });
        r.replies.forEach((x: { addSheet: { properties: { sheetId: number } } }, i: number) => tabs.set(missing[i], x.addSheet.properties.sheetId));
      }
      const h = await call(`/values:batchGet?ranges=${enc("Settings!A1:C1")}&ranges=${enc("Invoices!A1:G1")}`);
      const data = [];
      if (!h.valueRanges?.[0]?.values) data.push({ range: "Settings!A1:C1", values: [["user", "company", "fy"]] });
      if (!h.valueRanges?.[1]?.values) data.push({ range: "Invoices!A1:G1", values: [["id", "user", "fy", "type", "month", "amount_sen", "created_at"]] });
      if (data.length) await call("/values:batchUpdate", "POST", { valueInputOption: "RAW", data });
      return tabs.get("Invoices")!;
    })().catch((e) => {
      ready = null;
      throw e;
    });
    return ready;
  }

  const read = async (range: string): Promise<unknown[][]> => {
    await ensureReady();
    const r = await call(`/values/${enc(range)}?valueRenderOption=UNFORMATTED_VALUE`);
    return r.values ?? [];
  };

  async function settingsRow(user: string) {
    const rows = await read("Settings!A2:C");
    const idx = rows.findIndex((r) => String(r[0]) === user);
    return { idx, company: idx >= 0 ? String(rows[idx][1] ?? "") : "", fy: idx >= 0 ? String(rows[idx][2] ?? "") : "" };
  }

  type Inv = { rowIdx: number; id: number; fy: string; type: InvoiceType; month: number; cents: number };
  async function userInvoices(user: string): Promise<Inv[]> {
    const rows = await read("Invoices!A2:G");
    const out: Inv[] = [];
    rows.forEach((r, rowIdx) => {
      if (String(r[1]) !== user) return;
      out.push({ rowIdx, id: Number(r[0]), fy: String(r[2]), type: String(r[3]) as InvoiceType, month: Number(r[4]), cents: Number(r[5]) });
    });
    return out;
  }

  return {
    async getSettings(user) {
      const { company, fy } = await settingsRow(user);
      return { company, fy };
    },
    async saveSettings(user, company, fy) {
      const { idx } = await settingsRow(user);
      const values = [[user, company, fy]];
      if (idx >= 0) {
        await call(`/values/${enc(`Settings!A${idx + 2}:C${idx + 2}`)}?valueInputOption=RAW`, "PUT", { values });
      } else {
        await call(`/values/${enc("Settings!A:C")}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`, "POST", { values });
      }
      return { company, fy };
    },
    async listInvoices(user, type) {
      const { fy } = await settingsRow(user);
      return (await userInvoices(user))
        .filter((i) => i.fy === fy && i.type === type)
        .map(({ id, month, cents }): Row => ({ id, month, cents }));
    },
    async addInvoice(user, type, month, cents) {
      const { fy } = await settingsRow(user);
      if (!fy) throw new UserError("Please set the Financial Year in Settings first.");
      const id = Number(`${Date.now()}${String(Math.floor(Math.random() * 100)).padStart(2, "0")}`);
      await call(`/values/${enc("Invoices!A:G")}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`, "POST", {
        values: [[id, user, fy, type, month, cents, new Date().toISOString()]],
      });
    },
    async deleteInvoice(user, id) {
      const sheetId = await ensureReady();
      const target = (await userInvoices(user)).find((i) => i.id === id);
      if (!target) return;
      // data row 0 is sheet row 2, i.e. zero-based index rowIdx + 1
      await call(":batchUpdate", "POST", {
        requests: [{ deleteDimension: { range: { sheetId, dimension: "ROWS", startIndex: target.rowIdx + 1, endIndex: target.rowIdx + 2 } } }],
      });
    },
    async monthlyReport(user) {
      const { company, fy } = await settingsRow(user);
      const totals = Object.fromEntries(TYPES.map((t) => [t, Array(12).fill(0)])) as Record<InvoiceType, number[]>;
      for (const i of await userInvoices(user)) {
        if (i.fy === fy && totals[i.type] && i.month >= 1 && i.month <= 12) totals[i.type][i.month - 1] += i.cents;
      }
      return { company, fy, totals };
    },
  };
}

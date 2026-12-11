import { promises as fs } from "node:fs";
import path from "node:path";
import { TYPES, type InvoiceType } from "../shared";
import { UserError, type Backend } from "../types";

type Invoice = { id: number; fy: string; type: InvoiceType; month: number; cents: number };
type Data = { company: string; fy: string; nextId: number; invoices: Invoice[] };

/** Single-user JSON file: the packaged desktop app and local development. */
export function fileBackend(): Backend {
  const dataDir = process.env.INVOICE_DATA_DIR || path.join(process.cwd(), "data");
  const file = path.join(dataDir, "invoice-data.json");
  let cache: Data | null = null;
  let queue: Promise<unknown> = Promise.resolve();

  async function load(): Promise<Data> {
    if (cache) return cache;
    try {
      cache = JSON.parse(await fs.readFile(file, "utf8")) as Data;
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
      cache = { company: "", fy: "", nextId: 1, invoices: [] };
    }
    return cache;
  }
  async function save(d: Data) {
    await fs.mkdir(dataDir, { recursive: true });
    const tmp = file + ".tmp";
    await fs.writeFile(tmp, JSON.stringify(d, null, 1), "utf8");
    await fs.rename(tmp, file);
  }
  /** One read/write at a time so two quick saves never overwrite each other. */
  function locked<T>(fn: (d: Data) => Promise<T> | T): Promise<T> {
    const run = queue.then(async () => fn(await load()));
    queue = run.catch(() => undefined);
    return run;
  }

  return {
    getSettings: () => locked((d) => ({ company: d.company, fy: d.fy })),
    saveSettings: (_u, company, fy) =>
      locked(async (d) => {
        d.company = company;
        d.fy = fy;
        await save(d);
        return { company, fy };
      }),
    listInvoices: (_u, type) =>
      locked((d) => d.invoices.filter((i) => i.fy === d.fy && i.type === type).map(({ id, month, cents }) => ({ id, month, cents }))),
    addInvoice: (_u, type, month, cents) =>
      locked(async (d) => {
        if (!d.fy) throw new UserError("Please set the Financial Year in Settings first.");
        d.invoices.push({ id: d.nextId++, fy: d.fy, type, month, cents });
        await save(d);
      }),
    deleteInvoice: (_u, id) =>
      locked(async (d) => {
        const before = d.invoices.length;
        d.invoices = d.invoices.filter((i) => i.id !== id);
        if (d.invoices.length !== before) await save(d);
      }),
    monthlyReport: () =>
      locked((d) => {
        const totals = Object.fromEntries(TYPES.map((t) => [t, Array(12).fill(0)])) as Record<InvoiceType, number[]>;
        for (const i of d.invoices) if (i.fy === d.fy && totals[i.type]) totals[i.type][i.month - 1] += i.cents;
        return { company: d.company, fy: d.fy, totals };
      }),
  };
}

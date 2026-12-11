import { promises as fs } from "node:fs";
import path from "node:path";
import { TYPES, type InvoiceType } from "./shared";

export type Invoice = { id: number; fy: string; type: InvoiceType; month: number; cents: number };
type Data = { company: string; fy: string; nextId: number; invoices: Invoice[] };

/** Data lives in INVOICE_DATA_DIR (set by the launcher) or ./data in development. */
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

/** Run reads/writes one at a time so two quick saves never overwrite each other. */
function locked<T>(fn: (d: Data) => Promise<T> | T): Promise<T> {
  const run = queue.then(async () => fn(await load()));
  queue = run.catch(() => undefined);
  return run;
}

export const getSettings = () => locked((d) => ({ company: d.company, fy: d.fy }));

export const saveSettings = (company: string, fy: string) =>
  locked(async (d) => {
    d.company = company;
    d.fy = fy;
    await save(d);
    return { company, fy };
  });

export const listInvoices = (type: InvoiceType) =>
  locked((d) =>
    d.invoices.filter((i) => i.fy === d.fy && i.type === type).map(({ id, month, cents }) => ({ id, month, cents })),
  );

export const addInvoice = (type: InvoiceType, month: number, cents: number) =>
  locked(async (d) => {
    if (!d.fy) throw new UserError("Please set the Financial Year in Settings first.");
    d.invoices.push({ id: d.nextId++, fy: d.fy, type, month, cents });
    await save(d);
  });

export const deleteInvoice = (id: number) =>
  locked(async (d) => {
    const before = d.invoices.length;
    d.invoices = d.invoices.filter((i) => i.id !== id);
    if (d.invoices.length !== before) await save(d);
  });

/** Totals in cents: { Sales: [12 months], Purchase: [...], Expenses: [...] } */
export const monthlyReport = () =>
  locked((d) => {
    const out = Object.fromEntries(TYPES.map((t) => [t, Array(12).fill(0)])) as Record<InvoiceType, number[]>;
    for (const i of d.invoices) if (i.fy === d.fy && out[i.type]) out[i.type][i.month - 1] += i.cents;
    return { company: d.company, fy: d.fy, totals: out };
  });

export class UserError extends Error {}

"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  BarChart3,
  CornerDownLeft,
  Download,
  LogOut,
  Power,
  Receipt,
  Settings as SettingsIcon,
  ShoppingCart,
  Trash2,
  TrendingUp,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { MONTHS, TYPES, rm, type InvoiceType } from "@/lib/shared";

type View = InvoiceType | "Report" | "Settings";
type Settings = { company: string; fy: string; desktop?: boolean; cloud?: boolean; signedOut?: boolean; user?: string };
type Row = { id: number; month: number; cents: number };
type Report = { totals: Record<InvoiceType, number[]> };

const THEME: Record<View, { icon: LucideIcon; text: string; bg: string; soft: string; ring: string; bar: string }> = {
  Sales: { icon: TrendingUp, text: "text-emerald-600", bg: "bg-emerald-600", soft: "bg-emerald-50", ring: "focus:ring-emerald-500/30 focus:border-emerald-500", bar: "bg-emerald-500" },
  Purchase: { icon: ShoppingCart, text: "text-blue-600", bg: "bg-blue-600", soft: "bg-blue-50", ring: "focus:ring-blue-500/30 focus:border-blue-500", bar: "bg-blue-500" },
  Expenses: { icon: Wallet, text: "text-rose-600", bg: "bg-rose-600", soft: "bg-rose-50", ring: "focus:ring-rose-500/30 focus:border-rose-500", bar: "bg-rose-500" },
  Report: { icon: BarChart3, text: "text-violet-600", bg: "bg-violet-600", soft: "bg-violet-50", ring: "", bar: "" },
  Settings: { icon: SettingsIcon, text: "text-slate-600", bg: "bg-slate-800", soft: "bg-slate-100", ring: "focus:ring-slate-500/30 focus:border-slate-500", bar: "" },
};

async function api<T>(url: string, method = "GET", data?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method,
      headers: data ? { "Content-Type": "application/json" } : undefined,
      body: data ? JSON.stringify(data) : undefined,
      cache: "no-store",
    });
  } catch {
    // Server not reachable: the program was closed but this page was left open.
    throw new Error("Invoice Entry is not running. Double-click InvoiceEntry.exe, then refresh this page.");
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || "Something went wrong");
  return json as T;
}

export default function Home() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [view, setView] = useState<View>("Sales");
  const [closed, setClosed] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [signInError, setSignInError] = useState("");

  useEffect(() => {
    api<Settings>("/api/settings")
      .then((s) => {
        setSettings(s);
        if (!s.signedOut && (!s.company || !s.fy)) setView("Settings");
      })
      .catch((e: Error) => setLoadError(e.message));
  }, []);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("signin_error");
    if (q) {
      setSignInError(q);
      window.history.replaceState(null, "", "/");
    }
  }, []);

  const go = (v: View) => setView(TYPES.includes(v as InvoiceType) && !settings?.fy ? "Settings" : v);

  if (closed)
    return (
      <div className="grid min-h-screen place-items-center p-6 text-center">
        <div>
          <Power className="mx-auto mb-4 size-10 text-slate-400" />
          <p className="text-lg font-semibold">Invoice Entry has been closed.</p>
          <p className="mt-1 text-slate-500">You can close this browser tab. Double-click InvoiceEntry.exe to use it again.</p>
        </div>
      </div>
    );

  if (settings?.signedOut)
    return (
      <div className="grid min-h-screen place-items-center p-6">
        <div className="w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto mb-5 grid size-14 place-items-center rounded-2xl bg-gradient-to-br from-violet-600 to-indigo-500 text-white shadow-md shadow-violet-500/30">
            <Receipt className="size-7" />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">Invoice Entry</h1>
          <p className="mt-1 text-sm text-slate-500">Sign in to see your invoices</p>
          {signInError && (
            <p className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{signInError}</p>
          )}
          <a
            href="/api/auth/login"
            className="mt-6 flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3 font-semibold text-white transition hover:bg-slate-700"
          >
            <GithubMark /> Sign in with GitHub
          </a>
        </div>
      </div>
    );

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      {/* Sidebar */}
      <aside className="flex shrink-0 flex-col border-b border-slate-200 bg-white md:sticky md:top-0 md:h-screen md:w-64 md:border-r md:border-b-0">
        <div className="flex items-center gap-3 px-5 py-5">
          <div className="grid size-10 place-items-center rounded-xl bg-gradient-to-br from-violet-600 to-indigo-500 text-white shadow-md shadow-violet-500/30">
            <Receipt className="size-5" />
          </div>
          <div>
            <p className="text-sm font-semibold leading-tight">Invoice Entry</p>
            <p className="text-xs text-slate-500">Monthly invoice tracker</p>
          </div>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 [scrollbar-width:none] md:flex-col md:pb-0">
          {(["Sales", "Purchase", "Expenses", "Report", "Settings"] as View[]).map((v) => {
            const t = THEME[v];
            const active = v === view;
            return (
              <button
                key={v}
                onClick={() => go(v)}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium whitespace-nowrap transition ${
                  active ? `${t.soft} ${t.text}` : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                <t.icon className="size-4.5" />
                {v}
              </button>
            );
          })}
        </nav>
        <div className="mt-auto hidden p-4 md:block">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="truncate text-sm font-semibold">{settings?.company || "No company set"}</p>
            <p className="text-xs text-slate-500">Financial Year {settings?.fy || "—"}</p>
          </div>
          {settings?.cloud && (
            <button
              onClick={async () => {
                await api("/api/auth/logout", "POST").catch(() => {});
                window.location.href = "/";
              }}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
            >
              <LogOut className="size-4" /> Sign out{settings.user ? ` (${settings.user})` : ""}
            </button>
          )}
          {settings?.desktop && (
            <button
              onClick={async () => {
                if (!confirm("Close the Invoice Entry program?")) return;
                await api("/api/shutdown", "POST").catch(() => {});
                setClosed(true);
              }}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm text-slate-500 transition hover:bg-rose-50 hover:text-rose-600"
            >
              <Power className="size-4" /> Close app
            </button>
          )}
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 px-4 py-6 md:px-10 md:py-10">
        <div className="mx-auto max-w-4xl">
          {settings === null ? (
            loadError ? (
              <div className="rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-700">{loadError}</div>
            ) : (
              <p className="text-slate-400">Loading…</p>
            )
          ) : view === "Report" ? (
            <ReportView settings={settings} />
          ) : view === "Settings" ? (
            <SettingsView settings={settings} onSaved={setSettings} />
          ) : (
            <EntryView key={view} type={view} settings={settings} />
          )}
        </div>
      </main>
    </div>
  );
}

const GithubMark = () => (
  <svg viewBox="0 0 16 16" className="size-5" fill="currentColor" aria-hidden>
    <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.6 7.6 0 0 1 4 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z" />
  </svg>
);

function PageTitle({ view, sub }: { view: View; sub: string }) {
  const t = THEME[view];
  return (
    <div className="mb-6 flex items-center gap-3">
      <div className={`grid size-11 place-items-center rounded-2xl ${t.soft} ${t.text}`}>
        <t.icon className="size-5" />
      </div>
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{view === "Report" || view === "Settings" ? view : `${view} invoices`}</h1>
        <p className="text-sm text-slate-500">{sub}</p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------ entry */
function EntryView({ type, settings }: { type: InvoiceType; settings: Settings }) {
  const t = THEME[type];
  const [rows, setRows] = useState<Row[]>([]);
  const [month, setMonth] = useState("");
  const [amount, setAmount] = useState("");
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const monthRef = useRef<HTMLInputElement>(null);
  const amountRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const load = useCallback(() => api<Row[]>(`/api/invoices?type=${type}`).then(setRows), [type]);
  useEffect(() => {
    load();
    monthRef.current?.focus();
  }, [load]);
  useEffect(() => {
    listRef.current?.scrollTo({ top: 0, behavior: "smooth" }); // newest is at the top
  }, [rows.length]);

  const monthOk = (v: string) => /^\d{1,2}$/.test(v.trim()) && +v >= 1 && +v <= 12;
  const focusMonth = () => { monthRef.current?.focus(); monthRef.current?.select(); };
  const focusAmount = () => { amountRef.current?.focus(); amountRef.current?.select(); };

  async function save() {
    if (busy) return;
    if (!monthOk(month)) { setMsg({ text: "Month must be a number from 1 to 12.", ok: false }); focusMonth(); return; }
    setBusy(true);
    try {
      const list = await api<Row[]>("/api/invoices", "POST", { type, month, amount });
      setRows(list);
      setMsg({ text: `Saved ${MONTHS[+month - 1]} · RM ${rm(list[list.length - 1].cents)}`, ok: true });
      setMonth("");
      setAmount("");
      focusMonth();
    } catch (e) {
      const text = (e as Error).message;
      setMsg({ text, ok: false });
      if (text.startsWith("Month")) focusMonth(); else focusAmount();
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: number) {
    await api(`/api/invoices?id=${id}`, "DELETE");
    setConfirmId(null);
    await load();
    focusMonth();
  }

  const total = rows.reduce((a, r) => a + r.cents, 0);
  const input = `w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-2xl font-semibold tabular-nums outline-none transition focus:ring-4 ${t.ring}`;

  return (
    <>
      <PageTitle view={type} sub={`${settings.company} · Financial Year ${settings.fy}`} />

      <div className="grid gap-4 sm:grid-cols-2">
        <Stat label={`Total ${type.toLowerCase()}`} value={`RM ${rm(total)}`} accent={t.text} />
        <Stat label="Invoices entered" value={String(rows.length)} accent="text-slate-900" />
      </div>

      {/* Entry card */}
      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
        <div className="grid gap-4 sm:grid-cols-[140px_1fr_auto] sm:items-end">
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium tracking-wide text-slate-500 uppercase">Month (1–12)</span>
            <input
              ref={monthRef}
              value={month}
              onChange={(e) => setMonth(e.target.value.replace(/\D/g, "").slice(0, 2))}
              onKeyDown={(e) => {
                if (e.key !== "Enter") return;
                e.preventDefault();
                if (monthOk(month)) { setMsg(null); focusAmount(); }
                else { setMsg({ text: "Month must be a number from 1 to 12.", ok: false }); focusMonth(); }
              }}
              inputMode="numeric"
              placeholder="1"
              className={`${input} text-center`}
              aria-label="Month"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium tracking-wide text-slate-500 uppercase">RM Amount</span>
            <div className="relative">
              <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-lg font-medium text-slate-400">RM</span>
              <input
                ref={amountRef}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); save(); } }}
                inputMode="decimal"
                placeholder="0.00"
                className={`${input} pl-14 text-right`}
                aria-label="RM Amount"
              />
            </div>
          </label>
          <button
            onClick={save}
            disabled={busy}
            className={`h-[58px] rounded-xl px-6 font-semibold text-white shadow-sm transition hover:brightness-110 active:scale-[0.98] disabled:opacity-60 ${t.bg}`}
          >
            Add
          </button>
        </div>
        <div className="mt-3 flex min-h-6 items-center gap-2 text-sm">
          {msg ? (
            <span key={msg.text + rows.length} className={`animate-pop ${msg.ok ? "text-emerald-600" : "text-rose-600"}`}>
              {msg.ok ? "✓ " : ""}{msg.text}
            </span>
          ) : (
            <span className="flex items-center gap-1.5 text-slate-400">
              Month <Kbd /> Amount <Kbd /> next invoice
            </span>
          )}
        </div>
      </section>

      {/* List */}
      <section className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
          <h2 className="text-sm font-semibold">Entered invoices</h2>
          <span className="text-xs text-slate-400">FY {settings.fy}</span>
        </div>
        <div ref={listRef} className="max-h-[420px] overflow-y-auto">
          {rows.length === 0 ? (
            <p className="px-5 py-12 text-center text-sm text-slate-400">No invoices yet — start typing above.</p>
          ) : (
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-slate-50 text-xs text-slate-500 uppercase">
                <tr>
                  <th className="w-16 px-5 py-2.5 text-left font-medium">No.</th>
                  <th className="px-5 py-2.5 text-left font-medium">Month</th>
                  <th className="px-5 py-2.5 text-right font-medium">RM Amount</th>
                  <th className="w-32 px-5 py-2.5" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {[...rows].reverse().map((r, i) => (
                  <tr key={r.id} className="group hover:bg-slate-50/70">
                    <td className="px-5 py-2.5 text-slate-400 tabular-nums">{rows.length - i}</td>
                    <td className="px-5 py-2.5">
                      <span className={`inline-flex items-center gap-2 rounded-full px-2.5 py-0.5 text-xs font-medium ${t.soft} ${t.text}`}>
                        {r.month} · {MONTHS[r.month - 1]}
                      </span>
                    </td>
                    <td className="px-5 py-2.5 text-right font-medium tabular-nums">{rm(r.cents)}</td>
                    <td className="px-5 py-2.5 text-right">
                      {confirmId === r.id ? (
                        <span className="inline-flex gap-1">
                          <button onClick={() => remove(r.id)} className="rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-medium text-white">Delete</button>
                          <button onClick={() => setConfirmId(null)} className="rounded-lg px-2.5 py-1 text-xs text-slate-500 hover:bg-slate-100">Cancel</button>
                        </span>
                      ) : (
                        <button
                          onClick={() => setConfirmId(r.id)}
                          className="rounded-lg p-1.5 text-slate-300 opacity-0 transition group-hover:opacity-100 hover:bg-rose-50 hover:text-rose-600 focus:opacity-100"
                          aria-label="Delete invoice"
                        >
                          <Trash2 className="size-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </>
  );
}

const Kbd = () => (
  <kbd className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] text-slate-500">
    Enter <CornerDownLeft className="size-3" />
  </kbd>
);

function Stat({ label, value, accent }: { label: string; value: string; accent: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
      <p className="text-xs font-medium tracking-wide text-slate-500 uppercase">{label}</p>
      <p className={`mt-1 text-2xl font-semibold tabular-nums tracking-tight ${accent}`}>{value}</p>
    </div>
  );
}

/* ------------------------------------------------------------ report */
function ReportView({ settings }: { settings: Settings }) {
  const [data, setData] = useState<Report | null>(null);
  useEffect(() => { api<Report>("/api/report").then(setData); }, []);
  const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <PageTitle view="Report" sub={`${settings.company} · Financial Year ${settings.fy}`} />
        <a
          href="/api/report/csv"
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium shadow-sm transition hover:bg-slate-50"
        >
          <Download className="size-4" /> Download for Excel
        </a>
      </div>

      {!data ? (
        <p className="text-slate-400">Loading…</p>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            {TYPES.map((ty) => {
              const t = THEME[ty];
              return (
                <div key={ty} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex items-center gap-2 text-sm font-medium text-slate-500">
                    <span className={`grid size-7 place-items-center rounded-lg ${t.soft} ${t.text}`}><t.icon className="size-4" /></span>
                    Total {ty}
                  </div>
                  <p className="mt-3 text-2xl font-semibold tabular-nums tracking-tight">RM {rm(sum(data.totals[ty]))}</p>
                </div>
              );
            })}
          </div>

          <section className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500 uppercase">
                  <tr>
                    <th className="px-5 py-3 text-left font-medium">Month</th>
                    {TYPES.map((ty) => (
                      <th key={ty} className="px-5 py-3 text-right font-medium">
                        <span className="inline-flex items-center gap-1.5">
                          <span className={`size-2 rounded-full ${THEME[ty].bar}`} />
                          {ty} (RM)
                        </span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {MONTHS.map((m, i) => (
                    <tr key={m} className="hover:bg-slate-50/70">
                      <td className="px-5 py-2.5">
                        <span className="inline-block w-6 text-slate-400 tabular-nums">{i + 1}</span>
                        {m}
                      </td>
                      {TYPES.map((ty) => {
                        const v = data.totals[ty][i];
                        return (
                          <td key={ty} className={`px-5 py-2.5 text-right tabular-nums ${v ? "font-medium" : "text-slate-300"}`}>
                            {v ? rm(v) : "–"}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-slate-200 bg-slate-50 font-semibold">
                    <td className="px-5 py-3">Total</td>
                    {TYPES.map((ty) => (
                      <td key={ty} className={`px-5 py-3 text-right tabular-nums ${THEME[ty].text}`}>{rm(sum(data.totals[ty]))}</td>
                    ))}
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>
        </>
      )}
    </>
  );
}

/* ------------------------------------------------------------ settings */
function SettingsView({ settings, onSaved }: { settings: Settings; onSaved: (s: Settings) => void }) {
  const [company, setCompany] = useState(settings.company);
  const [fy, setFy] = useState(settings.fy);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const first = !settings.company || !settings.fy;
  const input = `w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 outline-none transition focus:ring-4 ${THEME.Settings.ring}`;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    try {
      const s = await api<Settings>("/api/settings", "POST", { company, fy });
      onSaved({ ...settings, ...s });
      setMsg({ text: "Settings saved.", ok: true });
    } catch (err) {
      setMsg({ text: (err as Error).message, ok: false });
    }
  }

  return (
    <>
      <PageTitle view="Settings" sub="Your company details" />
      {first && (
        <div className="mb-6 rounded-2xl border border-violet-200 bg-violet-50 px-5 py-4 text-sm text-violet-800">
          👋 Welcome! Enter your company name and financial year to get started.
        </div>
      )}
      <form onSubmit={save} className="max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium">Company name</span>
          <input value={company} onChange={(e) => setCompany(e.target.value)} maxLength={100} className={input} placeholder="e.g. ABC Trading Sdn Bhd" />
        </label>
        <label className="mt-5 block">
          <span className="mb-1.5 block text-sm font-medium">Financial year</span>
          <input value={fy} onChange={(e) => setFy(e.target.value)} maxLength={20} className={`${input} max-w-48`} placeholder="e.g. 2026" />
        </label>
        <div className="mt-6 flex items-center gap-4">
          <button className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-700">Save settings</button>
          {msg && <span className={`animate-pop text-sm ${msg.ok ? "text-emerald-600" : "text-rose-600"}`}>{msg.text}</span>}
        </div>
        <p className="mt-6 border-t border-slate-100 pt-4 text-xs leading-relaxed text-slate-500">
          Invoices are kept per financial year. Change the financial year to start a new year; change it back to see the old year&apos;s invoices again.
        </p>
      </form>
    </>
  );
}

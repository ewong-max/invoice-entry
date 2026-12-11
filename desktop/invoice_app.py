"""Invoice Entry - a simple Windows desktop app.

Enter Sales, Purchase and Expenses invoices (Month 1-12 + RM Amount),
see monthly totals in the Report tab, and export the report to Excel.
Data is kept in invoice_data.db next to the program.
"""
import os
import sqlite3
import sys
import tkinter as tk
from tkinter import filedialog, messagebox, ttk

APP_TITLE = "Invoice Entry"
TYPES = ("Sales", "Purchase", "Expenses")
COLORS = {"Sales": "#2E7D32", "Purchase": "#1565C0", "Expenses": "#C62828", "Report": "#6A1B9A"}
MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
FONT = ("Segoe UI", 10)
FONT_BIG = ("Segoe UI", 14, "bold")


def app_dir():
    """Folder holding the exe (or this script), where the data file lives."""
    if getattr(sys, "frozen", False):
        return os.path.dirname(sys.executable)
    return os.path.dirname(os.path.abspath(__file__))


def money(cents):
    return f"{cents / 100:,.2f}" if cents else "-"


# --------------------------------------------------------------------- data
class Store:
    def __init__(self, path):
        self.db = sqlite3.connect(path)
        self.db.executescript(
            """
            CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT);
            CREATE TABLE IF NOT EXISTS invoices (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                fy TEXT NOT NULL,
                type TEXT NOT NULL,
                month INTEGER NOT NULL CHECK (month BETWEEN 1 AND 12),
                cents INTEGER NOT NULL
            );
            """
        )
        self.db.commit()

    def get(self, key, default=""):
        row = self.db.execute("SELECT value FROM settings WHERE key=?", (key,)).fetchone()
        return row[0] if row else default

    def set(self, key, value):
        self.db.execute("INSERT OR REPLACE INTO settings VALUES (?, ?)", (key, value))
        self.db.commit()

    def add(self, fy, typ, month, cents):
        self.db.execute(
            "INSERT INTO invoices (fy, type, month, cents) VALUES (?, ?, ?, ?)", (fy, typ, month, cents)
        )
        self.db.commit()

    def delete(self, inv_id):
        self.db.execute("DELETE FROM invoices WHERE id=?", (inv_id,))
        self.db.commit()

    def list(self, fy, typ):
        return self.db.execute(
            "SELECT id, month, cents FROM invoices WHERE fy=? AND type=? ORDER BY id", (fy, typ)
        ).fetchall()

    def monthly(self, fy):
        """{type: [cents for month 1..12]}"""
        out = {t: [0] * 12 for t in TYPES}
        for typ, month, total in self.db.execute(
            "SELECT type, month, SUM(cents) FROM invoices WHERE fy=? GROUP BY type, month", (fy,)
        ):
            if typ in out:
                out[typ][month - 1] = total
        return out


# ---------------------------------------------------------------------- UI
class EntryTab(ttk.Frame):
    """Month -> Enter -> RM Amount -> Enter -> saved, back to Month."""

    def __init__(self, master, app, typ):
        super().__init__(master, padding=12)
        self.app, self.typ = app, typ
        color = COLORS[typ]

        tk.Label(self, text=f"{typ} Invoices", font=FONT_BIG, fg="white", bg=color,
                 anchor="w", padx=10, pady=6).pack(fill="x")

        form = ttk.Frame(self, padding=(0, 12))
        form.pack(fill="x")
        ttk.Label(form, text="Month (1-12)").grid(row=0, column=0, sticky="w")
        ttk.Label(form, text="RM Amount").grid(row=0, column=1, sticky="w", padx=(12, 0))
        self.month = tk.Entry(form, width=8, font=("Segoe UI", 16), justify="center", bg="#FFF2CC")
        self.amount = tk.Entry(form, width=16, font=("Segoe UI", 16), justify="right", bg="#FFF2CC")
        self.month.grid(row=1, column=0, sticky="w")
        self.amount.grid(row=1, column=1, sticky="w", padx=(12, 0))
        ttk.Button(form, text="Add", command=self.save).grid(row=1, column=2, padx=12, ipady=4)
        self.msg = ttk.Label(form, text="Type month, press Enter, type amount, press Enter.",
                             foreground="#666666")
        self.msg.grid(row=2, column=0, columnspan=4, sticky="w", pady=(6, 0))

        self.month.bind("<Return>", self.month_enter)
        self.month.bind("<KP_Enter>", self.month_enter)
        self.amount.bind("<Return>", lambda e: self.save())
        self.amount.bind("<KP_Enter>", lambda e: self.save())

        lst = ttk.Frame(self)
        lst.pack(fill="both", expand=True)
        self.tree = ttk.Treeview(lst, columns=("no", "month", "amount"), show="headings", height=14)
        for col, text, w, anchor in (("no", "No.", 60, "center"), ("month", "Month", 120, "center"),
                                     ("amount", "RM Amount", 180, "e")):
            self.tree.heading(col, text=text)
            self.tree.column(col, width=w, anchor=anchor)
        sb = ttk.Scrollbar(lst, orient="vertical", command=self.tree.yview)
        self.tree.configure(yscrollcommand=sb.set)
        self.tree.pack(side="left", fill="both", expand=True)
        sb.pack(side="left", fill="y")
        self.tree.bind("<Delete>", lambda e: self.delete())

        bottom = ttk.Frame(self, padding=(0, 8, 0, 0))
        bottom.pack(fill="x")
        ttk.Button(bottom, text="Delete selected", command=self.delete).pack(side="left")
        self.total = tk.Label(bottom, text="", font=("Segoe UI", 12, "bold"), fg=color)
        self.total.pack(side="right")

    def focus_month(self):
        self.month.focus_set()
        self.month.select_range(0, "end")

    def month_enter(self, _event=None):
        if self.read_month() is not None:
            self.amount.focus_set()
            self.amount.select_range(0, "end")

    def read_month(self):
        text = self.month.get().strip()
        if text.isdigit() and 1 <= int(text) <= 12:
            return int(text)
        self.flash("Month must be a number from 1 to 12.")
        self.focus_month()
        return None

    def read_amount(self):
        text = self.amount.get().strip().replace(",", "").replace("RM", "").strip()
        try:
            value = round(float(text) * 100)
        except ValueError:
            value = -1
        if value <= 0:
            self.flash("Please enter an RM amount, e.g. 1250.50")
            self.amount.focus_set()
            self.amount.select_range(0, "end")
            return None
        return value

    def save(self):
        month = self.read_month()
        if month is None:
            return
        cents = self.read_amount()
        if cents is None:
            return
        self.app.store.add(self.app.fy, self.typ, month, cents)
        self.flash(f"Saved: {MONTHS[month - 1]}  RM {cents / 100:,.2f}", ok=True)
        self.amount.delete(0, "end")
        self.month.delete(0, "end")
        self.refresh()
        self.focus_month()

    def delete(self):
        sel = self.tree.selection()
        if not sel:
            self.flash("Select an invoice in the list first.")
            return
        if messagebox.askyesno(APP_TITLE, f"Delete {len(sel)} selected invoice(s)?"):
            for iid in sel:
                self.app.store.delete(int(iid))
            self.refresh()

    def flash(self, text, ok=False):
        self.msg.configure(text=text, foreground="#2E7D32" if ok else "#C62828")

    def refresh(self):
        self.tree.delete(*self.tree.get_children())
        total = 0
        rows = self.app.store.list(self.app.fy, self.typ)
        for n, (inv_id, month, cents) in enumerate(rows, 1):
            self.tree.insert("", "end", iid=str(inv_id),
                             values=(n, f"{month} - {MONTHS[month - 1]}", f"{cents / 100:,.2f}"))
            total += cents
        if rows:
            self.tree.see(str(rows[-1][0]))
        self.total.configure(text=f"Total: RM {total / 100:,.2f}   ({len(rows)} invoices)")


class ReportTab(ttk.Frame):
    def __init__(self, master, app):
        super().__init__(master, padding=12)
        self.app = app
        tk.Label(self, text="Report", font=FONT_BIG, fg="white", bg=COLORS["Report"],
                 anchor="w", padx=10, pady=6).pack(fill="x")
        cols = ("month",) + TYPES
        self.tree = ttk.Treeview(self, columns=cols, show="headings", height=14)
        self.tree.heading("month", text="Month")
        self.tree.column("month", width=110, anchor="w")
        for t in TYPES:
            self.tree.heading(t, text=f"{t} (RM)")
            self.tree.column(t, width=150, anchor="e")
        self.tree.tag_configure("total", font=("Segoe UI", 10, "bold"), background="#EDE7F6")
        self.tree.pack(fill="both", expand=True, pady=(12, 0))
        bar = ttk.Frame(self, padding=(0, 8, 0, 0))
        bar.pack(fill="x")
        ttk.Button(bar, text="Export to Excel...", command=self.export).pack(side="right")

    def refresh(self):
        self.tree.delete(*self.tree.get_children())
        data = self.app.store.monthly(self.app.fy)
        for i, name in enumerate(MONTHS):
            self.tree.insert("", "end", values=(f"{i + 1} - {name}",) + tuple(money(data[t][i]) for t in TYPES))
        self.tree.insert("", "end", tags=("total",),
                         values=("TOTAL",) + tuple(f"{sum(data[t]) / 100:,.2f}" for t in TYPES))

    def export(self):
        try:
            from openpyxl import Workbook
            from openpyxl.styles import Border, Font, PatternFill, Side
        except ImportError:
            messagebox.showerror(APP_TITLE, "Excel export is not available.")
            return
        fy = self.app.fy
        path = filedialog.asksaveasfilename(
            title="Export report", defaultextension=".xlsx", filetypes=[("Excel workbook", "*.xlsx")],
            initialfile=f"Invoice Report FY{fy}.xlsx")
        if not path:
            return
        wb = Workbook()
        ws = wb.active
        ws.title = "Report"
        bold = Font(name="Arial", bold=True)
        ws["A1"] = self.app.store.get("company", "")
        ws["A1"].font = Font(name="Arial", bold=True, size=14)
        ws["A2"] = f"Financial Year {fy}"
        ws["A2"].font = Font(name="Arial")
        heads = ["Month"] + [f"{t} (RM)" for t in TYPES]
        fill = PatternFill("solid", fgColor="6A1B9A")
        for c, h in enumerate(heads, 1):
            cell = ws.cell(row=4, column=c, value=h)
            cell.font = Font(name="Arial", bold=True, color="FFFFFF")
            cell.fill = fill
        data = self.app.store.monthly(fy)
        fmt = '#,##0.00;(#,##0.00);"-"'
        for i, name in enumerate(MONTHS):
            r = 5 + i
            ws.cell(row=r, column=1, value=name).font = Font(name="Arial")
            for j, t in enumerate(TYPES):
                cell = ws.cell(row=r, column=2 + j, value=data[t][i] / 100)
                cell.number_format = fmt
                cell.font = Font(name="Arial")
        ws.cell(row=17, column=1, value="Total").font = bold
        line = Border(top=Side(style="thin"), bottom=Side(style="double"))
        for j, col in enumerate("BCD"):
            cell = ws[f"{col}17"]
            cell.value = f"=SUM({col}5:{col}16)"
            cell.number_format = fmt
            cell.font = bold
            cell.border = line
        ws.column_dimensions["A"].width = 12
        for col in "BCD":
            ws.column_dimensions[col].width = 18
        try:
            wb.save(path)
        except PermissionError:
            messagebox.showerror(APP_TITLE, "Cannot save - is that file open in Excel? Close it and try again.")
            return
        if messagebox.askyesno(APP_TITLE, "Report exported. Open it now?"):
            os.startfile(path)


class SettingsTab(ttk.Frame):
    def __init__(self, master, app):
        super().__init__(master, padding=12)
        self.app = app
        tk.Label(self, text="Settings", font=FONT_BIG, fg="white", bg="#404040",
                 anchor="w", padx=10, pady=6).pack(fill="x")
        form = ttk.Frame(self, padding=(0, 16))
        form.pack(fill="x")
        ttk.Label(form, text="Company Name").grid(row=0, column=0, sticky="w", pady=6)
        ttk.Label(form, text="Financial Year").grid(row=1, column=0, sticky="w", pady=6)
        self.company = ttk.Entry(form, width=40, font=FONT)
        self.fy = ttk.Entry(form, width=12, font=FONT)
        self.company.grid(row=0, column=1, sticky="w", padx=12)
        self.fy.grid(row=1, column=1, sticky="w", padx=12)
        ttk.Button(form, text="Save", command=self.save).grid(row=2, column=1, sticky="w", padx=12, pady=12)
        ttk.Label(self, foreground="#666666", justify="left", text=(
            "Invoices are kept per financial year. Change the Financial Year to start a new year;\n"
            "change it back to see the old year's invoices again.\n\n"
            f"Data file: {os.path.join(app_dir(), 'invoice_data.db')}")).pack(anchor="w")

    def load(self):
        for entry, key in ((self.company, "company"), (self.fy, "fy")):
            entry.delete(0, "end")
            entry.insert(0, self.app.store.get(key, ""))

    def save(self):
        company, fy = self.company.get().strip(), self.fy.get().strip()
        if not company or not fy:
            messagebox.showwarning(APP_TITLE, "Please enter both Company Name and Financial Year.")
            return
        self.app.store.set("company", company)
        self.app.store.set("fy", fy)
        self.app.refresh_all()
        messagebox.showinfo(APP_TITLE, "Settings saved.")


class App(tk.Tk):
    def __init__(self):
        super().__init__()
        self.title(APP_TITLE)
        self.geometry("720x620")
        self.minsize(620, 520)
        self.option_add("*Font", FONT)
        style = ttk.Style(self)
        style.configure("Treeview", rowheight=24, font=FONT)
        style.configure("Treeview.Heading", font=("Segoe UI", 10, "bold"))
        style.configure("TNotebook.Tab", padding=(14, 6), font=("Segoe UI", 10, "bold"))

        self.store = Store(os.path.join(app_dir(), "invoice_data.db"))

        self.header = tk.Label(self, font=("Segoe UI", 12, "bold"), anchor="w", padx=12, pady=8,
                               bg="#263238", fg="white")
        self.header.pack(fill="x")

        self.nb = ttk.Notebook(self)
        self.nb.pack(fill="both", expand=True)
        self.entries = {t: EntryTab(self.nb, self, t) for t in TYPES}
        for t in TYPES:
            self.nb.add(self.entries[t], text=t)
        self.report = ReportTab(self.nb, self)
        self.settings = SettingsTab(self.nb, self)
        self.nb.add(self.report, text="Report")
        self.nb.add(self.settings, text="Settings")
        self.nb.bind("<<NotebookTabChanged>>", self.on_tab)

        self.settings.load()
        self.refresh_all()
        if not self.store.get("company") or not self.store.get("fy"):
            self.nb.select(self.settings)
            self.after(200, lambda: messagebox.showinfo(
                APP_TITLE, "Welcome! Please enter your Company Name and Financial Year first."))

    @property
    def fy(self):
        return self.store.get("fy", "")

    def refresh_all(self):
        company = self.store.get("company", "") or "(set company name in Settings)"
        fy = self.fy or "-"
        self.header.configure(text=f"{company}    |    Financial Year {fy}")
        for tab in self.entries.values():
            tab.refresh()
        self.report.refresh()

    def on_tab(self, _event=None):
        current = self.nb.nametowidget(self.nb.select())
        if isinstance(current, EntryTab):
            if not self.fy:
                messagebox.showinfo(APP_TITLE, "Please set the Financial Year in Settings first.")
                self.nb.select(self.settings)
                return
            current.refresh()
            current.after(50, current.focus_month)
        elif current is self.report:
            self.report.refresh()
        elif current is self.settings:
            self.settings.load()


if __name__ == "__main__":
    App().mainloop()

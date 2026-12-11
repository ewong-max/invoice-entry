# Invoice Entry

A very simple invoice entry app for small businesses: enter **Sales**, **Purchase** and **Expenses**
invoices with just a **month (1–12)** and an **RM amount**, and get a monthly report with totals.

Fast keyboard entry everywhere: type the month → **Enter** → type the amount → **Enter** → next invoice.

The same app is built five ways:

| Version | Folder | How it runs |
|---|---|---|
| Excel workbook | `Invoice_Entry.xlsx` | Plain Excel (dropdown month, no macros) |
| Excel with fast entry | `Invoice_Entry.xlsm` | Excel macro moves Month → Amount → next row on Enter |
| Python desktop app | `desktop/` | tkinter + SQLite, packaged as a single `.exe` with PyInstaller |
| Java web app | `web-java/` | Java built-in HTTP server, packaged with a bundled Java runtime (jpackage) |
| Next.js web app (modern UI) | `web-next/` | Next.js 16 + Tailwind, packaged with a portable Node runtime and a small launcher |

## Download and run (Windows, nothing to install)

Get the zips from the **[Releases](../../releases)** page, unzip anywhere you can write to
(Documents or Desktop), and double-click the `.exe`. Each zip has a `README.txt`.

Windows may say "Windows protected your PC" because the programs are not signed:
click **More info → Run anyway**.

Data stays on your own computer, in the app's folder. The web versions only accept connections from
the computer they run on.

## Build from source

**Next.js** (`web-next/`, needs Node 20+):
```powershell
cd web-next
npm install
npm run dev                                                  # http://localhost:3000
powershell -ExecutionPolicy Bypass -File package-deploy.ps1  # -> ..\deploy-next\InvoiceEntry
```

**Java** (`web-java/`, needs JDK 17+):
```powershell
powershell -ExecutionPolicy Bypass -File web-java\build.ps1  # -> deploy-web\InvoiceWeb
```

**Python** (`desktop/`, needs Python 3 with tkinter and PyInstaller):
```powershell
python desktop\invoice_app.py
python -m PyInstaller --onefile --windowed --name InvoiceEntry --distpath deploy desktop\invoice_app.py
```

# Cloud setup: Google Sheets database + GitHub sign-in + Vercel

The same app runs in two modes:

| Mode | When | Data | Sign-in |
|---|---|---|---|
| Desktop | no cloud settings (default) | local JSON file | none |
| Cloud | `GOOGLE_SHEET_ID` and `AUTH_GITHUB_ID` set | Google Sheet | GitHub |

## 1. Google Sheet + service account (about 10 minutes)

1. Create a new Google Sheet (any name, e.g. "Invoice Entry Data"). Leave it empty; the app creates the
   `Settings` and `Invoices` tabs itself. Copy the ID from its address:
   `https://docs.google.com/spreadsheets/d/<SHEET_ID>/edit`.
2. Go to <https://console.cloud.google.com>, create a project (free).
3. **APIs & Services > Library**: search **Google Sheets API** and click **Enable**.
4. **APIs & Services > Credentials > Create credentials > Service account**. Any name; skip the optional steps.
5. Open the new service account > **Keys > Add key > Create new key > JSON**. A `.json` file downloads.
   It contains a private key: keep it secret, never commit it.
6. In your Google Sheet click **Share**, paste the service account's email
   (`client_email` in the JSON), give it **Editor**, untick "Notify".

You now have: `SHEET_ID`, `client_email`, `private_key`.

## 2. GitHub OAuth App (about 3 minutes)

GitHub > Settings > Developer settings > OAuth Apps > **New OAuth App**:

- Homepage URL: your Vercel address (e.g. `https://invoice-entry.vercel.app`)
- Authorization callback URL: `https://invoice-entry.vercel.app/api/auth/callback`

Create it, then **Generate a new client secret**. You now have a client ID and client secret.
(For local testing make a second OAuth App with `http://localhost:3000` addresses.)

## 3. Vercel settings

Project > Settings > Environment Variables (Production), the names are listed in `.env.example`.
`AUTH_SECRET` is any long random text. `ALLOWED_GITHUB_USERS` is who may sign in:
**if it is empty, nobody can sign in.**

## How data is stored

Sheet tab `Settings`: `user | company | fy`. Sheet tab `Invoices`:
`id | user | fy | type | month | amount_sen | created_at` (amount in sen: RM 1,200.00 = 120000).
Each signed-in person only sees rows with their own `user`. Do not sort, insert or delete rows by hand
in the Invoices tab unless you know what you are doing; editing amounts is fine.

# NK BUILDERS — Contracting and Engineering — Accounts

Accounts, payment receipts and reports for **NK BUILDERS**.
Vite + Tailwind CSS v4 + plain JavaScript, with Firebase Auth and Cloud Firestore.

## Pages

| Page | Path | What it does |
| --- | --- | --- |
| Login | shown when signed out | Email and password sign-in, password reset. No sign-up |
| Dashboard | `#/dashboard` | Income, expense and balance, this month, recent entries |
| Add Entry | `#/entry` | Add or edit an income or expense entry |
| Transactions | `#/transactions` | All live entries with date, type, site and text filters |
| Recycle Bin | `#/recycle-bin` | Deleted entries: restore one, or remove it for good |
| Receipts | `#/receipts` | Every payment receipt: open the A4 invoice, download PDF, print, send on WhatsApp |
| Reports | `#/reports` | Totals by month, project and payment mode, print or CSV |
| Settings | `#/settings` | Company details, backup, restore, import of old data, sign out |

The header shows the pages, the cloud status and the light/dark switch. The app is English only and works on a phone.

## Features

- **Entries** — date, name, phone, address, district, project/site, description, amount and payment mode (Cash, UPI, Bank, Cheque). Add, edit, search and filter by date, type and project/site.
- **Recycle bin** — a delete moves the entry to the recycle bin. The totals leave it out. Restore the entry, or remove it for good with a confirm. A deleted receipt number stays used.
- **Cloud Firestore is the store.** The app reads and writes the existing `accounts/main` document. The first read is forced to the Firebase server after Auth is ready; the dashboard stays locked until that read succeeds. Live server snapshots keep devices in sync. A cached copy is not treated as proof that the initial account load succeeded.
- **Invoice (A4)** — each income entry gets a number (`NK-0001`, `NK-0002`, …). A Firestore transaction takes the number, so two devices never get the same one, and a number is never used again, even after delete.
- **One-time import** — Settings shows an **Import** button when this browser still holds entries from the earlier version. It copies them to Firestore and skips an entry that is already there (same entry id or same receipt number), so a second import adds nothing.
- **Reports** — month, project and payment mode totals for any date range.
- **Data** — a full JSON backup of the Firestore data (entries, the recycle bin, company details and the next receipt number), a restore with a preview before it changes anything, an undo copy, and CSV export. The preview shows the entry count, the totals, the dates, the receipt numbers, the company fields and the backup date. A second copy of the same entry or receipt number in the file is dropped, so a restore never makes a duplicate.
- **Safety** — checks on input, escaped text, confirm before delete, restore and clear.
- **Money** is kept as whole paise, so the totals stay exact.
- **Login** — email and password only. You add each user in the Firebase console. The header and Settings have **Sign out**.

## Run it on your computer

```bash
npm install
npm run dev
```

Then open the link that Vite prints. The real Firebase project is used, so you need an internet connection and a user account. To make a production copy, run `npm run build`. The files go to `dist/`.

## Data in Firestore

| Path | Fields |
| --- | --- |
| `accounts/main` | `company` (company details object), `entries` (array of income/expense entries), `receiptCounterNext` (next receipt sequence), `updatedAt` |
| `accounts/main.company` | `address`, `district`, `state`, `pin`, `phone`, `email`, `gstin` |
| `accounts/main.entries[]` | `id`, `type`, `date`, `party`, `phone`, `address`, `district`, `site`, `description`, `amount` (integer paise), `mode`, `receiptNo`, `receiptSeq`, `deletedAt`, `createdAt`, `updatedAt` |

The app preserves unknown top-level fields in `accounts/main` and updates only the relevant fields inside Firestore transactions. It does not automatically create an absent or malformed account document. Older top-level collections such as `entries`, `settings/company` and `counters/receipt` are not read, migrated, cleared or modified by the current app.

## Firebase setup

The app is pinned to Firebase project `nk-builders` (project number `389676489642`). The deploy workflow validates that the `FIREBASE_SERVICE_ACCOUNT` secret also belongs to `nk-builders` before deploying. These steps must be done once in the [Firebase console](https://console.firebase.google.com/project/nk-builders):

1. **Turn on email and password sign-in.** **Authentication → Get started → Sign-in method → Email/Password → Enable → Save**.
2. **Make the first user.** **Authentication → Users → Add user**. Type the email and password. Use the same details on the Login page. Add each other user here. There is no sign-up in the app.
3. **Create the database.** **Firestore Database → Create database**. Pick `asia-south1`. Start in **production mode**.
4. **Publish the rules.** **Firestore Database → Rules**. Paste the content of `firestore.rules` and click **Publish**. Do this again after a change to that file. The workflow deploys the site only, because the deploy key has no permission to change the rules.
5. **Allowed web addresses.** **Authentication → Settings → Authorized domains** must list `nk-builders.web.app` and `nk-builders-c276a.web.app`.

```js
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function signedIn() {
      return request.auth != null;
    }
    match /entries/{entryId} {
      allow read, write: if signedIn();
    }
    match /settings/{docId} {
      allow read, write: if signedIn();
    }
    match /counters/{docId} {
      allow read, write: if signedIn();
    }
    match /accounts/{docId} {
      allow read, write: if signedIn();
    }
    match /{document=**} {
      allow read, write: if false;
    }
  }
}
```

**Note:** with these rules any signed-in user of the project can read and write all the accounts. That is the same rule as before. Add per-user rules when you need them.

**Note 2:** a receipt number needs a transaction, and a transaction needs a live connection. If the device is offline, an income entry waits for the network: the app says so and keeps the typed details on the page. Reading, expense entries and reports still work from the browser copy.

## Where the Firebase SDK comes from

The app uses the Firebase **modular SDK** installed by npm and bundled by Vite (`firebase` in `package.json`). The console also offers a `gstatic.com` CDN snippet; that snippet is for a page without a bundler. With Vite the npm copy is the same modular SDK, and it loads from the app's own address with no extra request. To change the project, edit `src/lib/cloud.js` or set `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID` and `VITE_FIREBASE_MEASUREMENT_ID` as build variables.

## Deploy

### GitHub Actions (every push to `main`)

The workflow `.github/workflows/firebase-hosting.yml` builds the app, makes the Hosting sites if they are missing, and deploys to both Hosting sites. It uses the repository secret `FIREBASE_SERVICE_ACCOUNT`:

1. Firebase console → **Project settings → Service accounts → Generate new private key**. A JSON file downloads.
2. GitHub → your repository → **Settings → Secrets and variables → Actions → New repository secret**.
3. Name: `FIREBASE_SERVICE_ACCOUNT`. Value: the whole content of the JSON file. Save.

After that, every push to `main` builds and deploys the site to `https://nk-builders.web.app` and to `https://nk-builders-c276a.web.app`.

Open the **Actions** tab to watch the run. If a site shows **Site Not Found**, check these points:

1. The run must be green. A red **Deploy to Firebase Hosting** step shows the last lines of the Firebase error in the run notes. A warning about `serviceusage` or `firestore.googleapis.com` is fine: it only means the key cannot change the rules.
2. The secret must hold the whole JSON file, from `{` to `}`.
3. The Hosting site must exist in project `nk-builders`. The workflow tries to create `nk-builders` and `nk-builders-c276a` on each run.
4. A site with no deploy shows **Site Not Found**. The page works only after one green deploy.

### From your computer

```bash
npx firebase-tools login
npx firebase-tools deploy --only hosting,firestore:rules
```

## Important

- **Keep a backup.** Take a JSON backup often (**Settings → Download JSON backup**).
- The backup JSON has customer names, phones, addresses and amounts. **Do not commit it.** The repository is public and `.gitignore` blocks backup files, CSV files, `node_modules/` and `dist/`.
- Printed receipts need no internet. WhatsApp sharing does.
- If `firebase.json` points at `dist`, deploy the build output, not the source folder. `npm run build` makes it.

## Look and feel

- Light grey canvas, white rounded cards, Inter font.
- Colours: navy `#142B59`, blue `#2369B4`, cyan `#55C9E6`. Dark mode is built in.
- Floating white navbar with pill tabs (navy pill for the active page) and a
  bottom navigation bar on phones.
- The company name, tagline and location in the navbar come from Settings.
  The profile button opens the full company details.
- Dashboard: greeting, balance card with New Income / New Expense, income and
  expense cards with the change from last month, a six-month bar chart, and
  recent entries with search and filter.

## Logo and icons

- `public/brand/nk-primary-color.png` — the NK symbol, used on the login page,
  the navbar, receipts and reports.
- `public/icons/` — favicon, app icons and the maskable icon.
- `public/manifest.webmanifest` and `public/sw.js` make the app installable.

## Dates and amounts

- Every screen, the receipts and the CSV files show `dd/mm/yyyy`.
  The stored date stays `YYYY-MM-DD`.
- Date fields use a custom picker with month and year lists and a Today button
  (`src/lib/datepicker.js`).
- The entry form shows the amount in words while you type, e.g.
  "Rupees Two Lakh Only", with Indian digit grouping.

## Invoice (A4)

Opening an income entry shows the invoice in the NK BUILDERS A4 design
(`src/lib/invoice.js`, styles in `src/style.css`):

- filled from the entry: customer name, phone, address, project/site, payment
  mode, description, amount (quantity 1), date as `dd/mm/yyyy` and the receipt
  number;
- amount in words under the total;
- company phone and email come from the saved Firestore company settings;
- the footer address is the template one (`Parappil Para, Vengara, Malappuram,
  Kerala, India`) until an address is saved in Settings;
- **Print / Save PDF** and **Download PDF** give exactly one A4 page;
- **WhatsApp** and **Share** send the same invoice as text;
- the invoice is read-only. To change it, edit the entry.

The PDF is made in the browser from the same page (`jspdf` + `html2canvas-pro`),
so the colours and the ₹ symbol stay exact.

## VOID receipts

A receipt is never deleted in a way that frees its number. When an income entry
is removed it becomes a **VOID** receipt:

- it stays on record and can be restored;
- it shows as VOID in Receipts and the invoice prints with a VOID stamp;
- it never counts in the totals;
- its number is never given again.

## Working rules

See `AGENTS.md` for the owner's standing rules: build and test, commit, push to
`main` without force, and confirm the GitHub Actions deploy.

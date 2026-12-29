# NK BUILDERS — Contracting and Engineering — Accounts

Accounts, payment receipts and reports for **NK BUILDERS**.
Vite + Tailwind CSS v4 + plain JavaScript, with Firebase Auth and Firestore.

## Pages

| Page | Path | What it does |
| --- | --- | --- |
| Login | shown when signed out | Email and password sign-in, account creation, password reset |
| Dashboard | `#/dashboard` | Income, expense and balance, this month, recent entries |
| Add Entry | `#/entry` | Add or edit an income or expense entry |
| Transactions | `#/transactions` | All entries with date, type, site and text filters |
| Receipts | `#/receipts` | Every payment receipt: open, print, send on WhatsApp |
| Reports | `#/reports` | Totals by month, project and payment mode, print or CSV |
| Settings | `#/settings` | Company details, backups, restore, clear, sign out |

The header shows the pages, the cloud status and the light/dark switch. The app is English only and works on a phone.

## Features

- **Entries** — date, name, phone, address, district, project/site, description, amount and payment mode (Cash, UPI, Bank, Cheque).
- **Receipts (A5)** — each income entry gets a number (`NK-0001`, `NK-0002`, …). A number is never reused, even after delete. The receipt has the emblem, name, tagline, company details, received-from details, the amount in figures and in words (Indian lakh/crore), and the signature block. It fits one A5 page.
- **Reports** — month, project and payment mode totals for any date range.
- **Data** — JSON backup, JSON restore with an undo copy, CSV export.
- **Safety** — checks on input, escaped text, confirm before delete, restore and clear. If saved data cannot be read the app warns and does not overwrite it.
- **Money** is kept as whole paise, so the totals stay exact.
- **Cloud** — entries and company details are saved in Firestore. The browser copy stays as a fallback and works offline.

## Run it on your computer

```bash
npm install
npm run dev
```

Then open the link that Vite prints. To make a production copy, run `npm run build`. The files go to `dist/`.

For a local look without Firebase, run `VITE_DEMO_MODE=true npm run dev`. This skips the login page and keeps data in the browser only. Do not use it for the deployed site.

## Firebase setup

The app uses project `nk-builders` and the Hosting site `nk-builders-c276a`. This is the project that was already in the repository. The request gave the project ID as the literal text `YOUR_PROJECT_ID`, which looks like a placeholder, so the files keep `nk-builders`. To use another project, change these files:

- `src/lib/cloud.js` — `firebaseConfig`
- `.firebaserc` and `firebase.json` — project ID and site name
- `.github/workflows/firebase-hosting.yml` — `projectId`

You can also set `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID` and `VITE_FIREBASE_APP_ID` as build variables.

### Four console steps

1. **Turn on email and password sign-in.** Firebase console → **Build → Authentication → Get started → Sign-in method → Email/Password → Enable → Save**.
2. **Make the first user.** **Authentication → Users → Add user**. Type the email and password. Use the same details on the Login page. To let someone else in, add that user too.
3. **Create the database.** **Build → Firestore Database → Create database**. Pick `asia-south1`. Start in **production mode**.
4. **Publish the rules.** **Firestore Database → Rules**. Paste the content of `firestore.rules` and click **Publish**. Or run `npx firebase-tools deploy --only firestore:rules`.

```js
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /accounts/{docId} {
      allow read, write: if request.auth != null;
    }
    match /{document=**} {
      allow read, write: if false;
    }
  }
}
```

**What the app writes:** one document, collection `accounts`, document `main`. Fields: `entries`, `company`, `nextReceipt`, `version`, `savedAt`. `savedAt` decides which copy is newer.

**How the two copies are kept safe:**

- Every save goes to the browser first, then to Firestore. If Firestore fails, the browser copy stays and the header shows a warning.
- On start the newer copy wins. The copy it replaces is kept as the undo copy. Open **Settings → Bring back earlier data** to restore it.
- If another device writes at the same time, the app does not overwrite it. It asks you to reload the page.
- Receipt numbers live in the same document, so a number is not used twice.

**Note:** with these rules any signed-in user of the project can read and write the one document. That is the same rule as before. Add per-user rules when you need them.

## Deploy

### GitHub Actions (every push to `main`)

The workflow `.github/workflows/firebase-hosting.yml` builds the app, makes the Hosting site if it is missing, and deploys it with the Firebase CLI and the key in the secret. The run notes show the last lines of a failed deploy.

You must add one secret:

1. Firebase console → **Project settings → Service accounts → Generate new private key**. A JSON file downloads.
2. GitHub → your repository → **Settings → Secrets and variables → Actions → New repository secret**.
3. Name: `FIREBASE_SERVICE_ACCOUNT`. Value: the whole content of the JSON file. Save.

After that, every push to `main` builds and deploys the site to `https://nk-builders-c276a.web.app`.

Open the **Actions** tab to watch the run. If the site shows **Site Not Found**, check these points:

1. The run must be green. A red **Deploy to Firebase Hosting** step means the key is wrong or missing.
2. The secret must hold the whole JSON file, from `{` to `}`.
3. The Hosting site `nk-builders-c276a` must exist in project `nk-builders`. The workflow now tries to create it on each run. You can also make it in the console: **Hosting and serverless → Hosting → Get started**, or **Add another site** with the name `nk-builders-c276a`. If you pick another name, change it in `firebase.json`, `.firebaserc` and this workflow.
4. A site with no deploy shows **Site Not Found**. The page works only after one green deploy.

### From your computer

```bash
npx firebase-tools login
npx firebase-tools deploy --only hosting:nk-builders-c276a,firestore:rules
```

## Important

- **Keep a backup.** The browser copy is only in one browser on one device. Take a JSON backup often (**Settings → Download JSON backup**).
- The backup JSON has customer names, phones, addresses and amounts. **Do not commit it.** The repository is public and `.gitignore` blocks backup files, CSV files, `node_modules/` and `dist/`.
- Printed receipts need no internet. WhatsApp sharing does.
- If `firebase.json` points at `dist`, deploy the build output, not the source folder. `npm run build` makes it.

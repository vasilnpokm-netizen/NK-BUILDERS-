# NK BUILDERS — Accounts

A single-page accounts app for **NK BUILDERS** (construction). Add income and expense entries, see the dashboard, and print receipts.
Plain HTML, CSS and JavaScript in one file. No build step and no backend. Data stays in the browser (`localStorage`).

## Features

- **Entries** — add, edit and delete income and expense. Fields: date, party name, phone, site/description, amount, payment mode (Cash, UPI, Bank, Cheque).
- **Dashboard** — total income, total expense and balance. Filter by date range and site, and search by name, phone, site or receipt number.
- **Receipts** — every income entry gets a unique number (`NK-0001`, `NK-0002`, …). A number is never reused, even after delete. The receipt shows date, payer, amount in figures and in words (Indian lakh/crore), purpose, payment mode and a signature line. Print / Save as PDF, or share as a WhatsApp text message.
- **Data** — JSON backup, JSON restore, CSV export. Money is stored in **paise** (whole numbers), so totals stay exact.
- **Safety** — input checks, escaped text, confirm before delete, restore and clear. If saved data cannot be read, the app warns and does not overwrite it.

## Files

| File | Use |
| --- | --- |
| `index.html` | The whole app |
| `firebase.json` | Firebase Hosting settings (site `nk-builders-c276a`) |
| `.firebaserc` | Firebase project `nk-builders` and the Hosting site |
| `README.md` | This file |

## Use it on your computer

Open `index.html` in a browser. Nothing to install.

## Publish with GitHub Pages

1. Push this repository to GitHub.
2. Open the repository on GitHub.
3. Click **Settings**.
4. In the left menu, click **Pages**.
5. Under **Build and deployment → Source**, choose **Deploy from a branch**.
6. Under **Branch**, choose `main` and folder `/ (root)`. Click **Save**.
7. Wait 1–3 minutes. The link is `https://<username>.github.io/<repository>/`.
8. Open the link on a phone or a computer.

The app needs no server, so the page works as it is.

## Publish with Firebase Hosting

```bash
npm install -g firebase-tools
firebase login
firebase deploy --only hosting:nk-builders-c276a
```

The site is `https://nk-builders-c276a.web.app`. The app loads the Firebase SDK from the Google CDN and sends anonymous page-view analytics to project `nk-builders`. If the SDK does not load, the app still works.

## Firebase Hosting ഓൺ ചെയ്യാൻ (Malayalam)

1. കമ്പ്യൂട്ടറിൽ `npm install -g firebase-tools` റൺ ചെയ്യുക.
2. `firebase login` റൺ ചെയ്ത് Google അക്കൗണ്ടിൽ സൈൻ ഇൻ ചെയ്യുക.
3. ഈ ഫോൾഡറിൽ `firebase deploy --only hosting:nk-builders-c276a` റൺ ചെയ്യുക.
4. കഴിഞ്ഞാൽ സൈറ്റ് തുറക്കുക: `https://nk-builders-c276a.web.app`.

## GitHub Pages ഓൺ ചെയ്യാൻ (Malayalam)

1. ഈ ഫയലുകൾ GitHub repository-യിലേക്ക് പുഷ് ചെയ്യുക.
2. GitHub-ൽ repository തുറക്കുക.
3. മുകളിൽ **Settings** ക്ലിക്ക് ചെയ്യുക.
4. ഇടത് മെനുവിൽ **Pages** ക്ലിക്ക് ചെയ്യുക.
5. **Build and deployment → Source** എന്നതിൽ **Deploy from a branch** തിരഞ്ഞെടുക്കുക.
6. **Branch** എന്നതിൽ `main` ഉം ഫോൾഡർ `/ (root)` ഉം തിരഞ്ഞെടുത്ത് **Save** ക്ലിക്ക് ചെയ്യുക.
7. 1–3 മിനിറ്റ് കാത്തിരിക്കുക. ലിങ്ക്: `https://<username>.github.io/<repository>/`.
8. ആ ലിങ്ക് ഫോണിലും കമ്പ്യൂട്ടറിലും തുറക്കാം. ആപ്പ് പ്രവർത്തിക്കും.

## Important

- **Data is only in one browser on one device.** Clear the browser data and the entries are gone. Take a JSON backup often (**ഡാറ്റ → ബാക്കപ്പ്**).
- The backup JSON has customer names, phones and amounts. **Do not commit it to GitHub.** This repository is public. A `.gitignore` already blocks `*.json` backup files and `*.csv`.
- Printed receipts and WhatsApp messages need no internet, but WhatsApp sharing does.
- The receipt phone number uses the +91 country code. If the phone is empty, WhatsApp asks you to pick a contact.

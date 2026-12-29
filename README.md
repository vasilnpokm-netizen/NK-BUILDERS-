# NK BUILDERS — Contracting and Engineering — Accounts

A single-page accounts app for **NK BUILDERS**. Add income and expense entries, see the dashboard, and print payment receipts.
Plain HTML, CSS and JavaScript in one file. No build step and no backend. Data stays in the browser (`localStorage`).

## Features

- **Entries** — add, edit and delete income and expense. Fields: date, party name, phone, address, district (14 Kerala districts plus Other), project/site, description, amount, payment mode (Cash, UPI, Bank, Cheque).
- **Dashboard** — total income, total expense and balance, with the company letterhead. Filter by date range and site, and search by name, phone, address, district, site or receipt number.
- **Receipts (A5)** — every income entry gets a unique number (`NK-0001`, `NK-0002`, …). A number is never reused, even after delete. The receipt has a letterhead (emblem, name, tagline, address, contact), the title `PAYMENT RECEIPT`, the number and date, "Received from" details, project, description, payment mode, the amount boxed in figures and in words (Indian lakh/crore), the signature block `For NK BUILDERS / Authorised Signatory`, and a thank-you footer. It fits one A5 page. Print / Save as PDF, or send as a WhatsApp text message. Old entries without an address still print cleanly.
- **Settings** — company address, district, state, PIN code, phone, email and GSTIN (optional). Empty fields stay hidden on receipts and messages. The details are saved in this browser with the entries.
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

The site is `https://nk-builders-c276a.web.app`. The app loads the Firebase SDK from the Google CDN and sends anonymous page-view analytics to project `nk-builders`. If the SDK does not load, the app still works. Firestore is not connected yet, so the company details and the entries are saved in the browser only.

## Important

- **Data is only in one browser on one device.** Clear the browser data and the entries are gone. Take a JSON backup often (**Data → Download backup**).
- The backup JSON has customer names, phones, addresses and amounts. **Do not commit it to GitHub.** This repository is public. A `.gitignore` already blocks `*.json` backup files and `*.csv`.
- Printed receipts and WhatsApp messages need no internet, but WhatsApp sharing does.
- The receipt phone number uses the +91 country code. If the phone is empty, WhatsApp asks you to pick a contact.

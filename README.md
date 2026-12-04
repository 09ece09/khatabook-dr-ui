# Khatabook — Crochet Petal Craft

A responsive static digital ledger for customers and suppliers. The application uses plain HTML, CSS, and vanilla JavaScript; all ledger data stays in the browser's `localStorage` under the `khatabook_ledger_v2` key. Existing data in the earlier `khatabook_ledger_data` key is migrated automatically.

## Run locally

Open `index.html` in a browser. For local testing, you can also serve the folder with any static file server.

## Deploy to GitHub Pages

1. Push `index.html`, `styles.css`, and `app.js` to a GitHub repository.
2. In the repository, open **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**.
4. Choose the branch and `/ (root)` folder, then select **Save**.
5. Open the Pages URL shown in the settings once deployment completes.

No build step, backend, or package installation is required. Each browser stores its own independent ledger. Use **More → Export backup (JSON)** to save a copy; imported JSON replaces the current browser ledger.

## Features

- Customer and supplier ledgers with required village selection, custom village entry, live search, and sorting.
- Party balances, transaction history, editable entries, and date/time selection.
- Cashbook and printable statements (use the browser's print dialog to save as PDF).
- Multiple named ledgers, phone/SMS/WhatsApp reminders, and JSON backup/restore.
- Forms, reports, and confirmations open as full-screen app pages.

## Privacy

Ledger information is stored locally in the browser and is not sent to a server. Anyone with access to the same browser profile can access this data. Clearing browser site data removes the saved ledger; export a backup if you need to preserve it.

# Smart Khata Pro

A mobile-first and desktop-friendly digital customer ledger management system with session-based authentication, automatic private cloud synchronization (`customer-data.json`), light/dark themes, and PWA offline shell support.

## Features

- **Sign In Screen**: Session-only Username & Access Token authentication with a Remember Session toggle.
- **Auto-Sync Storage**: Automatically verifies private repository access, loads `customer-data.json` on sign-in, and syncs every create, edit, delete, and payment update in the background.
- **Dashboard & Customer Cards**: Animated summary cards for Total Due, Total Received, and Customer Count, plus live search, sorting, and skeleton loading.
- **Customer Management & Detail Page**: Full customer profiles (name, mandatory village with searchable picker and custom entry box, optional Indian mobile validation, Add Due / Receive cards, notes, created/updated timestamps in the profile sheet), one-tap **Mark as Settled**, timeline transaction history, call/SMS/WhatsApp reminders, and an analytics **View Report** dashboard with SVG charts and printable PDF statements.
- **PWA & Theme Support**: Installable Progressive Web App with light and dark mode.

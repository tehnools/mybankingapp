# Staged Plan: Zero-Fee NZ Money Manager (Expo + Akahu Personal App)

## Why This Architecture? (100% Zero Fees & Open Source)

Akahu charges commercial fees for multi-user OAuth apps, **but provides free "Personal App" developer access** for individuals accessing their own bank accounts.
By guiding each user to sign up on Akahu as a Personal App developer, accept Akahu's developer agreement, and bring their own `app_token_...` and `user_token_...` into the mobile app:

- **$0 API fees** for you and your users.
- **$0 server costs** (the mobile app calls `https://api.akahu.io/v1` directly from the phone with no backend needed).
- **100% on-device privacy** (tokens and salted PIN hash live inside hardware-backed `expo-secure-store`, and bank accounts are cached locally in `expo-sqlite`).

---

## Phase 1: Barebones App Shell, Akahu Setup, Mandatory 6-Digit PIN & Biometric Uplift ✅ (Complete)

**Goal:** Get into the barebones app shell (`Home`, `Accounts`, `Settings`), set up Akahu tokens with clipboard auto-paste, and secure the app with a mandatory 6-digit PIN + optional biometric uplift.

- [x] Minimal Bottom Tab Navigation (`Home`, `Accounts`, `Settings`)
- [x] Akahu Token Setup & Clipboard Auto-Paste (`expo-clipboard`)
- [x] Mandatory 6-Digit PIN First → Optional Biometric Uplift
- [x] Non-destructive OS Biometrics Fallback & Cold-Launch-Only Lock (`useAppLifecycleState`)

---

## Phase 2: Local SQLite Bank Accounts, Connections, Logos & Brand Color Detail View ✅ (Complete)

**Goal:** Sync connected NZ bank accounts and bank connections from Akahu (`GET /v1/accounts` via the official `akahu` SDK) into local **`expo-sqlite`** storage, cache bank logos locally, eyedrop each bank's brand color, list accounts in the **Accounts** tab with a side arrow (`>`), and open the **Bank Account Detail View** showing the account's net balance card styled in the bank's brand color with an empty space reserved for transactions below.

- [x] Local SQLite Storage (`bank_accounts` & `bank_connections` in `lib/db.ts` with Zod boundary validation & `.transform()`)
- [x] Non-secure local bank logo caching (`lib/logo-files.ts`) & brand color eyedropper (`lib/bank-branding.ts`)
- [x] Accounts List Tab & `<AccountDetailView>` (`app/accounts.tsx`) with eyedropped brand color Net Balance card and reserved Transactions placeholder section

---

## Phase 3: Plug In Account Transactions (`GET /v1/accounts/{id}/transactions`) ✅ (Complete)

**Goal:** Sync account transactions via the official `akahu` SDK (`sdk.accounts.listTransactions`), validate and store them in `expo-sqlite` (`bank_transactions` table with `idx_bank_transactions_account_date`), and render them inside `<AccountDetailView>` in `app/accounts.tsx`.

- [x] `TransactionSchema`, `transformAkahuTransactionToTransaction`, and `BankTransactionDbRowTransformSchema` in `types/`
- [x] `bank_transactions` SQLite table and indexed queries in `lib/db.ts`
- [x] `useAkahuAccountTransactions` hook with multi-page cursor pagination and offline SQLite fallback in `hooks/use-akahu-data.ts`
- [x] Transactions list with merchant logos / category icons, signed NZD amounts, running balance, pull-to-refresh, and account-specific Sync in `app/accounts.tsx`

---

## Phase 4: Home Dashboard — Accounts & Purchase Type Pie Graphs ✅ (Complete)

**Goal:** Build the **Home** tab (`app/index.tsx`) with interactive 2D donut/pie charts and a date-range filter powered by local SQLite data across all connected accounts, using a **swappable chart abstraction** (`components/charts/` + `types/charts.ts`) backed by **`victory-native` (XL) + `react-native-skia`** for GPU-accelerated rendering on large datasets (while keeping screens decoupled from the charting library).

1. **Swappable Chart Layer (`types/charts.ts`, `components/charts/`)**:
   - [x] Define library-agnostic chart data & prop interfaces (`DonutChartSlice`, `DonutChartProps`, `LineChartSeries`, `ChartLegendItem`).
   - [x] Wrap `victory-native` (`PolarChart` + `Pie.Chart` on Skia) inside `components/charts/donut-chart.tsx` and `components/charts/chart-legend.tsx` so screens never import charting-library primitives directly.
2. **Accounts Breakdown Pie Graph (`components/charts/accounts-breakdown-card.tsx`)**:
   - [x] Displays each connected bank account's share of total funds.
   - [x] Includes a **color-coded list of bank accounts as a legend** (using each bank's eyedropped brand color / distinct shade + account name + NZD balance).
3. **Purchase Type / Category Spending Pie Graph (`components/charts/spending-breakdown-card.tsx`)**:
   - [x] Defaults to showing **all-time spending since the earliest possible transaction** across all connected accounts, aggregated directly in SQLite via `useAkahuCategorySpending`.
   - [x] Groups uncategorized or unsure purchase types under **"Other"** (`#78716C`).
   - [x] Expands a dropdown of individual transaction entries under each category when clicked, and collapses back in when **"All"** is selected.
4. **Date Range Selector**:
   - [x] Defaults to **All Time (since earliest synced transaction)** with quick period filters (`All`, `1Y`, `6M`, `3M`, `1M`).
5. **Resilience & Zod Hardening Improvements**:
   - [x] Guard `formatCurrencyNzd` against non-finite values (`NaN` / `Infinity` → `"$0.00"`).
   - [x] Add `CategorySpendingSummaryDbRowTransformSchema` in `types/store.ts` for `getCategorySpendingSummaryFromDb`.
   - [x] Switch `lib/db.ts` SQLite row reads from array-wide `.parse()` to per-row `.safeParse()` (`parseValidRows`) so a single corrupt row is skipped rather than failing the whole query.

---

## Phase 5: Overall Savings, Net Gain & Net Worth Line Chart

**Goal:** Add a swappable Skia `<LineChart>` wrapper (`CartesianChart` + `Line` via `victory-native` XL) in `components/charts/` calculating and visualizing **overall savings across all accounts**, **Net Gain** (income minus spending per period), and **Net Worth / Net Balance** trends over large multi-year datasets using SQLite aggregation and smooth UI-thread scrubbing.

---

## MVP 2 (Future / Brainstorming): Savings Goals & Spreadsheet / CSV Exports

**Goal:** Add an entry point on the **Home** tab (`app/index.tsx`) for Savings Goals, plus free CSV & cloud spreadsheet export/sync options (exact design TBD).

- **Savings Goals:**
  - Cadence options: **Weekly**, **Fortnightly**, **Monthly (default)**, and **Yearly**.
  - Scope: Aggregates **all connected accounts** (no per-account selection).
  - Home Page Entry Point: Card/tile on the Home dashboard routing into the savings goals screen.
- **Manual CSV Import & Term Deposit / External Wallet Transfer Exclusion:**
  - Support importing manual CSV statements/accounts for accounts not exposed by Akahu (such as **Term Deposits**, **Wise**, and **Revolut**).
  - Exclude transfers into Term Deposits and external finance/multi-currency apps (Wise, Revolut) from Spending Breakdown so funding those accounts isn't double-counted as spending when their CSVs are imported.
- **CSV & Cloud Spreadsheet Export / Sync:**
  - **Local CSV Export / Share:** 100% offline and free via `expo-file-system` + `expo-sharing`.
  - **Google Sheets (Free, $0 API fees):** Upload/update a Google Sheet created by the app using the non-sensitive `drive.file` scope (avoids paid CASA security audits) via `@react-native-google-signin/google-signin` or `expo-auth-session`.
  - **Microsoft OneDrive (Free for personal accounts):** Upload `.csv` / `.xlsx` files to OneDrive via Microsoft Graph (`Files.ReadWrite.AppFolder`). _(Note: Microsoft Graph's live `/workbook` Excel API does not support personal OneDrive accounts — file upload works for free, live cell editing requires M365 Business.)_

---

## MVP 3 (Future / Brainstorming): Gamification & Encrypted Google Drive DB Backup

**Goal:** Layer gamification on top of savings goals and add encrypted, cross-device database backup to Google Drive (exact design TBD).

- **Achievements & Milestones:** Unlock badges, streaks, and milestone celebrations as savings targets and financial milestones are reached.
- **Encrypted SQLite Backup to Google Drive (Free, $0 API fees):**
  - Snapshot `nz_money_manager.db` safely (`VACUUM INTO`), encrypt on-device with **AES-256-GCM** (via `expo-crypto`) using a user-chosen backup passphrase/recovery key so it can be restored on a new phone, and upload to Google Drive's hidden `appDataFolder` (`drive.appdata` non-sensitive scope — no CASA audit).

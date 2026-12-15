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

1. **Calculation Engine (`types/charts.ts`, `lib/chart.ts`, `hooks/use-akahu-data.ts`)**:
   - **Auto Time Bucketing:** `1M` → Daily buckets, `3M` / `6M` → Weekly buckets, `1Y` / `All` → Monthly buckets.
   - **Transfer-Safe Metrics:** Reuse `buildInternalTransferIndex` so internal, same-bank, Term Deposit, Wise, and Revolut transfers are excluded on **both** credit and debit sides:
     - **Net Worth:** Walk backwards from current `SUM(accounts.balance)` using per-period net transaction deltas.
     - **Net Gain (Cashflow):** `External Income - External Spending` per bucket, plus KPI pills (`Income`, `Spending`, `Net Saved`, `Savings Rate %`).
     - **Savings:** Cumulative balance across `savings`, `investment`, and `kiwisaver` accounts over time.
   - **TanStack Query `select` Hook (`useAkahuTrendsOverview`):** Reuses the cached `["akahu", "transactions", ...]` query key so tab switches and scrubbing do zero redundant work.
2. **Swappable Skia `<LineChart>` (`components/charts/line-chart.tsx`)**:
   - Wraps `victory-native` XL (`CartesianChart` + `Line` + subtle `Area` fill on Skia) behind `LineChartProps` / `LineChartSeries`.
   - Supports smooth UI-thread touch scrubbing (`useChartPressState`) to inspect any point's date and NZD value.
3. **Trends Card & Home Tab (`components/charts/trends-card.tsx`, `app/index.tsx`, `types/store.ts`, `lib/store.ts`)**:
   - Add a 3rd Home chart tab (`Accounts` | `Spending` | `Trends`).
   - Metric switcher: **`Net Worth` | `Net Gain` | `Savings`**.
   - Date range pills reversed with **`All` as default**: **`All` | `1Y` | `6M` | `3M` | `1M`** (stored in `selectedTrendsDateRange` so Spending Breakdown keeps `1M` as its default).

---

## Phase 6: Global Error Handling & Actionable Toast System

**Goal:** Provide consistent, non-blocking error and status feedback across the app via a top-right toast overlay, replacing silent failures and intrusive native alerts.

- **Top-Right Toast UI (`components/toast/` + Zustand toast store):**
  - Pops out from the **top-right** (respecting top safe-area insets).
  - **`X` dismiss button on the left side** of the toast.
  - **Swipe left or right to dismiss** (using `react-native-gesture-handler` + `react-native-reanimated`).
  - **Actionable press support (future-ready):** Optional `onPress` handler and action label on each toast (e.g., retry failed sync, jump to Settings, or re-authorise Akahu).
- **App-Wide Error Wiring:**
  - Hook into Akahu API errors (including `401` token expiry / bank re-consent), background sync failures, and SQLite/storage errors, plus a root React Error Boundary.

---

## Phase 7: Error Reporting (Honeybadger)

**Goal:** Capture crashes, unhandled promise rejections, and unexpected runtime errors in production via **Honeybadger** while strictly preserving on-device financial privacy and avoiding noise from transient network dropoffs.

- **Honeybadger Integration:**
  - Wire Honeybadger into the root React Error Boundary, global JS error handler, and TanStack Query global error callbacks (`QueryCache` / `MutationCache`).
- **Transient Network & Offline Error Filtering (`beforeNotify`):**
  - Drop/ignore expected network-dropoff errors (`Network request failed`, `ERR_NETWORK`, `ECONNABORTED`, `ETIMEDOUT`, device offline states, and transient `502`/`503`/`504` gateway blips) so Honeybadger is not spammed when a user loses signal — surface those to the user via the Phase 6 toast instead.
- **Strict PII Scrubbing (`beforeNotify`):**
  - Strip/redact Akahu tokens (`app_token_...`, `user_token_...`), NZ bank account numbers, transaction descriptions, payee names, balances, and user profile fields before any error payload is transmitted.

---

## Phase 8: Pending Transactions

**Goal:** Fetch and display pending transactions (`akahuClient.getPendingTransactions()` / `GET /v1/transactions/pending`) so users can see unsettled card holds and recent purchases before they clear.

- **Pending Transactions Sync & UI:**
  - Wire `useAkahuPendingTransactions` in `hooks/use-akahu-data.ts` via TanStack Query.
  - Render a visually distinct **Pending** section (with a `Pending` badge and muted styling) above settled transactions inside `<AccountDetailView>` in `app/accounts.tsx`.

---

## MVP 2 (Future / Brainstorming): Migrations, Savings Goals, Search, Net Worth Toggles & CSV

**Goal:** Establish versioned SQLite schema migrations first, then add Savings Goals, global cross-account search, Assets vs. Debt / KiwiSaver toggles, and free CSV & cloud spreadsheet import/export options (exact design TBD).

- **Prerequisite — SQLite Schema Migrations (`PRAGMA user_version`):**
  - Implement versioned, forward-only SQLite migrations in `lib/db.ts` **before** adding any new MVP 2 tables or columns (Savings Goals, FTS5 search index, manual CSV accounts, custom category rules) so existing users' local databases upgrade cleanly without data loss.
- **Savings Goals:**
  - Cadence options: **Weekly**, **Fortnightly**, **Monthly (default)**, and **Yearly**.
  - Scope: Aggregates **all connected accounts** (no per-account selection).
  - Home Page Entry Point: Card/tile on the Home dashboard routing into the savings goals screen.
- **Assets vs. Debt & KiwiSaver Toggle:**
  - Separate **Assets vs. Debt** (credit cards, loans/mortgages) in Accounts and Net Worth views.
  - Add a toggle to include or exclude **KiwiSaver** so users can view liquid net worth alongside total net worth.
- **Global Transaction Search (Cross-Account):**
  - Unified search across all connected and manually imported accounts by merchant/payee, description, category, amount, or date range (backed by SQLite FTS5 `trigram` indexing for instant multi-year lookups).
- **User-Defined Categories & Privacy-Safe Merchant Pattern Submissions:**
  - Allow users to assign custom or existing categories to any payee/organisation locally in SQLite (persisted by normalized payee name and/or `meta.otherAccount`).
  - **PII Guardrails for Crowdsourcing Future Fuzzy-Match Rules:**
    - **Explicit Opt-In & Preview Only:** Never auto-report user rules or unmatched `"Other"` transactions in the background. Only send a suggestion when the user explicitly taps **"Suggest merchant for future matching"**, displaying the exact sanitized payload before submission.
    - **Transfer & Personal-Payee Blocklist:** Block submissions originating from `TRANSFER` / `STANDING ORDER` / `DEBIT` entries with `meta.otherAccount` or personal particulars/references (to prevent leaking names of landlords, flatmates, or family).
    - **Strict Sanitization & Minimal Payload:** Strip bank prefixes, card suffixes, amounts/`CURRENCY<amount>`, dates, and `6+` digit numbers, and transmit **only** `{ normalizedPattern, targetCategory }` (via a privacy-safe counter/event such as PostHog/Aptabase/Cloudflare Worker) with zero user IDs, account IDs, balances, or timestamps.
- **Manual CSV Import & Term Deposit / External Wallet Transfer Exclusion:**
  - Support importing manual CSV statements/accounts for accounts not exposed by Akahu (such as **Term Deposits**, **Wise**, and **Revolut**).
  - Exclude transfers into Term Deposits and external finance/multi-currency apps (Wise, Revolut) from Spending Breakdown so funding those accounts isn't double-counted as spending when their CSVs are imported.
- **CSV & Cloud Spreadsheet Export / Sync:**
  - **Local CSV Export / Share:** 100% offline and free via `expo-file-system` + `expo-sharing`.
  - **Google Sheets (Free, $0 API fees):** Upload/update a Google Sheet created by the app using the non-sensitive `drive.file` scope (avoids paid CASA security audits) via `@react-native-google-signin/google-signin` or `expo-auth-session`.
  - **Microsoft OneDrive (Free for personal accounts):** Upload `.csv` / `.xlsx` files to OneDrive via Microsoft Graph (`Files.ReadWrite.AppFolder`). _(Note: Microsoft Graph's live `/workbook` Excel API does not support personal OneDrive accounts — file upload works for free, live cell editing requires M365 Business.)_

---


## MVP 3 (Future / Brainstorming): Self-Hosted Sync Server (Nitro + h3 + Neon / Docker)

**Goal:** Remove long-lived Akahu credentials from the mobile client for public/open-source agnostic builds by providing an optional self-hosted personal sync server built with **Nitro & h3** (REST endpoints sharing `types/` + Zod schemas with the mobile app, deployable to **Vercel + Neon**, **Cloudflare**, or a home **Docker** container) alongside the App Store-friendly offline CSV-first flow.

- **Self-Hosted Personal Sync Server (1-User Owned Backend — Nitro & h3 REST):**
  - Clean REST API powered by **Nitro & h3** with shared `types/` + Zod validation, deployable via **Vercel + Neon Postgres (free tier)**, Cloudflare, or **Docker (`docker compose up`)** at home (Raspberry Pi / NAS, reachable over LAN, Tailscale, or Cloudflare Tunnel).
  - Stores the user's Akahu Personal App credentials strictly server-side (encrypted at rest, optional Akahu CIDR IP restriction) — never on the phone or OS clipboard.
  - Issues **short-lived, revocable session tokens** (with rotating refresh tokens and reuse detection) to the mobile app (`Settings → Self-Hosted Sync Server`).
  - **Security Rationale (Defense in Depth):** Manual token regeneration on `my.akahu.nz` only helps _after_ a user discovers a compromise; keeping static Akahu tokens server-side with expiring sessions limits the **silent compromise window** if a client device or clipboard is quietly compromised.
- **Pluggable Logging & Optional OpenTelemetry (OTel) Collector:**
  - User-selectable log/telemetry adapter injected via the server container (`LOG_PROVIDER=console | otel | noop`), defaulting to structured `console` JSON logs, with optional OTLP/HTTP export to an **OpenTelemetry Collector** (e.g. an optional `otel-collector` Docker Compose profile or hosted OTLP endpoint like Grafana/Axiom/SigNoz/Honeycomb).
  - Strict PII scrubbing so Akahu tokens, bank account numbers, descriptions, and balances are never logged.
- **App Store / Google Play Compliance & Zero Third-Party Liability:**
  - Public store builds default to **Offline NZ Bank CSV Import** (plus an optional **Demo / Sample Data** mode for store reviewers), with Self-Hosted Sync Server as an optional advanced setting.
  - Each self-hoster owns their own Akahu Personal App, backend, and Neon DB (`$0` cost, no shared multi-user data custody or Akahu Full App commercial fees).

---

## MVP 4 (Future / Brainstorming): Category Budgets, Gamification & Encrypted Google Drive DB Backup

**Goal:** Add monthly spending limits per category, layer gamification on top of savings goals, and add encrypted, cross-device database backup to Google Drive (exact design TBD).

- **Monthly Limits per Category:**
  - Configure soft monthly spending budgets/limits per category (e.g., Dining, Groceries, Shopping) with progress bars and over-limit indicators.
- **Achievements & Milestones:** Unlock badges, streaks, and milestone celebrations as savings targets and financial milestones are reached.
- **Encrypted SQLite Backup to Google Drive (Free, $0 API fees):**
  - Snapshot `nz_money_manager.db` safely (`VACUUM INTO`), encrypt on-device with **AES-256-GCM** (via `expo-crypto`) using a user-chosen backup passphrase/recovery key so it can be restored on a new phone, and upload to Google Drive's hidden `appDataFolder` (`drive.appdata` non-sensitive scope — no CASA audit).

---

## MVP 5 (Future / Brainstorming): CI/CD, iOS & Android Deployment & OTA Updates

**Goal:** Automate PR quality gates, iOS & Android builds/releases, and safe Over-the-Air (OTA) JS updates using Expo Fingerprint.

- **PR CI/CD Quality Gates (GitHub Actions):**
  - Run `tsc --noEmit`, unit/integration tests, and **Storybook / UI snapshot checks** on every PR to catch major UI regressions and **warn when existing components or snapshots are removed**.
- **iOS & Android Deployment (EAS Build & Submit):**
  - Automated `preview`, `staging`, and `production` builds for iOS (TestFlight / App Store) and Android (APK / Play Store).
- **Over-the-Air (OTA) Updates with Expo Fingerprint (`expo-updates` + `@expo/fingerprint`):**
  - Use `runtimeVersion: { policy: "fingerprint" }` so JS-only changes ship instantly via `eas update` while native binary changes automatically trigger a fresh native build instead of crashing mismatched clients.

---

## Stretch Goals (Post-MVP)

- **Component Storybook & PR Snapshot Regression Guard:**
  - Add Storybook stories for every UI component (`components/`).
  - Generate and diff component snapshots in the PR CI/CD workflow to highlight major UI changes and warn reviewers if a component or story is removed.
- **Integration Testing:**
  - End-to-end / integration tests covering SQLite migrations, Akahu sync pipelines (with mocked SDK responses), PIN/biometric lock flows, and Home chart interactions.

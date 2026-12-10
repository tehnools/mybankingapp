import type { AppStateStatus } from "react-native"
import { z } from "zod"
import {
  AkahuAccountStatusSchema,
  AkahuAccountTypeTransformSchema,
  TransactionDirectionSchema,
  TransactionMetaSchema,
  type BankAccount,
  type BankConnection,
  type Transaction,
  type TransactionMeta,
} from "./akahu"
import type { DashboardDateRange, HomeChartMode, TrendsMetricMode } from "./charts"

export const BankConnectionDbRowSchema = z.object({
  id: z.string(),
  name: z.string(),
  logo_url: z.string().nullable(),
  logo_file: z.string().nullable(),
  primary_color: z.string().nullable(),
  updated_at: z.number(),
})
export type BankConnectionDbRow = z.infer<typeof BankConnectionDbRowSchema>

export const createBankConnectionDbRowTransformSchema = (
  resolveLogoUri: (logoFile: string | null) => string | undefined,
) =>
  BankConnectionDbRowSchema.transform(
    (row: BankConnectionDbRow): BankConnection => ({
      id: row.id,
      name: row.name,
      logoUrl: row.logo_url ?? undefined,
      logoUri: resolveLogoUri(row.logo_file),
      primaryColor: row.primary_color ?? undefined,
    }),
  )

export const BankAccountDbRowSchema = z.object({
  id: z.string(),
  connection_id: z.string().nullable().optional(),
  name: z.string(),
  bank: z.string(),
  account_number: z.string(),
  balance: z.number(),
  available_balance: z.number().nullable(),
  type: z.string(),
  status: AkahuAccountStatusSchema.nullable(),
  last_refreshed: z.string().nullable(),
  updated_at: z.number(),
})
export type BankAccountDbRow = z.infer<typeof BankAccountDbRowSchema>

export const BankAccountDbRowTransformSchema = BankAccountDbRowSchema.transform(
  (row: BankAccountDbRow): BankAccount => ({
    id: row.id,
    connectionId: row.connection_id ?? undefined,
    name: row.name,
    bank: row.bank,
    accountNumber: row.account_number,
    balance: row.balance,
    availableBalance: row.available_balance ?? undefined,
    type: AkahuAccountTypeTransformSchema.parse(row.type),
    status: row.status ?? undefined,
    lastRefreshed: row.last_refreshed ?? undefined,
  }),
)

export const PendingConnectionBrandingRowTransformSchema = BankConnectionDbRowSchema.extend({
  logo_url: z.string(),
}).transform((row): { id: string; logoUrl: string; logoFile: string | null } => ({
  id: row.id,
  logoUrl: row.logo_url,
  logoFile: row.logo_file,
}))
export type PendingConnectionBranding = z.infer<typeof PendingConnectionBrandingRowTransformSchema>

const parseTransactionMetaJson = (metaJson: string | null | undefined): TransactionMeta | undefined => {
  if (!metaJson) return undefined
  try {
    const parsed = TransactionMetaSchema.safeParse(JSON.parse(metaJson))
    return parsed.success ? parsed.data : undefined
  } catch {
    return undefined
  }
}

export const BankTransactionDbRowSchema = z.object({
  id: z.string(),
  account_id: z.string(),
  connection_id: z.string().nullable().optional(),
  amount: z.number(),
  balance: z.number().nullable().optional(),
  description: z.string(),
  merchant_name: z.string().nullable(),
  category: z.string(),
  category_group: z.string().nullable().optional(),
  date: z.string(),
  type: TransactionDirectionSchema,
  raw_type: z.string().nullable(),
  meta_json: z.string().nullable().optional(),
  updated_at: z.number(),
})
export type BankTransactionDbRow = z.infer<typeof BankTransactionDbRowSchema>

export const BankTransactionDbRowTransformSchema = BankTransactionDbRowSchema.transform(
  (row: BankTransactionDbRow): Transaction => ({
    id: row.id,
    accountId: row.account_id,
    connectionId: row.connection_id ?? undefined,
    amount: row.amount,
    balance: row.balance ?? undefined,
    description: row.description,
    merchantName: row.merchant_name ?? undefined,
    category: row.category,
    categoryGroup: row.category_group ?? undefined,
    date: row.date,
    type: row.type,
    rawType: row.raw_type ?? undefined,
    meta: parseTransactionMetaJson(row.meta_json),
  }),
)

export const CategorySpendingSummaryDbRowSchema = z.object({
  category: z.string(),
  category_group: z.string().nullable(),
  total_amount: z.number(),
  transaction_count: z.number(),
})
export type CategorySpendingSummaryDbRow = z.infer<typeof CategorySpendingSummaryDbRowSchema>

export const CategorySpendingSummaryDbRowTransformSchema = CategorySpendingSummaryDbRowSchema.transform(
  (row: CategorySpendingSummaryDbRow): CategorySpendingSummary => ({
    category: row.category,
    categoryGroup: row.category_group ?? undefined,
    totalAmount: row.total_amount,
    transactionCount: row.transaction_count,
  }),
)

export const parseValidRows = <TOutput>(
  rows: unknown[],
  schema: z.ZodType<TOutput, z.ZodTypeDef, unknown>,
): TOutput[] => {
  const parsedRows: TOutput[] = []
  for (const row of rows) {
    const result = schema.safeParse(row)
    if (result.success) {
      parsedRows.push(result.data)
    }
  }
  return parsedRows
}

export const SixDigitPinSchema = z.string().regex(/^\d{6}$/, "PIN must be exactly 6 digits.")

export type BiometricAuthResult =
  | { success: true }
  | { success: false; error: string }

export interface TransactionFilterOptions {
  accountId?: string
  startDate?: string
  endDate?: string
}

export interface TransactionSyncOptions {
  accountId?: string
  startDate?: string
  endDate?: string
  forceFullRange?: boolean
}

export interface TransactionSyncStateRow {
  scope_key: string
  earliest_synced_date: string
  latest_synced_date: string
  updated_at: number
}

export interface CategorySpendingSummary {
  category: string
  categoryGroup?: string
  totalAmount: number
  transactionCount: number
}

export interface TransactionPage {
  items: Transaction[]
  totalCount: number
  nextOffset: number | null
  earliestSyncedDate: string | null
}

export interface TransactionSyncProgress {
  syncedCount: number
  pagesFetched: number
  earliestSyncedDate: string
  latestSyncedDate: string
  completedAt: number
}

export interface AppStoreState {
  accounts: BankAccount[]
  transactions: Transaction[]
  selectedAccountId: string | null
  isConnected: boolean
  isSessionUnlocked: boolean
  appState: AppStateStatus
  previousAppState: AppStateStatus | null
  isReturningFromBackground: boolean
  setAccounts: (accounts: BankAccount[]) => void
  setTransactions: (transactions: Transaction[]) => void
  setSelectedAccountId: (accountId: string | null) => void
  setConnected: (connected: boolean) => void
  setSessionUnlocked: (unlocked: boolean) => void
  setAppStateTransition: (nextState: AppStateStatus) => void
}

export type PinFlowMode = "closed" | "setup-pin" | "confirm-pin" | "verify-edit" | "verify-disable-bio"

export type PinFlowState =
  | { mode: "closed" }
  | { mode: "setup-pin" }
  | { mode: "confirm-pin"; firstPinEntry: string }
  | { mode: "verify-edit" }
  | { mode: "verify-disable-bio" }

export const getPinFlowCopy = (
  flow: PinFlowState,
): { isOpen: boolean; title: string; subtitle: string } => {
  switch (flow.mode) {
    case "closed":
      return {
        isOpen: false,
        title: "",
        subtitle: "",
      }
    case "setup-pin":
      return {
        isOpen: true,
        title: "Create a 6-Digit PIN",
        subtitle:
          "Your 6-digit PIN is mandatory and protects your tokens if biometrics are unavailable or removed.",
      }
    case "confirm-pin":
      return {
        isOpen: true,
        title: "Confirm Your 6-Digit PIN",
        subtitle: "Re-enter your 6-digit PIN. Biometric uplift will follow right after.",
      }
    case "verify-disable-bio":
      return {
        isOpen: true,
        title: "Enter 6-Digit PIN",
        subtitle: "Confirm your 6-digit PIN to turn off Biometric Unlock. Your tokens will stay safe.",
      }
    case "verify-edit":
      return {
        isOpen: true,
        title: "Unlock Credentials",
        subtitle: "Enter your 6-digit PIN to unlock and edit your Akahu tokens.",
      }
  }
}

export interface SettingsFormState {
  draftAppToken: string
  draftUserToken: string
  showUserToken: boolean
  isUnlockedForEditing: boolean
  showWipeModal: boolean
  pinFlowMode: PinFlowMode
  pinInput: string
  firstPinEntry: string
  pinError: string | null
  setDraftAppToken: (value: string) => void
  setDraftUserToken: (value: string) => void
  toggleShowUserToken: () => void
  unlockFormWithTokens: (appToken: string, userToken: string) => void
  lockForm: () => void
  resetForm: () => void
  setShowWipeModal: (visible: boolean) => void
  openPinFlow: (mode: Exclude<PinFlowMode, "closed">) => void
  closePinFlow: () => void
  setPinInput: (pin: string) => void
  advanceToConfirmPin: (firstPin: string) => void
  setPinError: (error: string | null) => void
}

export interface LockScreenState {
  pinInput: string
  setPinInput: (pin: string) => void
  clearPinInput: () => void
}

export interface DashboardStoreState {
  activeChartMode: HomeChartMode
  selectedDateRange: DashboardDateRange
  selectedTrendsDateRange: DashboardDateRange
  selectedTrendsMetric: TrendsMetricMode
  selectedAccountSliceId: string | null
  selectedSpendingSliceId: string | null
  setActiveChartMode: (mode: HomeChartMode) => void
  setSelectedDateRange: (range: DashboardDateRange) => void
  setSelectedTrendsDateRange: (range: DashboardDateRange) => void
  setSelectedTrendsMetric: (metric: TrendsMetricMode) => void
  setSelectedAccountSliceId: (sliceId: string | null) => void
  setSelectedSpendingSliceId: (sliceId: string | null) => void
}

export interface AppLifecycleState {
  appState: AppStateStatus
  previousAppState: AppStateStatus | null
  isForeground: boolean
  isBackground: boolean
  isReturningFromBackground: boolean
  isSessionUnlocked: boolean
  requiresUnlock: boolean
  biometricEnabled: boolean
  hasPin: boolean
  isLoading: boolean
}

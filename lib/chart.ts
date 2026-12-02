import { getFallbackBankColor } from "./bank-colors"
import { CHART_PALETTE, OTHER_CATEGORY_COLOR } from "./chart-palette"
import {
  DashboardDateRangeSchema,
  type BankAccount,
  type BankConnection,
  type CategorySpendingSummary,
  type ChartLegendItem,
  type DashboardDateRange,
  type DonutChartSlice,
} from "../types"

export const DEFAULT_CHART_PALETTE: ReadonlyArray<string> = CHART_PALETTE
export { OTHER_CATEGORY_COLOR }

const UNSURE_CATEGORY_NAMES = new Set<string>(["", "general", "uncategorized", "uncategorised", "unknown", "other"])

const RANGE_DAYS_MAP: Record<Exclude<DashboardDateRange, "ALL">, number> = {
  "1Y": 365,
  "6M": 180,
  "3M": 90,
  "1M": 30,
}

export const formatCurrencyNzd = (amount: number): string => {
  if (!Number.isFinite(amount)) {
    return "$0.00"
  }
  const isNegative = amount < 0
  const formatted = Math.abs(amount).toLocaleString("en-NZ", {
    style: "currency",
    currency: "NZD",
  })
  return isNegative ? `-${formatted}` : formatted
}

export const getDashboardDateRangeStartIso = (range: DashboardDateRange): string | undefined => {
  const parsed = DashboardDateRangeSchema.safeParse(range)
  if (!parsed.success || parsed.data === "ALL") {
    return undefined
  }
  const days = RANGE_DAYS_MAP[parsed.data]
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString()
}

const blendHexColor = (hex: string, targetHex: string, ratio: number): string => {
  const cleanSource = hex.replace("#", "")
  const cleanTarget = targetHex.replace("#", "")
  if (cleanSource.length !== 6 || cleanTarget.length !== 6) return hex

  const channels = [0, 2, 4].map((offset: number): string => {
    const sourceChannel = parseInt(cleanSource.slice(offset, offset + 2), 16)
    const targetChannel = parseInt(cleanTarget.slice(offset, offset + 2), 16)
    const blended = Math.max(
      0,
      Math.min(255, Math.round(sourceChannel + (targetChannel - sourceChannel) * ratio)),
    )
    return blended.toString(16).padStart(2, "0")
  })
  return `#${channels.join("")}`.toUpperCase()
}

const SAME_BANK_SHADE_STEPS: ReadonlyArray<{ target: string; ratio: number }> = [
  { target: "#FFFFFF", ratio: 0.3 },
  { target: "#FFFFFF", ratio: 0.55 },
  { target: "#1C1917", ratio: 0.32 },
  { target: "#FFFFFF", ratio: 0.72 },
]

const resolveAccountSliceColor = (
  account: BankAccount,
  connectionsMap: Record<string, BankConnection>,
  bankOccurrenceIndex: number,
  fallbackIndex: number,
): string => {
  const conn = account.connectionId ? connectionsMap[account.connectionId] : undefined
  const baseColor =
    conn?.primaryColor ||
    getFallbackBankColor(account.bank) ||
    DEFAULT_CHART_PALETTE[fallbackIndex % DEFAULT_CHART_PALETTE.length]

  if (bankOccurrenceIndex === 0) {
    return baseColor
  }
  const step = SAME_BANK_SHADE_STEPS[(bankOccurrenceIndex - 1) % SAME_BANK_SHADE_STEPS.length]
  return blendHexColor(baseColor, step.target, step.ratio)
}

export const buildAccountsDonutSlices = (
  accounts: BankAccount[],
  connectionsMap: Record<string, BankConnection> = {},
): DonutChartSlice[] => {
  const positiveAccounts = accounts
    .filter((account: BankAccount): boolean => account.balance > 0)
    .sort((a: BankAccount, b: BankAccount): number => b.balance - a.balance)

  const totalPositiveBalance = positiveAccounts.reduce(
    (sum: number, account: BankAccount): number => sum + account.balance,
    0,
  )

  if (totalPositiveBalance <= 0) {
    return []
  }

  const bankCounts = new Map<string, number>()

  return positiveAccounts.map((account: BankAccount, index: number): DonutChartSlice => {
    const bankKey = account.connectionId || account.bank
    const occurrence = bankCounts.get(bankKey) ?? 0
    bankCounts.set(bankKey, occurrence + 1)

    const pct = (account.balance / totalPositiveBalance) * 100
    return {
      id: account.id,
      label: account.name,
      value: account.balance,
      color: resolveAccountSliceColor(account, connectionsMap, occurrence, index),
      formattedValue: formatCurrencyNzd(account.balance),
      percentageText: `${pct.toFixed(pct >= 10 ? 0 : 1)}%`,
      subtitle: `${account.bank} • ${account.accountNumber}`,
    }
  })
}

export const buildCategorySpendingDonutSlices = (
  summaries: CategorySpendingSummary[],
  maxPrimarySlices = 6,
): DonutChartSlice[] => {
  const knownBuckets = new Map<string, { totalAmount: number; transactionCount: number }>()
  let otherAmount = 0
  let otherCount = 0

  for (const summary of summaries) {
    if (summary.totalAmount <= 0) continue
    const normalizedKey = summary.category.trim().toLowerCase()
    if (UNSURE_CATEGORY_NAMES.has(normalizedKey)) {
      otherAmount += summary.totalAmount
      otherCount += summary.transactionCount
      continue
    }

    const existing = knownBuckets.get(summary.category)
    if (existing) {
      existing.totalAmount += summary.totalAmount
      existing.transactionCount += summary.transactionCount
    } else {
      knownBuckets.set(summary.category, {
        totalAmount: summary.totalAmount,
        transactionCount: summary.transactionCount,
      })
    }
  }

  const sortedKnown = Array.from(knownBuckets.entries()).sort(
    (a, b): number => b[1].totalAmount - a[1].totalAmount,
  )

  const primary = sortedKnown.slice(0, maxPrimarySlices)
  const overflow = sortedKnown.slice(maxPrimarySlices)

  for (const [, bucket] of overflow) {
    otherAmount += bucket.totalAmount
    otherCount += bucket.transactionCount
  }

  const totalSpending =
    primary.reduce((sum: number, [, bucket]): number => sum + bucket.totalAmount, 0) + otherAmount

  if (totalSpending <= 0) {
    return []
  }

  const slices: DonutChartSlice[] = primary.map(([category, bucket], index: number): DonutChartSlice => {
    const pct = (bucket.totalAmount / totalSpending) * 100
    return {
      id: category,
      label: category,
      value: bucket.totalAmount,
      color: DEFAULT_CHART_PALETTE[index % DEFAULT_CHART_PALETTE.length],
      formattedValue: formatCurrencyNzd(bucket.totalAmount),
      percentageText: `${pct.toFixed(pct >= 10 ? 0 : 1)}%`,
      subtitle: `${bucket.transactionCount} ${bucket.transactionCount === 1 ? "transaction" : "transactions"}`,
    }
  })

  if (otherAmount > 0) {
    const pct = (otherAmount / totalSpending) * 100
    slices.push({
      id: "Other",
      label: "Other",
      value: otherAmount,
      color: OTHER_CATEGORY_COLOR,
      formattedValue: formatCurrencyNzd(otherAmount),
      percentageText: `${pct.toFixed(pct >= 10 ? 0 : 1)}%`,
      subtitle: `${otherCount} ${otherCount === 1 ? "transaction" : "transactions"}`,
    })
  }

  return slices
}

export const buildLegendItemsFromSlices = (slices: DonutChartSlice[]): ChartLegendItem[] =>
  slices.map((slice: DonutChartSlice): ChartLegendItem => ({
    id: slice.id,
    label: slice.label,
    color: slice.color,
    valueText: slice.formattedValue,
    percentageText: slice.percentageText,
    subtitle: slice.subtitle,
  }))

import { DashboardDateRangeSchema, type DashboardDateRange } from "../types"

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

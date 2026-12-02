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

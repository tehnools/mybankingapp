import { z } from "zod"

export const DashboardDateRangeSchema = z.enum(["ALL", "1Y", "6M", "3M", "1M"])
export type DashboardDateRange = z.infer<typeof DashboardDateRangeSchema>

export type HomeChartMode = "accounts" | "spending" | "trends"

export const SPENDING_CATEGORIES = [
  "Rent & Housing",
  "Bills & Utilities",
  "Groceries",
  "Dining & Takeaway",
  "Transport",
  "Shopping",
  "Subscriptions & Entertainment",
  "Health & Personal Care",
  "Travel",
  "Education & Childcare",
  "Fees, Tax & Financial",
  "Other",
] as const

export type SpendingCategory = (typeof SPENDING_CATEGORIES)[number]

export interface GroupedSpendingPayee {
  key: string
  displayName: string
  totalAmount: number
  transactionCount: number
  latestDate: string
  resolvedCategory: SpendingCategory
  accountNames: string[]
}

export interface SpendingOverview {
  slices: DonutChartSlice[]
  legendItems: ChartLegendItem[]
  totalSpending: number
  payeesBySliceId: Record<string, GroupedSpendingPayee[]>
}

export interface DonutChartSlice {
  id: string
  label: string
  value: number
  color: string
  formattedValue: string
  percentageText: string
  subtitle?: string
}

export interface DonutChartProps {
  slices: DonutChartSlice[]
  centerTitle: string
  centerValue: string
  selectedId?: string | null
  onSelectSlice?: (id: string | null) => void
  size?: number
  innerRadiusRatio?: number
}

export interface ChartLegendItem {
  id: string
  label: string
  color: string
  valueText: string
  percentageText: string
  subtitle?: string
}

export interface ChartLegendProps {
  items: ChartLegendItem[]
  selectedId?: string | null
  onSelectItem?: (id: string | null) => void
  renderExpandedContent?: (item: ChartLegendItem) => React.ReactNode
  emptyMessage?: string
}

export type LineChartPoint = {
  x: number
  label: string
  value: number
}

export interface LineChartSeries {
  id: string
  label: string
  color: string
  points: LineChartPoint[]
}

export interface LineChartProps {
  series: LineChartSeries[]
  height?: number
  formatYValue?: (value: number) => string
  onScrubPoint?: (point: LineChartPoint | null) => void
  emptyMessage?: string
}

export type TrendsMetricMode = "netWorth" | "netGain" | "savings"

export interface TrendsOverview {
  netWorthSeries: LineChartSeries[]
  netGainSeries: LineChartSeries[]
  savingsSeries: LineChartSeries[]
  currentNetWorth: number
  currentSavings: number
  totalIncome: number
  totalSpending: number
  netGainTotal: number
  savingsRatePct: number
}

import { z } from "zod"

export const DashboardDateRangeSchema = z.enum(["ALL", "1Y", "6M", "3M", "1M"])
export type DashboardDateRange = z.infer<typeof DashboardDateRangeSchema>

export type HomeChartMode = "accounts" | "spending"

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
  emptyMessage?: string
}

export interface LineChartPoint {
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
}

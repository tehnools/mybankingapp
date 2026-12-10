import React, { useState } from "react"
import { ActivityIndicator, StyleSheet, TouchableOpacity, View } from "react-native"
import { Text } from "../app-text"
import { LineChart } from "./line-chart"
import { ALL_TIME_SYNC_START_ISO, useAkahuTrendsOverview, useBackgroundTransactionsSync } from "../../hooks/use-akahu-data"
import { formatCurrencyNzd, getDashboardDateRangeStartIso } from "../../lib/chart"
import { useDashboardStore } from "../../lib/store"
import { useAppTheme } from "../../lib/theme"
import type { DashboardDateRange, LineChartPoint, LineChartSeries, TrendsMetricMode } from "../../types"

const TRENDS_DATE_RANGE_OPTIONS: ReadonlyArray<{ value: DashboardDateRange; label: string }> = [
  { value: "ALL", label: "All" },
  { value: "1Y", label: "1Y" },
  { value: "6M", label: "6M" },
  { value: "3M", label: "3M" },
  { value: "1M", label: "1M" },
]

const METRIC_OPTIONS: ReadonlyArray<{ value: TrendsMetricMode; label: string }> = [
  { value: "netWorth", label: "Net Worth" },
  { value: "netGain", label: "Net Gain" },
  { value: "savings", label: "Savings" },
]

export const TrendsCard = (): React.JSX.Element => {
  const { colors } = useAppTheme()
  const {
    selectedTrendsDateRange,
    setSelectedTrendsDateRange,
    selectedTrendsMetric,
    setSelectedTrendsMetric,
  } = useDashboardStore()

  const syncStartDate =
    selectedTrendsDateRange === "ALL"
      ? ALL_TIME_SYNC_START_ISO
      : getDashboardDateRangeStartIso(selectedTrendsDateRange)
  const { data: trends, isLoading } = useAkahuTrendsOverview(selectedTrendsDateRange)
  const backgroundSync = useBackgroundTransactionsSync({ startDate: syncStartDate })
  const [scrubbedPoint, setScrubbedPoint] = useState<LineChartPoint | null>(null)

  const rawSeries: LineChartSeries[] =
    selectedTrendsMetric === "netWorth"
      ? trends?.netWorthSeries ?? []
      : selectedTrendsMetric === "netGain"
        ? trends?.netGainSeries ?? []
        : trends?.savingsSeries ?? []

  const defaultValue =
    selectedTrendsMetric === "netWorth"
      ? trends?.currentNetWorth ?? 0
      : selectedTrendsMetric === "netGain"
        ? trends?.netGainTotal ?? 0
        : trends?.currentSavings ?? 0

  const defaultLabel =
    selectedTrendsMetric === "netWorth"
      ? "Current Net Worth"
      : selectedTrendsMetric === "netGain"
        ? `Net Gain (${selectedTrendsDateRange === "ALL" ? "All Time" : selectedTrendsDateRange})`
        : "Total Savings Accounts"

  const activeColor = colors.primary
  const activeSeries: LineChartSeries[] = rawSeries.map((series): LineChartSeries => ({
    ...series,
    color: activeColor,
  }))

  const displayLabel = scrubbedPoint ? scrubbedPoint.label : defaultLabel
  const displayValue = scrubbedPoint ? scrubbedPoint.value : defaultValue
  const displayValueColor = displayValue < 0 ? colors.negative : colors.positive

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={styles.headerRow}>
        <View style={styles.headerTextCol}>
          <Text style={[styles.cardTitle, { color: colors.text }]} preventOrphans={false}>
            Financial Trends
          </Text>
          <Text style={[styles.cardSubtitle, { color: colors.subtext }]} preventOrphans={false}>
            {displayLabel}
          </Text>
        </View>
        <Text style={[styles.heroMetricValue, { color: displayValueColor }]} preventOrphans={false}>
          {formatCurrencyNzd(displayValue)}
        </Text>
      </View>

      <View style={[styles.pillGroup, { backgroundColor: colors.background, borderColor: colors.border }]}>
        {METRIC_OPTIONS.map((option): React.JSX.Element => {
          const isSelected = selectedTrendsMetric === option.value
          return (
            <TouchableOpacity
              key={option.value}
              style={[styles.pillButton, isSelected && { backgroundColor: colors.primary }]}
              onPress={(): void => {
                setScrubbedPoint(null)
                setSelectedTrendsMetric(option.value)
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              accessibilityLabel={`Show ${option.label} trend`}
            >
              <Text
                style={[styles.pillText, { color: isSelected ? "#FFFFFF" : colors.subtext }]}
                preventOrphans={false}
              >
                {option.label}
              </Text>
            </TouchableOpacity>
          )
        })}
      </View>

      <View style={[styles.pillGroup, { backgroundColor: colors.background, borderColor: colors.border }]}>
        {TRENDS_DATE_RANGE_OPTIONS.map((option): React.JSX.Element => {
          const isSelected = selectedTrendsDateRange === option.value
          return (
            <TouchableOpacity
              key={option.value}
              style={[styles.pillButton, isSelected && { backgroundColor: colors.primary }]}
              onPress={(): void => {
                setScrubbedPoint(null)
                setSelectedTrendsDateRange(option.value)
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              accessibilityLabel={`Filter trends to ${option.label}`}
            >
              <Text
                style={[styles.pillText, { color: isSelected ? "#FFFFFF" : colors.subtext }]}
                preventOrphans={false}
              >
                {option.label}
              </Text>
            </TouchableOpacity>
          )
        })}
      </View>

      {backgroundSync.isFetching && (
        <View style={styles.syncStatusRow}>
          <ActivityIndicator size="small" color={colors.primary} />
          <Text style={[styles.syncStatusText, { color: colors.subtext }]} preventOrphans={false}>
            Syncing transactions in background...
          </Text>
        </View>
      )}

      <View style={styles.chartContainer}>
        {isLoading && activeSeries.length === 0 ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={colors.primary} />
          </View>
        ) : (
          <LineChart
            series={activeSeries}
            height={210}
            formatYValue={formatCurrencyNzd}
            onScrubPoint={setScrubbedPoint}
          />
        )}
      </View>

      {selectedTrendsMetric === "netGain" && trends && (
        <View style={[styles.kpiRow, { borderTopColor: colors.border }]}>
          <View style={styles.kpiItem}>
            <Text style={[styles.kpiLabel, { color: colors.subtext }]} preventOrphans={false}>
              Income
            </Text>
            <Text style={[styles.kpiValue, { color: colors.positive }]} preventOrphans={false}>
              {formatCurrencyNzd(trends.totalIncome)}
            </Text>
          </View>
          <View style={styles.kpiItem}>
            <Text style={[styles.kpiLabel, { color: colors.subtext }]} preventOrphans={false}>
              Spending
            </Text>
            <Text style={[styles.kpiValue, { color: colors.negative }]} preventOrphans={false}>
              {formatCurrencyNzd(trends.totalSpending)}
            </Text>
          </View>
          <View style={styles.kpiItem}>
            <Text style={[styles.kpiLabel, { color: colors.subtext }]} preventOrphans={false}>
              Savings Rate
            </Text>
            <Text style={[styles.kpiValue, { color: colors.text }]} preventOrphans={false}>
              {trends.savingsRatePct.toFixed(1)}%
            </Text>
          </View>
        </View>
      )}
    </View>
  )
}

export default TrendsCard

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    marginBottom: 14,
    gap: 10,
  },
  headerTextCol: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: "700",
    marginBottom: 2,
  },
  cardSubtitle: {
    fontSize: 13,
  },
  heroMetricValue: {
    fontSize: 18,
    fontWeight: "800",
  },
  pillGroup: {
    flexDirection: "row",
    borderRadius: 12,
    padding: 3,
    borderWidth: 1,
    marginBottom: 10,
  },
  pillButton: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 7,
    borderRadius: 9,
  },
  pillText: {
    fontSize: 13,
    fontWeight: "600",
  },
  syncStatusRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginBottom: 10,
  },
  syncStatusText: {
    fontSize: 12,
  },
  chartContainer: {
    marginTop: 6,
  },
  loadingBox: {
    height: 210,
    justifyContent: "center",
    alignItems: "center",
  },
  kpiRow: {
    flexDirection: "row",
    borderTopWidth: 1,
    paddingTop: 14,
    marginTop: 14,
  },
  kpiItem: {
    flex: 1,
    alignItems: "center",
  },
  kpiLabel: {
    fontSize: 11,
    fontWeight: "500",
    marginBottom: 3,
  },
  kpiValue: {
    fontSize: 13,
    fontWeight: "700",
  },
})

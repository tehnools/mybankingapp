import React from "react"
import { View, StyleSheet, TouchableOpacity, ActivityIndicator } from "react-native"
import { Text } from "../app-text"
import { DonutChart } from "./donut-chart"
import { ChartLegend } from "./chart-legend"
import { SpendingCategoryPanel } from "./spending-category-panel"
import {
  useAkahuAccounts,
  useAkahuTransactions,
  useBackgroundTransactionsSync,
} from "../../hooks/use-akahu-data"
import {
  buildCategorySpendingDonutSlices,
  buildCategorySpendingFromTransactions,
  buildLegendItemsFromSlices,
  filterTransactionsForSpendingSlice,
  formatCurrencyNzd,
  getDashboardDateRangeStartIso,
  groupSpendingTransactionsByPayee,
} from "../../lib/chart"
import { useDashboardStore } from "../../lib/store"
import { useAppTheme } from "../../lib/theme"
import type { BankAccount, DashboardDateRange, DonutChartSlice } from "../../types"

const DATE_RANGE_OPTIONS: ReadonlyArray<{ value: DashboardDateRange; label: string }> = [
  { value: "1M", label: "1M" },
  { value: "3M", label: "3M" },
  { value: "6M", label: "6M" },
  { value: "1Y", label: "1Y" },
  { value: "ALL", label: "All" },
]

export const SpendingBreakdownCard = (): React.JSX.Element => {
  const { colors } = useAppTheme()
  const selectedDateRange = useDashboardStore((s) => s.selectedDateRange)
  const setSelectedDateRange = useDashboardStore((s) => s.setSelectedDateRange)
  const selectedSpendingSliceId = useDashboardStore((s) => s.selectedSpendingSliceId)
  const setSelectedSpendingSliceId = useDashboardStore((s) => s.setSelectedSpendingSliceId)

  const startDate = getDashboardDateRangeStartIso(selectedDateRange)
  const { data: transactions, isLoading: isLoadingTransactions } = useAkahuTransactions({ startDate })
  const { data: accounts } = useAkahuAccounts()
  const backgroundSync = useBackgroundTransactionsSync()

  const accountList = accounts || []
  const transactionList = transactions || []
  const accountNameById = new Map<string, string>(
    accountList.map((acc: BankAccount): [string, string] => [acc.id, acc.name]),
  )

  const categorySummaries = buildCategorySpendingFromTransactions(transactionList, accountList)
  const spendingSlices = buildCategorySpendingDonutSlices(categorySummaries)
  const spendingLegendItems = buildLegendItemsFromSlices(spendingSlices)
  const primaryCategoryIds = spendingSlices.map((slice: DonutChartSlice): string => slice.id)

  const totalSpending = spendingSlices.reduce((sum: number, slice: DonutChartSlice): number => sum + slice.value, 0)

  const selectedSlice =
    spendingSlices.find((slice: DonutChartSlice): boolean => slice.id === selectedSpendingSliceId) || null

  const chartCenterTitle = selectedSlice ? selectedSlice.label : "Total Spending"
  const chartCenterValue = selectedSlice ? selectedSlice.formattedValue : formatCurrencyNzd(totalSpending)

  const selectedGroupedPayees = selectedSlice
    ? groupSpendingTransactionsByPayee(
        filterTransactionsForSpendingSlice(
          transactionList,
          selectedSlice.id,
          primaryCategoryIds,
          accountList,
        ),
        accountNameById,
      )
    : []

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={styles.cardHeaderRow}>
        <View style={styles.headerTextCol}>
          <Text style={[styles.cardTitle, { color: colors.text }]} preventOrphans={false}>
            Spending Breakdown
          </Text>
          <Text style={[styles.cardSubtitle, { color: colors.subtext }]} preventOrphans={false}>
            Tap any category below to view payees
          </Text>
        </View>
        {selectedSlice && (
          <TouchableOpacity
            style={[styles.clearPill, { backgroundColor: colors.primarySoft }]}
            onPress={(): void => setSelectedSpendingSliceId(null)}
            accessibilityRole="button"
            accessibilityLabel="Show all spending categories and collapse breakdown"
          >
            <Text style={[styles.clearPillText, { color: colors.primary }]} preventOrphans={false}>
              All
            </Text>
          </TouchableOpacity>
        )}
      </View>

      <View style={[styles.rangeRow, { backgroundColor: colors.background, borderColor: colors.border }]}>
        {DATE_RANGE_OPTIONS.map((option): React.JSX.Element => {
          const isSelected = selectedDateRange === option.value
          return (
            <TouchableOpacity
              key={option.value}
              style={[styles.rangePill, isSelected && { backgroundColor: colors.primary }]}
              onPress={(): void => setSelectedDateRange(option.value)}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              accessibilityLabel={`Filter spending to ${option.label}`}
            >
              <Text
                style={[styles.rangePillText, { color: isSelected ? "#FFFFFF" : colors.subtext }]}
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

      <View style={styles.chartWrapper}>
        {isLoadingTransactions && spendingSlices.length === 0 ? (
          <ActivityIndicator size="large" color={colors.primary} />
        ) : (
          <DonutChart
            slices={spendingSlices}
            centerTitle={chartCenterTitle}
            centerValue={chartCenterValue}
            selectedId={selectedSlice?.id ?? null}
          />
        )}
      </View>

      <View style={[styles.legendDivider, { backgroundColor: colors.border }]} />

      {selectedSlice ? (
        <SpendingCategoryPanel
          key={selectedSlice.id}
          categoryLabel={selectedSlice.label}
          categoryColor={selectedSlice.color}
          payees={selectedGroupedPayees}
          isOtherBucket={selectedSlice.id === "Other"}
          onBack={(): void => setSelectedSpendingSliceId(null)}
        />
      ) : (
        <ChartLegend
          items={spendingLegendItems}
          selectedId={null}
          onSelectItem={setSelectedSpendingSliceId}
          emptyMessage="No spending transactions cached for this period yet."
        />
      )}
    </View>
  )
}

export default SpendingBreakdownCard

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
  cardHeaderRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    marginBottom: 14,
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
  clearPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    marginLeft: 10,
  },
  clearPillText: {
    fontSize: 13,
    fontWeight: "600",
  },
  rangeRow: {
    flexDirection: "row",
    borderRadius: 12,
    padding: 3,
    borderWidth: 1,
    marginBottom: 14,
    gap: 3,
  },
  rangePill: {
    flex: 1,
    minHeight: 34,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  rangePillText: {
    fontSize: 12,
    fontWeight: "600",
  },
  syncStatusRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginBottom: 8,
  },
  syncStatusText: {
    fontSize: 12,
  },
  chartWrapper: {
    paddingVertical: 8,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 220,
  },
  legendDivider: {
    height: 1,
    marginTop: 18,
    marginBottom: 8,
  },
  dropdownContainer: {
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 6,
    marginBottom: 10,
    paddingHorizontal: 12,
  },
  dropdownRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
  },
  dropdownInfoCol: {
    flex: 1,
    paddingRight: 10,
  },
  dropdownTitle: {
    fontSize: 14,
    fontWeight: "600",
  },
  dropdownMeta: {
    fontSize: 12,
    marginTop: 2,
  },
  dropdownAmount: {
    fontSize: 14,
    fontWeight: "700",
  },
  dropdownEmptyText: {
    fontSize: 13,
    paddingVertical: 12,
    textAlign: "center",
  },
})

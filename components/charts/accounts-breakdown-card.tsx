import React from "react"
import { View, StyleSheet, TouchableOpacity } from "react-native"
import { Text } from "../app-text"
import { DonutChart } from "./donut-chart"
import { ChartLegend } from "./chart-legend"
import { useAkahuAccounts, useAkahuConnectionsMap } from "../../hooks/use-akahu-data"
import { buildAccountsDonutSlices, buildLegendItemsFromSlices, formatCurrencyNzd } from "../../lib/chart"
import { useDashboardStore } from "../../lib/store"
import { useAppTheme } from "../../lib/theme"
import type { BankAccount, DonutChartSlice } from "../../types"

export const AccountsBreakdownCard = (): React.JSX.Element => {
  const { colors } = useAppTheme()
  const { data: accounts } = useAkahuAccounts()
  const { data: connectionsMap } = useAkahuConnectionsMap()

  const selectedAccountSliceId = useDashboardStore((s) => s.selectedAccountSliceId)
  const setSelectedAccountSliceId = useDashboardStore((s) => s.setSelectedAccountSliceId)

  const accountList = accounts || []
  const totalPositiveAssets = accountList.reduce(
    (sum: number, acc: BankAccount): number => (acc.balance > 0 ? sum + acc.balance : sum),
    0,
  )

  const accountSlices = buildAccountsDonutSlices(accountList, connectionsMap || {})
  const accountLegendItems = buildLegendItemsFromSlices(accountSlices)

  const selectedSlice =
    accountSlices.find((slice: DonutChartSlice): boolean => slice.id === selectedAccountSliceId) || null

  const chartCenterTitle = selectedSlice ? selectedSlice.label : "Total Assets"
  const chartCenterValue = selectedSlice ? selectedSlice.formattedValue : formatCurrencyNzd(totalPositiveAssets)

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={styles.cardHeaderRow}>
        <View style={styles.headerTextCol}>
          <Text style={[styles.cardTitle, { color: colors.text }]} preventOrphans={false}>
            Accounts Breakdown
          </Text>
          <Text style={[styles.cardSubtitle, { color: colors.subtext }]} preventOrphans={false}>
            Tap any account below to highlight its share
          </Text>
        </View>
        {selectedSlice && (
          <TouchableOpacity
            style={[styles.clearPill, { backgroundColor: colors.primarySoft }]}
            onPress={(): void => setSelectedAccountSliceId(null)}
            accessibilityRole="button"
            accessibilityLabel="Show all accounts"
          >
            <Text style={[styles.clearPillText, { color: colors.primary }]} preventOrphans={false}>
              All
            </Text>
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.chartWrapper}>
        <DonutChart
          slices={accountSlices}
          centerTitle={chartCenterTitle}
          centerValue={chartCenterValue}
          selectedId={selectedSlice?.id ?? null}
        />
      </View>

      <View style={[styles.legendDivider, { backgroundColor: colors.border }]} />

      <ChartLegend
        items={accountLegendItems}
        selectedId={selectedSlice?.id ?? null}
        onSelectItem={setSelectedAccountSliceId}
        emptyMessage="No positive-balance bank accounts found yet. Sync your accounts in the Accounts tab."
      />
    </View>
  )
}

export default AccountsBreakdownCard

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
    marginBottom: 16,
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
  chartWrapper: {
    paddingVertical: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  legendDivider: {
    height: 1,
    marginTop: 18,
    marginBottom: 8,
  },
})

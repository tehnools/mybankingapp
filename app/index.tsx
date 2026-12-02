import React from "react"
import { View, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator } from "react-native"
import { router } from "expo-router"
import { Ionicons } from "@expo/vector-icons"
import { Text } from "../components/app-text"
import { AccountsBreakdownCard } from "../components/charts/accounts-breakdown-card"
import { useAkahuAccounts, useAkahuConnection, useAkahuStoredSettings } from "../hooks/use-akahu-data"
import { formatCurrencyNzd } from "../lib/chart"
import { useDashboardStore } from "../lib/store"
import { useAppTheme } from "../lib/theme"
import type { BankAccount, HomeChartMode } from "../types"

const CHART_TABS: ReadonlyArray<{
  mode: HomeChartMode
  label: string
  icon: React.ComponentProps<typeof Ionicons>["name"]
}> = [
  { mode: "accounts", label: "Accounts", icon: "pie-chart-outline" },
  { mode: "spending", label: "Spending", icon: "pricetag-outline" },
]

const HomeScreen = (): React.JSX.Element => {
  const { colors } = useAppTheme()
  const { data: storedSettings, isFetched: isSettingsFetched } = useAkahuStoredSettings()
  const { data: connectionStatus, isFetched: isConnectionFetched } = useAkahuConnection()
  const { data: accounts, isLoading: isLoadingAccounts } = useAkahuAccounts()

  const activeChartMode = useDashboardStore((s) => s.activeChartMode)
  const setActiveChartMode = useDashboardStore((s) => s.setActiveChartMode)

  const hasSession = storedSettings.hasStoredTokens || connectionStatus.connected
  const accountList = accounts || []

  if (!isSettingsFetched || (!hasSession && !isConnectionFetched)) {
    return (
      <View style={[styles.centeredContainer, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={[styles.loadingText, { color: colors.subtext }]}>Checking Akahu connection...</Text>
      </View>
    )
  }

  if (!hasSession) {
    return (
      <View style={[styles.centeredContainer, { backgroundColor: colors.background }]}>
        <View style={[styles.iconBadge, { backgroundColor: colors.primarySoft }]}>
          <Ionicons name="wallet-outline" size={38} color={colors.primary} />
        </View>
        <Text style={[styles.emptyTitle, { color: colors.text }]}>NZ Money Manager</Text>
        <Text style={[styles.emptySubtitle, { color: colors.subtext }]}>
          Connect your Akahu Personal App tokens in Settings to view your accounts breakdown and spending insights.
        </Text>
        <TouchableOpacity
          style={[styles.primaryButton, { backgroundColor: colors.primary }]}
          onPress={(): void => router.push("/settings")}
          accessibilityRole="button"
          accessibilityLabel="Open Settings to connect Akahu"
        >
          <Ionicons name="settings-outline" size={18} color="#ffffff" />
          <Text style={styles.primaryButtonText}>Open Settings</Text>
        </TouchableOpacity>
      </View>
    )
  }

  if (isLoadingAccounts && accountList.length === 0) {
    return (
      <View style={[styles.centeredContainer, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={[styles.loadingText, { color: colors.subtext }]}>Loading your NZ bank accounts...</Text>
      </View>
    )
  }

  const netWorth = accountList.reduce((sum: number, acc: BankAccount): number => sum + acc.balance, 0)

  return (
    <ScrollView
      style={[styles.scrollContainer, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      <View
        style={[styles.tabBar, { backgroundColor: colors.card, borderColor: colors.border }]}
        accessibilityRole="tablist"
      >
        {CHART_TABS.map((tab): React.JSX.Element => {
          const isActive = activeChartMode === tab.mode
          return (
            <TouchableOpacity
              key={tab.mode}
              style={[styles.tabItem, isActive && { backgroundColor: colors.primary }]}
              onPress={(): void => setActiveChartMode(tab.mode)}
              activeOpacity={0.8}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              accessibilityLabel={`${tab.label} chart`}
            >
              <Ionicons name={tab.icon} size={16} color={isActive ? "#FFFFFF" : colors.subtext} />
              <Text style={[styles.tabLabel, { color: isActive ? "#FFFFFF" : colors.text }]} preventOrphans={false}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          )
        })}
      </View>

      <View style={[styles.heroCard, { backgroundColor: colors.headerBackground }]}>
        <Text style={[styles.heroLabel, { color: "rgba(255, 255, 255, 0.78)" }]} preventOrphans={false}>
          Net Balance Across {accountList.length} {accountList.length === 1 ? "Account" : "Accounts"}
        </Text>
        <Text style={[styles.heroAmount, { color: colors.headerText }]} preventOrphans={false}>
          {formatCurrencyNzd(netWorth)}
        </Text>
        {connectionStatus.user?.email && (
          <Text style={[styles.heroSubtext, { color: "rgba(255, 255, 255, 0.72)" }]} preventOrphans={false}>
            {connectionStatus.user.email}
          </Text>
        )}
      </View>

      {activeChartMode === "accounts" ? (
        <AccountsBreakdownCard />
      ) : (
        <View style={[styles.placeholderCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={[styles.placeholderIcon, { backgroundColor: colors.primarySoft }]}>
            <Ionicons name="pricetag-outline" size={28} color={colors.primary} />
          </View>
          <Text style={[styles.placeholderTitle, { color: colors.text }]}>Spending Breakdown Coming Next</Text>
          <Text style={[styles.placeholderSubtitle, { color: colors.subtext }]}>
            Purchase type & category spending chart will be plugged in here next.
          </Text>
        </View>
      )}
    </ScrollView>
  )
}

export default HomeScreen

const styles = StyleSheet.create({
  scrollContainer: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 40,
  },
  centeredContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 28,
  },
  tabBar: {
    flexDirection: "row",
    borderRadius: 14,
    padding: 4,
    borderWidth: 1,
    marginBottom: 14,
    gap: 4,
  },
  tabItem: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    minHeight: 44,
    borderRadius: 10,
    gap: 6,
  },
  tabLabel: {
    fontSize: 14,
    fontWeight: "600",
  },
  iconBadge: {
    width: 76,
    height: 76,
    borderRadius: 38,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 8,
  },
  emptyTitle: {
    fontSize: 22,
    fontWeight: "700",
    marginTop: 8,
    marginBottom: 8,
    textAlign: "center",
  },
  emptySubtitle: {
    fontSize: 14,
    textAlign: "center",
    lineHeight: 21,
    marginBottom: 22,
  },
  loadingText: {
    marginTop: 14,
    fontSize: 14,
  },
  primaryButton: {
    borderRadius: 12,
    paddingVertical: 13,
    paddingHorizontal: 22,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  primaryButtonText: {
    color: "#ffffff",
    fontSize: 15,
    fontWeight: "600",
    marginLeft: 8,
  },
  heroCard: {
    borderRadius: 18,
    padding: 20,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 3,
  },
  heroLabel: {
    fontSize: 12,
    fontWeight: "600",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  heroAmount: {
    fontSize: 34,
    fontWeight: "800",
  },
  heroSubtext: {
    fontSize: 13,
    marginTop: 6,
  },
  placeholderCard: {
    borderRadius: 16,
    padding: 28,
    borderWidth: 1,
    borderStyle: "dashed",
    alignItems: "center",
  },
  placeholderIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 12,
  },
  placeholderTitle: {
    fontSize: 17,
    fontWeight: "700",
    marginBottom: 6,
    textAlign: "center",
  },
  placeholderSubtitle: {
    fontSize: 14,
    textAlign: "center",
    lineHeight: 20,
  },
})

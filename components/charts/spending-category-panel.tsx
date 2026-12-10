import React, { useState } from "react"
import { StyleSheet, TextInput, TouchableOpacity, View } from "react-native"
import { Ionicons } from "@expo/vector-icons"
import { Text } from "../app-text"
import { filterGroupedPayeesByKeyword, formatCurrencyNzd, paginateItems } from "../../lib/chart"
import { useAppTheme } from "../../lib/theme"
import type { GroupedSpendingPayee } from "../../types"

const PAYEES_PER_PAGE = 6

interface SpendingCategoryPanelProps {
  categoryLabel: string
  categoryColor: string
  payees: GroupedSpendingPayee[]
  isOtherBucket: boolean
  onBack: () => void
}

const formatShortDate = (isoDate: string): string => {
  const parsed = new Date(isoDate)
  if (Number.isNaN(parsed.getTime())) {
    return isoDate
  }
  return parsed.toLocaleDateString("en-NZ", {
    day: "numeric",
    month: "short",
  })
}

export const SpendingCategoryPanel = ({
  categoryLabel,
  categoryColor,
  payees,
  isOtherBucket,
  onBack,
}: SpendingCategoryPanelProps): React.JSX.Element => {
  const { colors } = useAppTheme()
  const [keyword, setKeyword] = useState<string>("")
  const [page, setPage] = useState<number>(1)

  const filteredPayees = filterGroupedPayeesByKeyword(payees, keyword)
  const paginated = paginateItems(filteredPayees, page, PAYEES_PER_PAGE)

  const handleKeywordChange = (text: string): void => {
    setKeyword(text)
    setPage(1)
  }

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <TouchableOpacity
          style={[styles.backButton, { backgroundColor: colors.background, borderColor: colors.border }]}
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel="Back to all spending categories"
        >
          <Ionicons name="chevron-back" size={16} color={colors.text} />
          <Text style={[styles.backButtonText, { color: colors.text }]} preventOrphans={false}>
            Categories
          </Text>
        </TouchableOpacity>

        <View style={styles.categoryBadge}>
          <View style={[styles.categoryDot, { backgroundColor: categoryColor }]} />
          <Text style={[styles.categoryTitle, { color: colors.text }]} numberOfLines={1} preventOrphans={false}>
            {categoryLabel}
          </Text>
        </View>
      </View>

      <View style={[styles.searchBox, { backgroundColor: colors.background, borderColor: colors.border }]}>
        <Ionicons name="search-outline" size={16} color={colors.muted} style={styles.searchIcon} />
        <TextInput
          style={[styles.searchInput, { color: colors.text }]}
          value={keyword}
          onChangeText={handleKeywordChange}
          placeholder="Filter by keyword..."
          placeholderTextColor={colors.muted}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
        />
        {keyword.length > 0 && (
          <TouchableOpacity
            onPress={(): void => handleKeywordChange("")}
            accessibilityRole="button"
            accessibilityLabel="Clear keyword filter"
          >
            <Ionicons name="close-circle" size={16} color={colors.muted} />
          </TouchableOpacity>
        )}
      </View>

      {paginated.items.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={[styles.emptyText, { color: colors.subtext }]} preventOrphans={false}>
            {keyword.trim()
              ? `No payees matching "${keyword.trim()}".`
              : "No transactions found in this period."}
          </Text>
        </View>
      ) : (
        <View style={styles.list}>
          {paginated.items.map((payee: GroupedSpendingPayee, index: number): React.JSX.Element => {
            const isLast = index === paginated.items.length - 1
            const countLabel =
              payee.transactionCount === 1 ? "1 transaction" : `${payee.transactionCount} transactions`
            const subtitleParts = [countLabel, `Last ${formatShortDate(payee.latestDate)}`]
            if (payee.accountNames.length === 1) {
              subtitleParts.push(payee.accountNames[0])
            }
            if (isOtherBucket && payee.resolvedCategory !== "Other") {
              subtitleParts.push(payee.resolvedCategory)
            }

            return (
              <View
                key={payee.key}
                style={[
                  styles.payeeRow,
                  !isLast && { borderBottomWidth: 1, borderBottomColor: colors.border },
                ]}
              >
                <View style={styles.payeeInfoCol}>
                  <Text style={[styles.payeeTitle, { color: colors.text }]} numberOfLines={1} preventOrphans={false}>
                    {payee.displayName}
                  </Text>
                  <Text style={[styles.payeeMeta, { color: colors.subtext }]} numberOfLines={1} preventOrphans={false}>
                    {subtitleParts.join(" • ")}
                  </Text>
                </View>
                <Text style={[styles.payeeAmount, { color: colors.text }]} preventOrphans={false}>
                  {formatCurrencyNzd(payee.totalAmount)}
                </Text>
              </View>
            )
          })}
        </View>
      )}

      {paginated.totalItems > 0 && (
        <View style={[styles.paginationBar, { borderTopColor: colors.border }]}>
          <TouchableOpacity
            style={[
              styles.pageButton,
              { backgroundColor: colors.background, borderColor: colors.border },
              paginated.currentPage <= 1 && styles.pageButtonDisabled,
            ]}
            disabled={paginated.currentPage <= 1}
            onPress={(): void => setPage(paginated.currentPage - 1)}
            accessibilityRole="button"
            accessibilityLabel="Previous page"
          >
            <Ionicons name="chevron-back" size={14} color={colors.text} />
            <Text style={[styles.pageButtonText, { color: colors.text }]} preventOrphans={false}>
              Prev
            </Text>
          </TouchableOpacity>

          <Text style={[styles.pageInfoText, { color: colors.subtext }]} preventOrphans={false}>
            Page {paginated.currentPage} of {paginated.totalPages} ({paginated.totalItems})
          </Text>

          <TouchableOpacity
            style={[
              styles.pageButton,
              { backgroundColor: colors.background, borderColor: colors.border },
              paginated.currentPage >= paginated.totalPages && styles.pageButtonDisabled,
            ]}
            disabled={paginated.currentPage >= paginated.totalPages}
            onPress={(): void => setPage(paginated.currentPage + 1)}
            accessibilityRole="button"
            accessibilityLabel="Next page"
          >
            <Text style={[styles.pageButtonText, { color: colors.text }]} preventOrphans={false}>
              Next
            </Text>
            <Ionicons name="chevron-forward" size={14} color={colors.text} />
          </TouchableOpacity>
        </View>
      )}
    </View>
  )
}

export default SpendingCategoryPanel

const styles = StyleSheet.create({
  container: {
    width: "100%",
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
    gap: 10,
  },
  backButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    gap: 2,
  },
  backButtonText: {
    fontSize: 13,
    fontWeight: "600",
  },
  categoryBadge: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
  },
  categoryDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 6,
  },
  categoryTitle: {
    fontSize: 14,
    fontWeight: "700",
    flexShrink: 1,
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 10,
    height: 38,
    marginBottom: 8,
  },
  searchIcon: {
    marginRight: 6,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    paddingVertical: 4,
  },
  list: {
    width: "100%",
  },
  emptyBox: {
    paddingVertical: 20,
    alignItems: "center",
  },
  emptyText: {
    fontSize: 13,
  },
  payeeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 10,
  },
  payeeInfoCol: {
    flex: 1,
    paddingRight: 12,
  },
  payeeTitle: {
    fontSize: 14,
    fontWeight: "600",
    marginBottom: 2,
  },
  payeeMeta: {
    fontSize: 12,
  },
  payeeAmount: {
    fontSize: 14,
    fontWeight: "700",
  },
  paginationBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderTopWidth: 1,
    paddingTop: 12,
    marginTop: 6,
  },
  pageButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    gap: 2,
  },
  pageButtonDisabled: {
    opacity: 0.4,
  },
  pageButtonText: {
    fontSize: 12,
    fontWeight: "600",
  },
  pageInfoText: {
    fontSize: 12,
    fontWeight: "500",
  },
})

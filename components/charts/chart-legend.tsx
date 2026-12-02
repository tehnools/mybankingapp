import React from "react"
import { View, StyleSheet, TouchableOpacity } from "react-native"
import { Text } from "../app-text"
import { useAppTheme } from "../../lib/theme"
import type { ChartLegendItem, ChartLegendProps } from "../../types"

export const ChartLegend = ({
  items,
  selectedId = null,
  onSelectItem,
  emptyMessage = "No items to display.",
}: ChartLegendProps): React.JSX.Element => {
  const { colors } = useAppTheme()

  if (items.length === 0) {
    return (
      <View style={styles.emptyBox}>
        <Text style={[styles.emptyText, { color: colors.subtext }]}>{emptyMessage}</Text>
      </View>
    )
  }

  return (
    <View style={styles.list}>
      {items.map((item: ChartLegendItem, index: number): React.JSX.Element => {
        const isSelected = selectedId === item.id
        const isDimmed = Boolean(selectedId && !isSelected)
        const isLast = index === items.length - 1

        return (
          <TouchableOpacity
            key={item.id}
            style={[
              styles.row,
              !isLast && { borderBottomWidth: 1, borderBottomColor: colors.border },
              isSelected && { backgroundColor: colors.primarySoft, borderRadius: 12 },
              isDimmed && styles.dimmedRow,
            ]}
            activeOpacity={0.7}
            onPress={(): void => {
              onSelectItem?.(isSelected ? null : item.id)
            }}
            accessibilityRole="button"
            accessibilityLabel={`${item.label}, ${item.valueText}, ${item.percentageText}${item.subtitle ? `, ${item.subtitle}` : ""}`}
            accessibilityState={{ selected: isSelected }}
          >
            <View style={[styles.colorDot, { backgroundColor: item.color }]} />

            <View style={styles.labelCol}>
              <Text style={[styles.labelText, { color: colors.text }]} numberOfLines={1} preventOrphans={false}>
                {item.label}
              </Text>
              {item.subtitle && (
                <Text
                  style={[styles.subtitleText, { color: colors.subtext }]}
                  numberOfLines={1}
                  preventOrphans={false}
                >
                  {item.subtitle}
                </Text>
              )}
            </View>

            <View style={styles.valueCol}>
              <Text style={[styles.valueText, { color: colors.text }]} preventOrphans={false}>
                {item.valueText}
              </Text>
              <Text style={[styles.percentText, { color: colors.subtext }]} preventOrphans={false}>
                {item.percentageText}
              </Text>
            </View>
          </TouchableOpacity>
        )
      })}
    </View>
  )
}

export default ChartLegend

const styles = StyleSheet.create({
  list: {
    width: "100%",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 48,
    paddingVertical: 10,
    paddingHorizontal: 8,
  },
  dimmedRow: {
    opacity: 0.48,
  },
  colorDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 12,
  },
  labelCol: {
    flex: 1,
    paddingRight: 10,
  },
  labelText: {
    fontSize: 15,
    fontWeight: "600",
  },
  subtitleText: {
    fontSize: 12,
    marginTop: 2,
  },
  valueCol: {
    alignItems: "flex-end",
  },
  valueText: {
    fontSize: 15,
    fontWeight: "700",
  },
  percentText: {
    fontSize: 12,
    fontWeight: "600",
    marginTop: 2,
  },
  emptyBox: {
    paddingVertical: 16,
    alignItems: "center",
  },
  emptyText: {
    fontSize: 14,
  },
})

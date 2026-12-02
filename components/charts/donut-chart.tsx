import React from "react"
import { View, StyleSheet } from "react-native"
import { Pie, PolarChart } from "victory-native"
import { Text } from "../app-text"
import { useAppTheme } from "../../lib/theme"
import type { DonutChartProps, DonutChartSlice } from "../../types"

type PolarDatum = {
  id: string
  label: string
  value: number
  color: string
}

export const DonutChart = ({
  slices,
  centerTitle,
  centerValue,
  selectedId = null,
  size = 220,
  innerRadiusRatio = 0.64,
}: DonutChartProps): React.JSX.Element => {
  const { colors } = useAppTheme()

  if (slices.length === 0) {
    return (
      <View
        style={[
          styles.emptyRing,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            borderColor: colors.border,
          },
        ]}
      >
        <Text style={[styles.centerTitle, { color: colors.subtext }]} preventOrphans={false}>
          {centerTitle}
        </Text>
        <Text style={[styles.centerValue, { color: colors.text }]} preventOrphans={false}>
          {centerValue}
        </Text>
      </View>
    )
  }

  const polarData: PolarDatum[] = slices.map((slice: DonutChartSlice): PolarDatum => ({
    id: slice.id,
    label: slice.label,
    value: slice.value,
    color: slice.color,
  }))

  const sliceIdByLabel = new Map<string, string>(
    slices.map((slice: DonutChartSlice): [string, string] => [slice.label, slice.id]),
  )

  const innerRadiusPercent = `${Math.round(innerRadiusRatio * 100)}%`

  return (
    <View
      style={[styles.container, { width: size, height: size }]}
      accessible
      accessibilityLabel={`${centerTitle}: ${centerValue}`}
    >
      <PolarChart
        data={polarData}
        labelKey="label"
        valueKey="value"
        colorKey="color"
        containerStyle={{ width: size, height: size }}
      >
        <Pie.Chart innerRadius={innerRadiusPercent} startAngle={-90}>
          {({ slice }): React.JSX.Element => {
            const sliceId = sliceIdByLabel.get(slice.label)
            const isDimmed = Boolean(selectedId && sliceId !== selectedId)
            return <Pie.Slice opacity={isDimmed ? 0.32 : 1} />
          }}
        </Pie.Chart>
      </PolarChart>

      <View style={styles.centerOverlay} pointerEvents="none">
        <Text
          style={[styles.centerTitle, { color: colors.subtext }]}
          numberOfLines={1}
          preventOrphans={false}
        >
          {centerTitle}
        </Text>
        <Text
          style={[styles.centerValue, { color: colors.text }]}
          numberOfLines={1}
          adjustsFontSizeToFit
          preventOrphans={false}
        >
          {centerValue}
        </Text>
      </View>
    </View>
  )
}

export default DonutChart

const styles = StyleSheet.create({
  container: {
    alignSelf: "center",
    justifyContent: "center",
    alignItems: "center",
  },
  emptyRing: {
    alignSelf: "center",
    borderWidth: 16,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 18,
  },
  centerOverlay: {
    position: "absolute",
    width: "54%",
    alignItems: "center",
    justifyContent: "center",
  },
  centerTitle: {
    fontSize: 12,
    fontWeight: "600",
    marginBottom: 2,
    textAlign: "center",
  },
  centerValue: {
    fontSize: 20,
    fontWeight: "800",
    textAlign: "center",
  },
})

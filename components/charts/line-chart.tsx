import React, { useState } from "react"
import { View, StyleSheet } from "react-native"
import { Area, CartesianChart, Line, useChartPressState } from "victory-native"
import { Circle, DashPathEffect, LinearGradient, Line as SkiaLine, vec } from "react-native-skia"
import Animated, {
  Easing,
  FadeIn,
  runOnJS,
  useAnimatedReaction,
  useDerivedValue,
  useSharedValue,
  withTiming,
  type SharedValue,
} from "react-native-reanimated"
import { Text } from "../app-text"
import { useAppTheme } from "../../lib/theme"
import type { LineChartPoint, LineChartProps } from "../../types"

const CHART_Y_KEYS: ["value"] = ["value"]
const CHART_DOMAIN_PADDING = { top: 18, bottom: 18, left: 6, right: 6 }

interface ScrubCrosshairProps {
  x: SharedValue<number>
  y: SharedValue<number>
  top: number
  bottom: number
  dotColor: string
  lineColor: string
}

const ScrubCrosshair = ({
  x,
  y,
  top,
  bottom,
  dotColor,
  lineColor,
}: ScrubCrosshairProps): React.JSX.Element => {
  const verticalStart = useDerivedValue(() => vec(x.value, top))
  const verticalEnd = useDerivedValue(() => vec(x.value, bottom))

  return (
    <>
      <SkiaLine p1={verticalStart} p2={verticalEnd} color={lineColor} strokeWidth={1.2} opacity={0.65}>
        <DashPathEffect intervals={[4, 4]} />
      </SkiaLine>
      <Circle cx={x} cy={y} r={5.5} color={dotColor} />
    </>
  )
}

interface LineChartCanvasProps {
  points: LineChartPoint[]
  minVal: number
  maxVal: number
  color: string
  height: number
  onScrubPoint?: (point: LineChartPoint | null) => void
}

const LineChartCanvas = ({
  points,
  minVal,
  maxVal,
  color,
  height,
  onScrubPoint,
}: LineChartCanvasProps): React.JSX.Element => {
  const { colors } = useAppTheme()
  const [hasEntered, setHasEntered] = useState<boolean>(false)
  const revealProgress = useSharedValue(0)
  const { state, isActive } = useChartPressState({
    x: 0,
    y: { value: 0 },
  })

  const startEnterAnimation = (): void => {
    if (hasEntered) return
    setHasEntered(true)
    revealProgress.value = withTiming(1, {
      duration: 650,
      easing: Easing.out(Easing.cubic),
    })
  }

  const chartData = hasEntered
    ? points
    : points.map((p: LineChartPoint): LineChartPoint => ({ ...p, value: 0 }))
  const yDomain: [number, number] = [Math.min(0, minVal), Math.max(0, maxVal)]

  const notifyScrub = (active: boolean, idx: number): void => {
    if (!onScrubPoint) return
    if (!active || idx < 0 || idx >= points.length) {
      onScrubPoint(null)
      return
    }
    onScrubPoint(points[idx])
  }

  useAnimatedReaction(
    (): { active: boolean; idx: number } => ({
      active: state.isActive.value,
      idx: state.matchedIndex.value,
    }),
    (current, previous): void => {
      if (!onScrubPoint) return
      if (previous && current.active === previous.active && current.idx === previous.idx) {
        return
      }
      runOnJS(notifyScrub)(current.active, current.idx)
    },
  )

  return (
    <Animated.View
      entering={FadeIn.duration(380)}
      style={[styles.canvasBox, { height }]}
      onLayout={startEnterAnimation}
    >
      <CartesianChart
        data={chartData}
        xKey="x"
        yKeys={CHART_Y_KEYS}
        domain={{ y: yDomain }}
        chartPressState={state}
        chartPressConfig={{
          pan: {
            activateAfterLongPress: 50,
          },
        }}
        domainPadding={CHART_DOMAIN_PADDING}
        frame={{ lineColor: colors.border, lineWidth: 1 }}
      >
        {({ points: chartPoints, chartBounds }) => (
          <>
            <Area
              points={chartPoints.value}
              y0={chartBounds.bottom}
              curveType="monotoneX"
              animate={{ type: "timing", duration: 600 }}
            >
              <LinearGradient
                start={vec(0, chartBounds.top)}
                end={vec(0, chartBounds.bottom)}
                colors={[`${color}55`, `${color}05`]}
              />
            </Area>
            <Line
              points={chartPoints.value}
              color={color}
              strokeWidth={2.5}
              curveType="monotoneX"
              end={revealProgress}
              animate={{ type: "timing", duration: 600 }}
            />
            {isActive && (
              <ScrubCrosshair
                x={state.x.position}
                y={state.y.value.position}
                top={chartBounds.top}
                bottom={chartBounds.bottom}
                dotColor={color}
                lineColor={colors.text}
              />
            )}
          </>
        )}
      </CartesianChart>
    </Animated.View>
  )
}

export const LineChart = ({
  series,
  height = 210,
  formatYValue,
  onScrubPoint,
  emptyMessage = "No trend data cached for this period yet.",
}: LineChartProps): React.JSX.Element => {
  const { colors } = useAppTheme()
  const primarySeries = series[0]
  const points = primarySeries?.points ?? []

  if (!primarySeries || points.length === 0) {
    return (
      <View style={[styles.emptyBox, { height, borderColor: colors.border }]}>
        <Text style={[styles.emptyText, { color: colors.subtext }]} preventOrphans={false}>
          {emptyMessage}
        </Text>
      </View>
    )
  }

  const values = points.map((p: LineChartPoint): number => p.value)
  const minVal = Math.min(...values)
  const maxVal = Math.max(...values)
  const formatVal = formatYValue ?? ((v: number): string => v.toFixed(0))
  const firstLabel = points[0].label
  const lastLabel = points[points.length - 1].label

  if (points.length === 1) {
    return (
      <View style={[styles.emptyBox, { height, borderColor: colors.border }]}>
        <Text style={[styles.singlePointValue, { color: primarySeries.color }]} preventOrphans={false}>
          {formatVal(points[0].value)}
        </Text>
        <Text style={[styles.emptyText, { color: colors.subtext }]} preventOrphans={false}>
          {firstLabel} (Need at least 2 periods to draw a trend line)
        </Text>
      </View>
    )
  }

  const canvasKey = `${primarySeries.id}-${points.length}-${firstLabel}-${lastLabel}-${points[0].value}`

  return (
    <View style={styles.wrapper}>
      <View style={styles.rangeLabelsRow}>
        <Text style={[styles.axisHintText, { color: colors.subtext }]} preventOrphans={false}>
          High: {formatVal(maxVal)}
        </Text>
        <Text style={[styles.axisHintText, { color: colors.subtext }]} preventOrphans={false}>
          Low: {formatVal(minVal)}
        </Text>
      </View>

      <LineChartCanvas
        key={canvasKey}
        points={points}
        minVal={minVal}
        maxVal={maxVal}
        color={primarySeries.color}
        height={height}
        onScrubPoint={onScrubPoint}
      />

      <View style={styles.xAxisLabelsRow}>
        <Text style={[styles.axisHintText, { color: colors.subtext }]} preventOrphans={false}>
          {firstLabel}
        </Text>
        <Text style={[styles.axisHintText, { color: colors.subtext }]} preventOrphans={false}>
          {lastLabel}
        </Text>
      </View>
    </View>
  )
}

export default LineChart

const styles = StyleSheet.create({
  wrapper: {
    width: "100%",
  },
  canvasBox: {
    width: "100%",
  },
  emptyBox: {
    width: "100%",
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: "dashed",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 16,
  },
  emptyText: {
    fontSize: 13,
    textAlign: "center",
  },
  singlePointValue: {
    fontSize: 20,
    fontWeight: "800",
    marginBottom: 4,
  },
  rangeLabelsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  xAxisLabelsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 6,
  },
  axisHintText: {
    fontSize: 11,
    fontWeight: "500",
  },
})

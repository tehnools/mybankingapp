import { afterEach, describe, expect, it, vi } from "vitest"
import { formatCurrencyNzd, getDashboardDateRangeStartIso } from "../chart"
import type { DashboardDateRange } from "../../types"

describe("formatCurrencyNzd: formats numeric amounts as NZD currency strings with a leading minus for negatives", () => {
  it("formats positive whole and decimal numbers in NZD", () => {
    expect(formatCurrencyNzd(1250)).toBe("$1,250.00")
    expect(formatCurrencyNzd(42.5)).toBe("$42.50")
  })

  it("formats zero as $0.00", () => {
    expect(formatCurrencyNzd(0)).toBe("$0.00")
  })

  it("formats negative amounts with a leading minus before the dollar sign", () => {
    expect(formatCurrencyNzd(-89.95)).toBe("-$89.95")
  })

  it("falls back to $0.00 when given non-finite numbers like NaN or Infinity", () => {
    expect(formatCurrencyNzd(Number.NaN)).toBe("$0.00")
    expect(formatCurrencyNzd(Number.POSITIVE_INFINITY)).toBe("$0.00")
    expect(formatCurrencyNzd(Number.NEGATIVE_INFINITY)).toBe("$0.00")
  })
})

describe("getDashboardDateRangeStartIso: converts a dashboard range preset into an ISO start timestamp or undefined for ALL", () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it("returns undefined for ALL so queries include the earliest synced transaction", () => {
    expect(getDashboardDateRangeStartIso("ALL")).toBeUndefined()
  })

  it("returns an ISO timestamp matching the requested lookback window for 1M, 3M, 6M, and 1Y", () => {
    const fixedNow = new Date("2026-12-03T00:00:00.000Z")
    vi.useFakeTimers()
    vi.setSystemTime(fixedNow)

    expect(getDashboardDateRangeStartIso("1M")).toBe(
      new Date(fixedNow.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString(),
    )
    expect(getDashboardDateRangeStartIso("3M")).toBe(
      new Date(fixedNow.getTime() - 90 * 24 * 60 * 60 * 1000).toISOString(),
    )
    expect(getDashboardDateRangeStartIso("6M")).toBe(
      new Date(fixedNow.getTime() - 180 * 24 * 60 * 60 * 1000).toISOString(),
    )
    expect(getDashboardDateRangeStartIso("1Y")).toBe(
      new Date(fixedNow.getTime() - 365 * 24 * 60 * 60 * 1000).toISOString(),
    )
  })

  it("falls back to undefined instead of throwing when given an invalid runtime range", () => {
    expect(getDashboardDateRangeStartIso("INVALID" as DashboardDateRange)).toBeUndefined()
  })
})

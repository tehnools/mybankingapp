import { afterEach, describe, expect, it, vi } from "vitest"
import {
  buildAccountsDonutSlices,
  buildCategorySpendingDonutSlices,
  buildLegendItemsFromSlices,
  DEFAULT_CHART_PALETTE,
  formatCurrencyNzd,
  getDashboardDateRangeStartIso,
  OTHER_CATEGORY_COLOR,
} from "../chart"
import type { BankAccount, BankConnection, CategorySpendingSummary, DashboardDateRange } from "../../types"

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

describe("buildAccountsDonutSlices: turns positive-balance bank accounts into sorted, brand-colored donut slices", () => {
  it("returns an empty array when accounts are empty or have no positive balances", () => {
    expect(buildAccountsDonutSlices([])).toEqual([])

    const nonPositiveAccounts: BankAccount[] = [
      {
        id: "acc_cc",
        name: "Credit Card",
        bank: "BNZ",
        accountNumber: "4111-****-1111",
        balance: -450,
        type: "credit",
      },
      {
        id: "acc_zero",
        name: "Empty Savings",
        bank: "ASB",
        accountNumber: "12-0000-0000000-00",
        balance: 0,
        type: "savings",
      },
    ]

    expect(buildAccountsDonutSlices(nonPositiveAccounts)).toEqual([])
  })

  it("sorts positive accounts descending, uses eyedropped or fallback bank colors, and differentiates same-bank accounts", () => {
    const accounts: BankAccount[] = [
      {
        id: "acc_chk",
        connectionId: "conn_bnz",
        name: "Everyday",
        bank: "BNZ",
        accountNumber: "02-0001-0000001-00",
        balance: 1000,
        type: "checking",
      },
      {
        id: "acc_sav",
        connectionId: "conn_bnz",
        name: "Rapid Save",
        bank: "BNZ",
        accountNumber: "02-0001-0000002-00",
        balance: 3000,
        type: "savings",
      },
      {
        id: "acc_anz",
        connectionId: "conn_anz",
        name: "Serious Saver",
        bank: "ANZ",
        accountNumber: "01-0001-0000003-00",
        balance: 6000,
        type: "savings",
      },
      {
        id: "acc_cc",
        connectionId: "conn_bnz",
        name: "Visa",
        bank: "BNZ",
        accountNumber: "4111-****-2222",
        balance: -200,
        type: "credit",
      },
    ]

    const connectionsMap: Record<string, BankConnection> = {
      conn_bnz: { id: "conn_bnz", name: "BNZ", primaryColor: "#0033A0" },
    }

    const slices = buildAccountsDonutSlices(accounts, connectionsMap)

    expect(slices).toHaveLength(3)
    expect(slices.map((s) => s.id)).toEqual(["acc_anz", "acc_sav", "acc_chk"])

    expect(slices[0]).toEqual({
      id: "acc_anz",
      label: "Serious Saver",
      value: 6000,
      color: "#007DBA",
      formattedValue: "$6,000.00",
      percentageText: "60%",
      subtitle: "ANZ • 01-0001-0000003-00",
    })

    expect(slices[1].color).toBe("#0033A0")
    expect(slices[1].percentageText).toBe("30%")
    expect(slices[2].color).toBe("#4D70BD")
    expect(slices[2].percentageText).toBe("10%")
  })

  it("assigns distinct tint and shade steps across 3+ accounts at the same dark bank", () => {
    const accounts: BankAccount[] = [
      { id: "bnz_1", connectionId: "conn_bnz", name: "Savings", bank: "BNZ", accountNumber: "01", balance: 4000, type: "savings" },
      { id: "bnz_2", connectionId: "conn_bnz", name: "Everyday", bank: "BNZ", accountNumber: "02", balance: 3000, type: "checking" },
      { id: "bnz_3", connectionId: "conn_bnz", name: "Bills", bank: "BNZ", accountNumber: "03", balance: 2000, type: "checking" },
      { id: "bnz_4", connectionId: "conn_bnz", name: "Tax", bank: "BNZ", accountNumber: "04", balance: 1000, type: "savings" },
    ]
    const connectionsMap: Record<string, BankConnection> = {
      conn_bnz: { id: "conn_bnz", name: "BNZ", primaryColor: "#0033A0" },
    }

    const slices = buildAccountsDonutSlices(accounts, connectionsMap)
    const uniqueColors = new Set(slices.map((s) => s.color))

    expect(slices).toHaveLength(4)
    expect(uniqueColors.size).toBe(4)
    expect(slices[0].color).toBe("#0033A0")
    expect(slices[1].color).toBe("#4D70BD")
    expect(slices[2].color).toBe("#8CA3D4")
  })

  it("falls back to DEFAULT_CHART_PALETTE when neither connection color nor known NZ bank matches", () => {
    const accounts: BankAccount[] = [
      {
        id: "acc_custom",
        name: "Cash Vault",
        bank: "Custom Credit Union",
        accountNumber: "99-0001-0000001-00",
        balance: 500,
        type: "savings",
      },
    ]

    const slices = buildAccountsDonutSlices(accounts)

    expect(slices).toHaveLength(1)
    expect(slices[0].color).toBe(DEFAULT_CHART_PALETTE[0])
    expect(slices[0].percentageText).toBe("100%")
  })
})

describe("buildCategorySpendingDonutSlices: aggregates spending categories and groups unsure or tail categories into Other", () => {
  it("returns an empty array when summaries are empty or all totals are zero or negative", () => {
    expect(buildCategorySpendingDonutSlices([])).toEqual([])
    expect(
      buildCategorySpendingDonutSlices([
        { category: "Groceries", totalAmount: 0, transactionCount: 0 },
        { category: "Refund", totalAmount: -25, transactionCount: 1 },
      ]),
    ).toEqual([])
  })

  it("merges unsure category labels and overflow tail categories into a single Other slice", () => {
    const summaries: CategorySpendingSummary[] = [
      { category: "Groceries", totalAmount: 400, transactionCount: 8 },
      { category: "Dining", totalAmount: 200, transactionCount: 5 },
      { category: "General", totalAmount: 100, transactionCount: 2 },
      { category: "Uncategorised", totalAmount: 50, transactionCount: 1 },
      { category: "Transport", totalAmount: 150, transactionCount: 4 },
      { category: "Utilities", totalAmount: 100, transactionCount: 2 },
    ]

    const slices = buildCategorySpendingDonutSlices(summaries, 2)

    expect(slices).toHaveLength(3)
    expect(slices[0]).toEqual({
      id: "Groceries",
      label: "Groceries",
      value: 400,
      color: DEFAULT_CHART_PALETTE[0],
      formattedValue: "$400.00",
      percentageText: "40%",
      subtitle: "8 transactions",
    })
    expect(slices[1].id).toBe("Dining")
    expect(slices[1].color).toBe(DEFAULT_CHART_PALETTE[1])
    expect(slices[1].percentageText).toBe("20%")
    expect(slices[2]).toEqual({
      id: "Other",
      label: "Other",
      value: 400,
      color: OTHER_CATEGORY_COLOR,
      formattedValue: "$400.00",
      percentageText: "40%",
      subtitle: "9 transactions",
    })
  })

  it("uses singular transaction label and one decimal place for slices under 10%", () => {
    const summaries: CategorySpendingSummary[] = [
      { category: "Rent", totalAmount: 950, transactionCount: 2 },
      { category: "Coffee", totalAmount: 50, transactionCount: 1 },
    ]

    const slices = buildCategorySpendingDonutSlices(summaries)

    expect(slices).toHaveLength(2)
    expect(slices[1].percentageText).toBe("5.0%")
    expect(slices[1].subtitle).toBe("1 transaction")
  })
})

describe("buildLegendItemsFromSlices: maps donut chart slices into color-coded legend items", () => {
  it("returns an empty array when given no slices", () => {
    expect(buildLegendItemsFromSlices([])).toEqual([])
  })

  it("maps slice properties to ChartLegendItem fields while preserving order and optional subtitle", () => {
    const slices = buildCategorySpendingDonutSlices([{ category: "Coffee", totalAmount: 25, transactionCount: 1 }])
    const legendItems = buildLegendItemsFromSlices([
      ...slices,
      {
        id: "acc_1",
        label: "Everyday",
        value: 100,
        color: "#0033A0",
        formattedValue: "$100.00",
        percentageText: "80%",
      },
    ])

    expect(legendItems).toEqual([
      {
        id: "Coffee",
        label: "Coffee",
        color: DEFAULT_CHART_PALETTE[0],
        valueText: "$25.00",
        percentageText: "100%",
        subtitle: "1 transaction",
      },
      {
        id: "acc_1",
        label: "Everyday",
        color: "#0033A0",
        valueText: "$100.00",
        percentageText: "80%",
        subtitle: undefined,
      },
    ])
  })
})

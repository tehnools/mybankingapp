import { afterEach, describe, expect, it, vi } from "vitest"
import {
  buildAccountsDonutSlices,
  buildCategorySpendingDonutSlices,
  buildCategorySpendingFromTransactions,
  buildLegendItemsFromSlices,
  buildSpendingOverview,
  buildTrendsOverview,
  DEFAULT_CHART_PALETTE,
  filterGroupedPayeesByKeyword,
  filterTransactionsForSpendingSlice,
  formatCurrencyNzd,
  getDashboardDateRangeStartIso,
  groupSpendingTransactionsByPayee,
  isSameBankOrInternalTransfer,
  normalizePayeeName,
  OTHER_CATEGORY_COLOR,
  paginateItems,
  resolveSpendingCategory,
} from "../chart"
import type { BankAccount, BankConnection, CategorySpendingSummary, DashboardDateRange, Transaction } from "../../types"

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

  it("returns a midnight-UTC ISO timestamp matching the requested lookback window for 1M, 3M, 6M, and 1Y", () => {
    const fixedNow = new Date("2026-12-03T14:25:30.500Z")
    vi.useFakeTimers()
    vi.setSystemTime(fixedNow)

    expect(getDashboardDateRangeStartIso("1M")).toBe("2026-11-03T00:00:00.000Z")
    expect(getDashboardDateRangeStartIso("3M")).toBe("2026-09-04T00:00:00.000Z")
    expect(getDashboardDateRangeStartIso("6M")).toBe("2026-06-06T00:00:00.000Z")
    expect(getDashboardDateRangeStartIso("1Y")).toBe("2025-12-03T00:00:00.000Z")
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
      {
        id: "bnz_1",
        connectionId: "conn_bnz",
        name: "Savings",
        bank: "BNZ",
        accountNumber: "01",
        balance: 4000,
        type: "savings",
      },
      {
        id: "bnz_2",
        connectionId: "conn_bnz",
        name: "Everyday",
        bank: "BNZ",
        accountNumber: "02",
        balance: 3000,
        type: "checking",
      },
      {
        id: "bnz_3",
        connectionId: "conn_bnz",
        name: "Bills",
        bank: "BNZ",
        accountNumber: "03",
        balance: 2000,
        type: "checking",
      },
      {
        id: "bnz_4",
        connectionId: "conn_bnz",
        name: "Tax",
        bank: "BNZ",
        accountNumber: "04",
        balance: 1000,
        type: "savings",
      },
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

describe("filterTransactionsForSpendingSlice: filters debit transactions for a selected spending category or the Other bucket", () => {
  const sampleTransactions: Transaction[] = [
    {
      id: "tx_1",
      accountId: "acc_1",
      amount: -85,
      description: "Woolworths",
      category: "Groceries",
      date: "2026-12-01T10:00:00.000Z",
      type: "debit",
    },
    {
      id: "tx_2",
      accountId: "acc_1",
      amount: 1500,
      description: "Salary",
      category: "Income",
      date: "2026-12-01T09:00:00.000Z",
      type: "credit",
    },
    {
      id: "tx_3",
      accountId: "acc_2",
      amount: -30,
      description: "Unknown POS",
      category: "General",
      date: "2026-11-30T15:00:00.000Z",
      type: "debit",
    },
    {
      id: "tx_4",
      accountId: "acc_2",
      amount: -45,
      description: "AT Hop",
      category: "Transport",
      date: "2026-11-29T12:00:00.000Z",
      type: "debit",
    },
  ]

  it("returns only debit transactions matching the selected primary category", () => {
    const result = filterTransactionsForSpendingSlice(sampleTransactions, "Groceries", ["Groceries", "Other"])

    expect(result.map((tx) => tx.id)).toEqual(["tx_1"])
  })

  it("returns unsure and overflow-category debits when Other is selected, excluding credits", () => {
    const result = filterTransactionsForSpendingSlice(sampleTransactions, "Other", ["Groceries", "Other"])

    expect(result.map((tx) => tx.id)).toEqual(["tx_3", "tx_4"])
  })
})

describe("isSameBankOrInternalTransfer & buildCategorySpendingFromTransactions: excludes internal same-bank transfers from spending totals", () => {
  const ownAccounts: BankAccount[] = [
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
      balance: 4000,
      type: "savings",
    },
  ]

  it("identifies mirrored same-bank debits/credits, own-account meta matches, and Transfer-categorized transfers", () => {
    const mirroredDebit: Transaction = {
      id: "tx_mirrored_out",
      accountId: "acc_chk",
      connectionId: "conn_bnz",
      amount: -500,
      description: "To Rapid Save",
      category: "Banking",
      date: "2026-12-02T10:00:00.000Z",
      type: "debit",
      rawType: "TRANSFER",
    }
    const mirroredCredit: Transaction = {
      id: "tx_mirrored_in",
      accountId: "acc_sav",
      connectionId: "conn_bnz",
      amount: 500,
      description: "From Everyday",
      category: "Banking",
      date: "2026-12-02T10:01:00.000Z",
      type: "credit",
      rawType: "TRANSFER",
    }
    const metaOwnAccountTransfer: Transaction = {
      id: "tx_meta_own",
      accountId: "acc_chk",
      connectionId: "conn_bnz",
      amount: -250,
      description: "Internal Transfer",
      category: "Savings",
      date: "2026-12-01T10:00:00.000Z",
      type: "debit",
      meta: { otherAccount: "02-0001-0000002-00" },
    }
    const externalRentTransfer: Transaction = {
      id: "tx_rent",
      accountId: "acc_chk",
      connectionId: "conn_bnz",
      amount: -650,
      description: "Rent to Landlord",
      category: "Housing",
      date: "2026-12-01T08:00:00.000Z",
      type: "debit",
      rawType: "TRANSFER",
      meta: { otherAccount: "01-9999-8888888-00" },
    }
    const groceryPurchase: Transaction = {
      id: "tx_groceries",
      accountId: "acc_chk",
      connectionId: "conn_bnz",
      amount: -95,
      description: "New World",
      category: "Groceries",
      date: "2026-12-01T14:00:00.000Z",
      type: "debit",
      rawType: "EFTPOS",
    }

    const all = [mirroredDebit, mirroredCredit, metaOwnAccountTransfer, externalRentTransfer, groceryPurchase]

    expect(isSameBankOrInternalTransfer(mirroredDebit, all, ownAccounts)).toBe(true)
    expect(isSameBankOrInternalTransfer(metaOwnAccountTransfer, all, ownAccounts)).toBe(true)
    expect(isSameBankOrInternalTransfer(externalRentTransfer, all, ownAccounts)).toBe(false)
    expect(isSameBankOrInternalTransfer(groceryPurchase, all, ownAccounts)).toBe(false)

    const summaries = buildCategorySpendingFromTransactions(all, ownAccounts)
    expect(summaries).toEqual([
      { category: "Rent & Housing", categoryGroup: "Rent & Housing", totalAmount: 650, transactionCount: 1 },
      { category: "Groceries", categoryGroup: "Groceries", totalAmount: 95, transactionCount: 1 },
    ])

    const filteredHousing = filterTransactionsForSpendingSlice(
      all,
      "Rent & Housing",
      ["Rent & Housing", "Groceries"],
      ownAccounts,
    )
    expect(filteredHousing.map((tx) => tx.id)).toEqual(["tx_rent"])
  })

  it("detects same-bank DEBIT transfers without meta.otherAccount when description contains another own account base digits", () => {
    const bnzDebitWithoutMetaOtherAccount: Transaction = {
      id: "tx_bnz_internal",
      accountId: "acc_chk",
      connectionId: "conn_bnz",
      amount: -10000,
      description: "TRANSFER TO SAVER 0000001 0000002",
      category: "Debit",
      date: "2026-11-06T02:04:39.000Z",
      type: "debit",
      rawType: "DEBIT",
      meta: {
        particulars: "ONLINE",
        code: "BNZ",
        reference: "SAVINGS",
      },
    }

    expect(
      isSameBankOrInternalTransfer(bnzDebitWithoutMetaOtherAccount, [bnzDebitWithoutMetaOtherAccount], ownAccounts),
    ).toBe(true)

    const termDepositDebit: Transaction = {
      id: "tx_td_internal",
      accountId: "acc_chk",
      connectionId: "conn_bnz",
      amount: -10000,
      description: "TERM DEPOSIT 0008111 1532222",
      category: "Debit",
      date: "2026-11-06T02:04:39.000Z",
      type: "debit",
      rawType: "DEBIT",
    }

    expect(isSameBankOrInternalTransfer(termDepositDebit, [termDepositDebit], ownAccounts)).toBe(true)

    const wiseTransfer: Transaction = {
      id: "tx_wise",
      accountId: "acc_chk",
      connectionId: "conn_bnz",
      amount: -300,
      description: "WISE NZ TRANSFER",
      category: "Payment",
      date: "2026-11-10T02:04:39.000Z",
      type: "debit",
    }
    const revolutTransfer: Transaction = {
      id: "tx_revolut",
      accountId: "acc_chk",
      connectionId: "conn_bnz",
      amount: -200,
      description: "REVOLUT TOPUP",
      category: "Payment",
      date: "2026-11-11T02:04:39.000Z",
      type: "debit",
    }

    expect(isSameBankOrInternalTransfer(wiseTransfer, [wiseTransfer], ownAccounts)).toBe(true)
    expect(isSameBankOrInternalTransfer(revolutTransfer, [revolutTransfer], ownAccounts)).toBe(true)
  })
})

describe("resolveSpendingCategory: classifies transactions into the 12 canonical spending categories", () => {
  const baseTx: Transaction = {
    id: "tx_base",
    accountId: "acc_1",
    amount: -50,
    description: "Generic Payment",
    category: "Standing Order",
    date: "2026-12-01T10:00:00.000Z",
    type: "debit",
    rawType: "STANDING ORDER",
  }

  it("maps Akahu NZFCC categories and personal_finance groups into canonical categories", () => {
    expect(
      resolveSpendingCategory({
        ...baseTx,
        category: "Supermarkets and grocery stores",
        categoryGroup: "Food",
      }),
    ).toBe("Groceries")

    expect(
      resolveSpendingCategory({
        ...baseTx,
        category: "Cafes and restaurants",
        categoryGroup: "Food",
      }),
    ).toBe("Dining & Takeaway")

    expect(
      resolveSpendingCategory({
        ...baseTx,
        category: "Uncategorised",
        categoryGroup: "Lifestyle",
      }),
    ).toBe("Subscriptions & Entertainment")
  })

  it("ignores raw bank fallback categories and matches NZ keywords across description and meta fields", () => {
    expect(
      resolveSpendingCategory({
        ...baseTx,
        description: "AP 01-0123 J SMITH",
        category: "Standing Order",
        meta: { particulars: "RENT", reference: "WK 42" },
      }),
    ).toBe("Rent & Housing")

    expect(
      resolveSpendingCategory({
        ...baseTx,
        description: "MERCURY ENERGY LTD",
        category: "Direct Debit",
      }),
    ).toBe("Bills & Utilities")

    expect(
      resolveSpendingCategory({
        ...baseTx,
        description: "SPOTIFY",
        category: "Payment",
      }),
    ).toBe("Subscriptions & Entertainment")
  })

  it("uses word-boundary matching to avoid false positives and distinguish Uber Eats from Uber", () => {
    expect(
      resolveSpendingCategory({
        ...baseTx,
        description: "Current Affairs Vegas Trip",
        category: "Payment",
      }),
    ).toBe("Other")

    expect(
      resolveSpendingCategory({
        ...baseTx,
        description: "UBER EATS HELP.UBER.COM",
        category: "Payment",
      }),
    ).toBe("Dining & Takeaway")

    expect(
      resolveSpendingCategory({
        ...baseTx,
        description: "UBER TRIP",
        category: "Payment",
      }),
    ).toBe("Transport")
  })

  it("classifies Air New Zealand and Jetstar as Travel even when Akahu category/group mentions Transport", () => {
    expect(
      resolveSpendingCategory({
        ...baseTx,
        description: "AIR NEW ZEALAND",
        category: "Air transport",
        categoryGroup: "Transport",
      }),
    ).toBe("Travel")

    expect(
      resolveSpendingCategory({
        ...baseTx,
        description: "JETSTAR AIRWAYS",
        category: "Uncategorised",
        categoryGroup: "Transport",
      }),
    ).toBe("Travel")

    expect(
      resolveSpendingCategory({
        ...baseTx,
        description: "HOUSE OF TRAVEL NZ",
        category: "Payment",
      }),
    ).toBe("Travel")

    expect(
      resolveSpendingCategory({
        ...baseTx,
        description: "SOUTHERN CROSS HEALTH",
        category: "Direct Debit",
      }),
    ).toBe("Bills & Utilities")

    expect(
      resolveSpendingCategory({
        ...baseTx,
        description: "AUCKLAND TRANSPORT",
        category: "Payment",
      }),
    ).toBe("Transport")

    expect(
      resolveSpendingCategory({
        ...baseTx,
        description: "AFTERPAY NZ",
        category: "Direct Debit",
      }),
    ).toBe("Shopping")

    expect(
      resolveSpendingCategory({
        ...baseTx,
        description: "CITYFITNESS GROUP",
        category: "Direct Debit",
      }),
    ).toBe("Health & Personal Care")

    expect(
      resolveSpendingCategory({
        ...baseTx,
        description: "AUCKLAND PSYCHOLOGY CLINIC",
        category: "Payment",
      }),
    ).toBe("Health & Personal Care")

    expect(
      resolveSpendingCategory({
        ...baseTx,
        description: "TENANCY SERVICES BOND",
        category: "Payment",
      }),
    ).toBe("Rent & Housing")

    expect(
      resolveSpendingCategory({
        ...baseTx,
        description: "GOOD GEORGE BREWING",
        category: "Payment",
      }),
    ).toBe("Dining & Takeaway")

    expect(
      resolveSpendingCategory({
        ...baseTx,
        description: "YOGI MART AUCKLAND",
        category: "Payment",
      }),
    ).toBe("Groceries")

    expect(
      resolveSpendingCategory({
        ...baseTx,
        description: "FRESHMART NZ",
        category: "Payment",
      }),
    ).toBe("Groceries")

    expect(
      resolveSpendingCategory({
        ...baseTx,
        description: "KMART SYLVIA PARK",
        category: "Payment",
      }),
    ).toBe("Shopping")

    expect(
      resolveSpendingCategory({
        ...baseTx,
        description: "JOES DELI CAFE",
        category: "Supermarkets and grocery stores",
      }),
    ).toBe("Dining & Takeaway")

    expect(
      resolveSpendingCategory({
        ...baseTx,
        description: "ESPRESSO CARWASH",
        category: "Payment",
      }),
    ).toBe("Transport")

    expect(
      resolveSpendingCategory({
        ...baseTx,
        description: "HEALTH2000 AUCKLAND",
        category: "Payment",
      }),
    ).toBe("Health & Personal Care")

    expect(
      resolveSpendingCategory({
        ...baseTx,
        description: "MYHEALTHCLINIC",
        category: "Payment",
      }),
    ).toBe("Health & Personal Care")

    expect(
      resolveSpendingCategory({
        ...baseTx,
        description: "AUNTHI ANNES NZ",
        category: "Payment",
      }),
    ).toBe("Dining & Takeaway")

    expect(
      resolveSpendingCategory({
        ...baseTx,
        description: "The Chancery Car Par",
        category: "Payment",
      }),
    ).toBe("Transport")

    expect(
      resolveSpendingCategory({
        ...baseTx,
        description: "GOOGLE*ONE",
        category: "Payment",
      }),
    ).toBe("Subscriptions & Entertainment")

    expect(
      resolveSpendingCategory({
        ...baseTx,
        description: "CRUNCHYROLL MEMBERSHIP",
        category: "Payment",
      }),
    ).toBe("Subscriptions & Entertainment")

    expect(
      resolveSpendingCategory({
        ...baseTx,
        description: "STACKS AUCKLAND",
        category: "Payment",
      }),
    ).toBe("Groceries")

    expect(
      resolveSpendingCategory({
        ...baseTx,
        description: "DAILYBREAD",
        category: "Bakery",
      }),
    ).toBe("Dining & Takeaway")

    expect(
      resolveSpendingCategory({
        ...baseTx,
        description: "POKE POKE AUCKLAND",
        category: "Payment",
      }),
    ).toBe("Dining & Takeaway")

    expect(
      resolveSpendingCategory({
        ...baseTx,
        description: "PLAUD AI",
        category: "Payment",
      }),
    ).toBe("Subscriptions & Entertainment")

    expect(
      resolveSpendingCategory({
        ...baseTx,
        description: "SITEGROUND HOSTING",
        category: "Payment",
      }),
    ).toBe("Subscriptions & Entertainment")

    expect(
      resolveSpendingCategory({
        ...baseTx,
        description: "IPPUDO AUCKLAND",
        category: "Payment",
      }),
    ).toBe("Dining & Takeaway")

    expect(
      resolveSpendingCategory({
        ...baseTx,
        description: "TEXAS CHICKEN HENDERSON",
        category: "Payment",
      }),
    ).toBe("Dining & Takeaway")

    expect(
      resolveSpendingCategory({
        ...baseTx,
        description: "TEXAS CHICKEN HENDERSON",
        category: "Payment",
      }),
    ).toBe("Dining & Takeaway")

    expect(
      resolveSpendingCategory({
        ...baseTx,
        description: "IPPUDO AUCKLAND",
        category: "Payment",
      }),
    ).toBe("Dining & Takeaway")
  })
})

describe("normalizePayeeName & groupSpendingTransactionsByPayee: merges same-name and same-account transactions", () => {
  it("normalizes uppercase bank descriptions and strips prefixes and trailing store numbers", () => {
    const tx: Transaction = {
      id: "tx_1",
      accountId: "acc_1",
      amount: -45,
      description: "EFTPOS WOOLWORTHS 1234",
      category: "Groceries",
      date: "2026-12-01T10:00:00.000Z",
      type: "debit",
    }

    expect(normalizePayeeName(tx)).toBe("Woolworths")
  })

  it("strips CURRENCY<amount> suffixes like NZD5360 and nZD1899 so same-payee entries group together", () => {
    const txs: Transaction[] = [
      {
        id: "tx_c1",
        accountId: "acc_1",
        amount: -53.6,
        description: "ACME STORE NZD5360",
        category: "Shopping",
        date: "2026-12-01T10:00:00.000Z",
        type: "debit",
      },
      {
        id: "tx_c2",
        accountId: "acc_1",
        amount: -18.99,
        description: "ACME STORE_nZD1899",
        category: "Shopping",
        date: "2026-12-03T10:00:00.000Z",
        type: "debit",
      },
    ]

    const grouped = groupSpendingTransactionsByPayee(txs)
    expect(grouped).toEqual([
      {
        key: "name:acme store",
        displayName: "Acme Store",
        totalAmount: 72.59,
        transactionCount: 2,
        latestDate: "2026-12-03T10:00:00.000Z",
        resolvedCategory: "Shopping",
        accountNames: [],
      },
    ])
  })

  it("groups same-name merchants and same-otherAccount transfers and sorts by total descending", () => {
    const txs: Transaction[] = [
      {
        id: "tx_w1",
        accountId: "acc_1",
        amount: -60,
        description: "WOOLWORTHS 1234",
        merchantName: "Woolworths",
        category: "Groceries",
        date: "2026-12-01T10:00:00.000Z",
        type: "debit",
      },
      {
        id: "tx_w2",
        accountId: "acc_1",
        amount: -40,
        description: "EFTPOS WOOLWORTHS 5678",
        category: "Groceries",
        date: "2026-12-03T10:00:00.000Z",
        type: "debit",
      },
      {
        id: "tx_r1",
        accountId: "acc_1",
        amount: -500,
        description: "AP Rent Wk 1",
        category: "Standing Order",
        date: "2026-11-24T08:00:00.000Z",
        type: "debit",
        meta: { otherAccount: "01-9999-8888888-00" },
      },
      {
        id: "tx_r2",
        accountId: "acc_1",
        amount: -500,
        description: "AP Rent Wk 2",
        category: "Standing Order",
        date: "2026-12-01T08:00:00.000Z",
        type: "debit",
        meta: { otherAccount: "01-9999-8888888-00" },
      },
    ]

    const accountNames = new Map<string, string>([["acc_1", "Everyday"]])
    const grouped = groupSpendingTransactionsByPayee(txs, accountNames)

    expect(grouped).toEqual([
      {
        key: "acct:019999888888800",
        displayName: "Rent Wk 1",
        totalAmount: 1000,
        transactionCount: 2,
        latestDate: "2026-12-01T08:00:00.000Z",
        resolvedCategory: "Rent & Housing",
        accountNames: ["Everyday"],
      },
      {
        key: "name:woolworths",
        displayName: "Woolworths",
        totalAmount: 100,
        transactionCount: 2,
        latestDate: "2026-12-03T10:00:00.000Z",
        resolvedCategory: "Groceries",
        accountNames: ["Everyday"],
      },
    ])
  })

  it("groups organisation variants like Air New Zealand / Air NZ and Countdown / Woolworths as one entry", () => {
    const txs: Transaction[] = [
      {
        id: "tx_air1",
        accountId: "acc_1",
        amount: -240,
        description: "AIR NEW ZEALAND 0800",
        category: "Travel",
        date: "2026-12-01T10:00:00.000Z",
        type: "debit",
      },
      {
        id: "tx_air2",
        accountId: "acc_1",
        amount: -180,
        description: "AIR NZ ONLINE",
        category: "Travel",
        date: "2026-12-02T10:00:00.000Z",
        type: "debit",
      },
      {
        id: "tx_cd",
        accountId: "acc_1",
        amount: -55,
        description: "COUNTDOWN AUCKLAND",
        category: "Groceries",
        date: "2026-12-01T12:00:00.000Z",
        type: "debit",
      },
      {
        id: "tx_ww",
        accountId: "acc_1",
        amount: -45,
        description: "WOOLWORTHS METRO",
        category: "Groceries",
        date: "2026-12-03T12:00:00.000Z",
        type: "debit",
      },
    ]

    const grouped = groupSpendingTransactionsByPayee(txs)
    expect(grouped).toEqual([
      {
        key: "name:air new zealand",
        displayName: "Air New Zealand",
        totalAmount: 420,
        transactionCount: 2,
        latestDate: "2026-12-02T10:00:00.000Z",
        resolvedCategory: "Travel",
        accountNames: [],
      },
      {
        key: "name:woolworths",
        displayName: "Woolworths",
        totalAmount: 100,
        transactionCount: 2,
        latestDate: "2026-12-03T12:00:00.000Z",
        resolvedCategory: "Groceries",
        accountNames: [],
      },
    ])
  })
})

describe("filterGroupedPayeesByKeyword & paginateItems: filters payees by keyword and paginates results", () => {
  it("filters grouped payees case-insensitively across displayName, category, and accountNames", () => {
    const payees = [
      {
        key: "name:air new zealand",
        displayName: "Air New Zealand",
        totalAmount: 420,
        transactionCount: 2,
        latestDate: "2026-12-02T10:00:00.000Z",
        resolvedCategory: "Travel" as const,
        accountNames: ["Everyday"],
      },
      {
        key: "name:woolworths",
        displayName: "Woolworths",
        totalAmount: 100,
        transactionCount: 2,
        latestDate: "2026-12-03T12:00:00.000Z",
        resolvedCategory: "Groceries" as const,
        accountNames: ["Credit Card"],
      },
    ]

    expect(filterGroupedPayeesByKeyword(payees, "air").map((p) => p.displayName)).toEqual(["Air New Zealand"])
    expect(filterGroupedPayeesByKeyword(payees, "credit").map((p) => p.displayName)).toEqual(["Woolworths"])
    expect(filterGroupedPayeesByKeyword(payees, "  ")).toHaveLength(2)
  })

  it("paginates items and clamps out-of-bounds page numbers", () => {
    const items = ["a", "b", "c", "d", "e"]

    expect(paginateItems(items, 1, 2)).toEqual({
      items: ["a", "b"],
      currentPage: 1,
      totalPages: 3,
      totalItems: 5,
    })
    expect(paginateItems(items, 3, 2)).toEqual({
      items: ["e"],
      currentPage: 3,
      totalPages: 3,
      totalItems: 5,
    })
    expect(paginateItems(items, 99, 2)).toEqual({
      items: ["e"],
      currentPage: 3,
      totalPages: 3,
      totalItems: 5,
    })
  })
})

describe("buildSpendingOverview: pre-computes slices, legend items, totals, and grouped payees per slice in a single pass", () => {
  it("excludes internal transfers and populates slices, legendItems, totalSpending, and payeesBySliceId", () => {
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
        name: "Savings",
        bank: "BNZ",
        accountNumber: "02-0001-0000002-00",
        balance: 5000,
        type: "savings",
      },
    ]

    const txs: Transaction[] = [
      {
        id: "tx_1",
        accountId: "acc_chk",
        connectionId: "conn_bnz",
        amount: -80,
        description: "WOOLWORTHS 1234",
        category: "Supermarkets and grocery stores",
        date: "2026-12-01T10:00:00.000Z",
        type: "debit",
      },
      {
        id: "tx_2",
        accountId: "acc_chk",
        connectionId: "conn_bnz",
        amount: -20,
        description: "EFTPOS WOOLWORTHS 5678",
        category: "Supermarkets and grocery stores",
        date: "2026-12-03T10:00:00.000Z",
        type: "debit",
      },
      {
        id: "tx_3",
        accountId: "acc_chk",
        connectionId: "conn_bnz",
        amount: -500,
        description: "Internal Transfer",
        category: "Transfer",
        date: "2026-12-02T10:00:00.000Z",
        type: "debit",
        rawType: "TRANSFER",
      },
    ]

    const overview = buildSpendingOverview(txs, accounts)
    expect(overview.totalSpending).toBe(100)
    expect(overview.slices).toHaveLength(1)
    expect(overview.slices[0].id).toBe("Groceries")
    expect(overview.legendItems).toHaveLength(1)
    expect(overview.payeesBySliceId.Groceries).toEqual([
      {
        key: "name:woolworths",
        displayName: "Woolworths",
        totalAmount: 100,
        transactionCount: 2,
        latestDate: "2026-12-03T10:00:00.000Z",
        resolvedCategory: "Groceries",
        accountNames: ["Everyday"],
      },
    ])
  })
})

describe("buildTrendsOverview: computes Net Worth, Net Gain, and Savings trends with transfer exclusion", () => {
  const accounts: BankAccount[] = [
    {
      id: "acc_chk",
      connectionId: "conn_bnz",
      name: "Everyday",
      bank: "BNZ",
      accountNumber: "02-0001-0000001-00",
      balance: 2000,
      type: "checking",
    },
    {
      id: "acc_sav",
      connectionId: "conn_bnz",
      name: "Savings",
      bank: "BNZ",
      accountNumber: "02-0001-0000002-00",
      balance: 5000,
      type: "savings",
    },
  ]

  it("buckets ALL into monthly periods, excludes internal transfers from Net Gain, and walks Net Worth & Savings backwards", () => {
    const txs: Transaction[] = [
      {
        id: "tx_nov_salary",
        accountId: "acc_chk",
        connectionId: "conn_bnz",
        amount: 3000,
        description: "SALARY NOV",
        category: "Income",
        date: "2026-11-10T10:00:00.000Z",
        type: "credit",
      },
      {
        id: "tx_nov_spend",
        accountId: "acc_chk",
        connectionId: "conn_bnz",
        amount: -1000,
        description: "WOOLWORTHS",
        category: "Groceries",
        date: "2026-11-15T10:00:00.000Z",
        type: "debit",
      },
      {
        id: "tx_nov_xfer_out",
        accountId: "acc_chk",
        connectionId: "conn_bnz",
        amount: -500,
        description: "To Savings",
        category: "Transfer",
        date: "2026-11-16T10:00:00.000Z",
        type: "debit",
        rawType: "TRANSFER",
      },
      {
        id: "tx_nov_xfer_in",
        accountId: "acc_sav",
        connectionId: "conn_bnz",
        amount: 500,
        description: "From Everyday",
        category: "Transfer",
        date: "2026-11-16T10:01:00.000Z",
        type: "credit",
        rawType: "TRANSFER",
      },
      {
        id: "tx_dec_spend",
        accountId: "acc_chk",
        connectionId: "conn_bnz",
        amount: -400,
        description: "NEW WORLD",
        category: "Groceries",
        date: "2026-12-05T10:00:00.000Z",
        type: "debit",
      },
    ]

    const trends = buildTrendsOverview(txs, accounts, "ALL")

    expect(trends.currentNetWorth).toBe(7000)
    expect(trends.currentSavings).toBe(5000)
    expect(trends.totalIncome).toBe(3000)
    expect(trends.totalSpending).toBe(1400)
    expect(trends.netGainTotal).toBe(1600)
    expect(trends.savingsRatePct).toBeCloseTo((1600 / 3000) * 100, 5)

    expect(trends.netGainSeries[0].points).toEqual([
      { x: 0, label: "Nov '26", value: 2000 },
      { x: 1, label: "Dec '26", value: -400 },
    ])
    expect(trends.netWorthSeries[0].points).toEqual([
      { x: 0, label: "Nov '26", value: 7400 },
      { x: 1, label: "Dec '26", value: 7000 },
    ])
    expect(trends.savingsSeries[0].points).toEqual([
      { x: 0, label: "Nov '26", value: 5000 },
      { x: 1, label: "Dec '26", value: 5000 },
    ])
  })

  it("uses daily buckets for 1M, weekly buckets for 3M, and returns 0% savings rate when income is zero", () => {
    const txs: Transaction[] = [
      {
        id: "tx_d1",
        accountId: "acc_chk",
        amount: -50,
        description: "CAFE",
        category: "Dining",
        date: "2026-12-01T10:00:00.000Z",
        type: "debit",
      },
      {
        id: "tx_d2",
        accountId: "acc_chk",
        amount: -30,
        description: "BUS",
        category: "Transport",
        date: "2026-12-08T10:00:00.000Z",
        type: "debit",
      },
    ]

    const daily = buildTrendsOverview(txs, accounts, "1M")
    expect(daily.netGainSeries[0].points.map((p) => p.label)).toEqual(["1 Dec", "8 Dec"])
    expect(daily.savingsRatePct).toBe(0)

    const weekly = buildTrendsOverview(txs, accounts, "3M")
    expect(weekly.netGainSeries[0].points.map((p) => p.label)).toEqual(["30 Nov", "7 Dec"])
  })
})

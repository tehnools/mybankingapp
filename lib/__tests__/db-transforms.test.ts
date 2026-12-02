import { describe, expect, it } from "vitest"
import {
  BankAccountDbRowTransformSchema,
  CategorySpendingSummaryDbRowTransformSchema,
  parseValidRows,
} from "../../types"

describe("CategorySpendingSummaryDbRowTransformSchema: transforms SQLite aggregate spending rows into CategorySpendingSummary objects", () => {
  it("transforms snake_case aggregate rows and converts null category_group to undefined", () => {
    const result = CategorySpendingSummaryDbRowTransformSchema.parse({
      category: "Groceries",
      category_group: null,
      total_amount: 312.45,
      transaction_count: 7,
    })

    expect(result).toEqual({
      category: "Groceries",
      categoryGroup: undefined,
      totalAmount: 312.45,
      transactionCount: 7,
    })
  })
})

describe("parseValidRows: validates and transforms database rows per-row while skipping corrupt entries", () => {
  it("returns empty array when given empty rows", () => {
    expect(parseValidRows([], CategorySpendingSummaryDbRowTransformSchema)).toEqual([])
  })

  it("skips corrupt rows without failing valid rows in the same result set", () => {
    const mixedRows: unknown[] = [
      {
        id: "acc_valid",
        connection_id: "conn_bnz",
        name: "Everyday",
        bank: "BNZ",
        account_number: "02-0001-0000001-00",
        balance: 500,
        available_balance: 500,
        type: "CHECKING",
        status: "ACTIVE",
        last_refreshed: null,
        updated_at: 1700000000000,
      },
      {
        id: "acc_corrupt",
        name: 12345,
        balance: "not-a-number",
      },
    ]

    const result = parseValidRows(mixedRows, BankAccountDbRowTransformSchema)

    expect(result).toHaveLength(1)
    expect(result[0].id).toBe("acc_valid")
    expect(result[0].type).toBe("checking")
  })
})

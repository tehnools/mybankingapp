import { getFallbackBankColor } from "./bank-colors"
import { CHART_PALETTE, OTHER_CATEGORY_COLOR } from "./chart-palette"
import {
  DashboardDateRangeSchema,
  type BankAccount,
  type BankConnection,
  type CategorySpendingSummary,
  type ChartLegendItem,
  type DashboardDateRange,
  type DonutChartSlice,
  type GroupedSpendingPayee,
  type LineChartPoint,
  type LineChartSeries,
  type SpendingCategory,
  type SpendingOverview,
  type Transaction,
  type TrendsOverview,
} from "../types"

export const DEFAULT_CHART_PALETTE: ReadonlyArray<string> = CHART_PALETTE
export { OTHER_CATEGORY_COLOR }

const UNSURE_CATEGORY_NAMES = new Set<string>([
  "",
  "general",
  "uncategorized",
  "uncategorised",
  "unknown",
  "other",
  "standing order",
  "direct debit",
  "direct credit",
  "payment",
  "transfer",
  "eftpos",
  "debit",
  "credit",
  "credit card",
  "atm",
  "loan",
])

const RANGE_DAYS_MAP: Record<Exclude<DashboardDateRange, "ALL">, number> = {
  "1Y": 365,
  "6M": 180,
  "3M": 90,
  "1M": 30,
}

export const formatCurrencyNzd = (amount: number): string => {
  if (!Number.isFinite(amount)) {
    return "$0.00"
  }
  const isNegative = amount < 0
  const formatted = Math.abs(amount).toLocaleString("en-NZ", {
    style: "currency",
    currency: "NZD",
  })
  return isNegative ? `-${formatted}` : formatted
}

export const getDashboardDateRangeStartIso = (range: DashboardDateRange): string | undefined => {
  const parsed = DashboardDateRangeSchema.safeParse(range)
  if (!parsed.success || parsed.data === "ALL") {
    return undefined
  }
  const days = RANGE_DAYS_MAP[parsed.data]
  const target = new Date(Date.now() - days * 24 * 60 * 60 * 1000)
  target.setUTCHours(0, 0, 0, 0)
  return target.toISOString()
}

const blendHexColor = (hex: string, targetHex: string, ratio: number): string => {
  const cleanSource = hex.replace("#", "")
  const cleanTarget = targetHex.replace("#", "")
  if (cleanSource.length !== 6 || cleanTarget.length !== 6) return hex

  const channels = [0, 2, 4].map((offset: number): string => {
    const sourceChannel = parseInt(cleanSource.slice(offset, offset + 2), 16)
    const targetChannel = parseInt(cleanTarget.slice(offset, offset + 2), 16)
    const blended = Math.max(0, Math.min(255, Math.round(sourceChannel + (targetChannel - sourceChannel) * ratio)))
    return blended.toString(16).padStart(2, "0")
  })
  return `#${channels.join("")}`.toUpperCase()
}

const SAME_BANK_SHADE_STEPS: ReadonlyArray<{ target: string; ratio: number }> = [
  { target: "#FFFFFF", ratio: 0.3 },
  { target: "#FFFFFF", ratio: 0.55 },
  { target: "#1C1917", ratio: 0.32 },
  { target: "#FFFFFF", ratio: 0.72 },
]

const resolveAccountSliceColor = (
  account: BankAccount,
  connectionsMap: Record<string, BankConnection>,
  bankOccurrenceIndex: number,
  fallbackIndex: number,
): string => {
  const conn = account.connectionId ? connectionsMap[account.connectionId] : undefined
  const baseColor =
    conn?.primaryColor ||
    getFallbackBankColor(account.bank) ||
    DEFAULT_CHART_PALETTE[fallbackIndex % DEFAULT_CHART_PALETTE.length]

  if (bankOccurrenceIndex === 0) {
    return baseColor
  }
  const step = SAME_BANK_SHADE_STEPS[(bankOccurrenceIndex - 1) % SAME_BANK_SHADE_STEPS.length]
  return blendHexColor(baseColor, step.target, step.ratio)
}

export const buildAccountsDonutSlices = (
  accounts: BankAccount[],
  connectionsMap: Record<string, BankConnection> = {},
): DonutChartSlice[] => {
  const positiveAccounts = accounts
    .filter((account: BankAccount): boolean => account.balance > 0)
    .sort((a: BankAccount, b: BankAccount): number => b.balance - a.balance)

  const totalPositiveBalance = positiveAccounts.reduce(
    (sum: number, account: BankAccount): number => sum + account.balance,
    0,
  )

  if (totalPositiveBalance <= 0) {
    return []
  }

  const bankCounts = new Map<string, number>()

  return positiveAccounts.map((account: BankAccount, index: number): DonutChartSlice => {
    const bankKey = account.connectionId || account.bank
    const occurrence = bankCounts.get(bankKey) ?? 0
    bankCounts.set(bankKey, occurrence + 1)

    const pct = (account.balance / totalPositiveBalance) * 100
    return {
      id: account.id,
      label: account.name,
      value: account.balance,
      color: resolveAccountSliceColor(account, connectionsMap, occurrence, index),
      formattedValue: formatCurrencyNzd(account.balance),
      percentageText: `${pct.toFixed(pct >= 10 ? 0 : 1)}%`,
      subtitle: `${account.bank} • ${account.accountNumber}`,
    }
  })
}

export const buildCategorySpendingDonutSlices = (
  summaries: CategorySpendingSummary[],
  maxPrimarySlices = 11,
): DonutChartSlice[] => {
  const knownBuckets = new Map<string, { totalAmount: number; transactionCount: number }>()
  let otherAmount = 0
  let otherCount = 0

  for (const summary of summaries) {
    if (summary.totalAmount <= 0) continue
    const normalizedKey = summary.category.trim().toLowerCase()
    if (UNSURE_CATEGORY_NAMES.has(normalizedKey)) {
      otherAmount += summary.totalAmount
      otherCount += summary.transactionCount
      continue
    }

    const existing = knownBuckets.get(summary.category)
    if (existing) {
      existing.totalAmount += summary.totalAmount
      existing.transactionCount += summary.transactionCount
    } else {
      knownBuckets.set(summary.category, {
        totalAmount: summary.totalAmount,
        transactionCount: summary.transactionCount,
      })
    }
  }

  const sortedKnown = Array.from(knownBuckets.entries()).sort((a, b): number => b[1].totalAmount - a[1].totalAmount)

  const primary = sortedKnown.slice(0, maxPrimarySlices)
  const overflow = sortedKnown.slice(maxPrimarySlices)

  for (const [, bucket] of overflow) {
    otherAmount += bucket.totalAmount
    otherCount += bucket.transactionCount
  }

  const totalSpending = primary.reduce((sum: number, [, bucket]): number => sum + bucket.totalAmount, 0) + otherAmount

  if (totalSpending <= 0) {
    return []
  }

  const slices: DonutChartSlice[] = primary.map(([category, bucket], index: number): DonutChartSlice => {
    const pct = (bucket.totalAmount / totalSpending) * 100
    return {
      id: category,
      label: category,
      value: bucket.totalAmount,
      color: DEFAULT_CHART_PALETTE[index % DEFAULT_CHART_PALETTE.length],
      formattedValue: formatCurrencyNzd(bucket.totalAmount),
      percentageText: `${pct.toFixed(pct >= 10 ? 0 : 1)}%`,
      subtitle: `${bucket.transactionCount} ${bucket.transactionCount === 1 ? "transaction" : "transactions"}`,
    }
  })

  if (otherAmount > 0) {
    const pct = (otherAmount / totalSpending) * 100
    slices.push({
      id: "Other",
      label: "Other",
      value: otherAmount,
      color: OTHER_CATEGORY_COLOR,
      formattedValue: formatCurrencyNzd(otherAmount),
      percentageText: `${pct.toFixed(pct >= 10 ? 0 : 1)}%`,
      subtitle: `${otherCount} ${otherCount === 1 ? "transaction" : "transactions"}`,
    })
  }

  return slices
}

export const buildLegendItemsFromSlices = (slices: DonutChartSlice[]): ChartLegendItem[] =>
  slices.map((slice: DonutChartSlice): ChartLegendItem => ({
    id: slice.id,
    label: slice.label,
    color: slice.color,
    valueText: slice.formattedValue,
    percentageText: slice.percentageText,
    subtitle: slice.subtitle,
  }))

const normalizeAccountDigits = (accountNumber?: string): string => (accountNumber || "").replace(/[^0-9]/g, "")

const TWO_DAYS_MS = 2 * 24 * 60 * 60 * 1000

interface IndexedAmountEntry {
  id: string
  accountId: string
  timeMs: number
  datePrefix: string
}

interface InternalTransferIndex {
  ownAccountIdsByDigits: Map<string, Set<string>>
  ownAccountIdsByBaseDigits: Map<string, Set<string>>
  creditsByBankAndAmount: Map<string, IndexedAmountEntry[]>
  debitsByBankAndAmount: Map<string, IndexedAmountEntry[]>
}

const addAccountIndexEntry = (map: Map<string, Set<string>>, key: string, accountId: string): void => {
  if (key.length < 6) return
  const existing = map.get(key)
  if (existing) {
    existing.add(accountId)
  } else {
    map.set(key, new Set<string>([accountId]))
  }
}

const matchesAnotherOwnAccount = (map: Map<string, Set<string>>, key: string, sourceAccountId: string): boolean => {
  const matchingAccounts = map.get(key)
  return Boolean(matchingAccounts && (matchingAccounts.size > 1 || !matchingAccounts.has(sourceAccountId)))
}

const pushIndexedEntry = (map: Map<string, IndexedAmountEntry[]>, key: string, entry: IndexedAmountEntry): void => {
  const existing = map.get(key)
  if (existing) {
    existing.push(entry)
  } else {
    map.set(key, [entry])
  }
}

const buildInternalTransferIndex = (
  transactions: Transaction[],
  ownAccounts: BankAccount[] = [],
): InternalTransferIndex => {
  const ownAccountIdsByDigits = new Map<string, Set<string>>()
  const ownAccountIdsByBaseDigits = new Map<string, Set<string>>()

  for (const acc of ownAccounts) {
    const digits = normalizeAccountDigits(acc.accountNumber)
    addAccountIndexEntry(ownAccountIdsByDigits, digits, acc.id)

    const segments = acc.accountNumber.split(/[^0-9]+/).filter(Boolean)
    const accountBase = segments.length >= 3 ? segments[2] : ""
    if (accountBase.length >= 6) {
      addAccountIndexEntry(ownAccountIdsByBaseDigits, accountBase, acc.id)
      addAccountIndexEntry(ownAccountIdsByBaseDigits, accountBase.replace(/^0+/, ""), acc.id)
    }
  }

  const creditsByBankAndAmount = new Map<string, IndexedAmountEntry[]>()
  const debitsByBankAndAmount = new Map<string, IndexedAmountEntry[]>()
  for (const tx of transactions) {
    if (tx.amount === 0 || !tx.connectionId) continue
    const absAmount = Math.abs(tx.amount)
    const key = `${tx.connectionId}:${absAmount}`
    const entry: IndexedAmountEntry = {
      id: tx.id,
      accountId: tx.accountId,
      timeMs: new Date(tx.date).getTime(),
      datePrefix: tx.date.slice(0, 10),
    }
    if (tx.amount > 0) {
      pushIndexedEntry(creditsByBankAndAmount, key, entry)
    } else {
      pushIndexedEntry(debitsByBankAndAmount, key, entry)
    }
  }

  return { ownAccountIdsByDigits, ownAccountIdsByBaseDigits, creditsByBankAndAmount, debitsByBankAndAmount }
}

const isInternalTransferTransaction = (tx: Transaction, index: InternalTransferIndex): boolean => {
  if (tx.amount === 0) return false

  const rawType = (tx.rawType || "").toUpperCase()
  const normalizedCategory = tx.category.trim().toLowerCase()
  if (rawType === "TRANSFER" && (normalizedCategory === "transfer" || normalizedCategory === "transfers")) {
    return true
  }

  const otherDigits = normalizeAccountDigits(tx.meta?.otherAccount)
  if (otherDigits.length >= 6 && matchesAnotherOwnAccount(index.ownAccountIdsByDigits, otherDigits, tx.accountId)) {
    return true
  }

  const textToScan = [tx.description, tx.meta?.particulars, tx.meta?.code, tx.meta?.reference]
    .filter((part): part is string => Boolean(part))
    .join(" ")

  if (
    /\bterm\s*deposit\b/i.test(textToScan) ||
    /\binternal\s*transfer\b/i.test(textToScan) ||
    /\b(?:wise|transferwise|revolut)\b/i.test(textToScan)
  ) {
    return true
  }

  const digitTokens = textToScan.match(/\d{6,}/g) || []
  for (const token of digitTokens) {
    if (
      matchesAnotherOwnAccount(index.ownAccountIdsByBaseDigits, token, tx.accountId) ||
      matchesAnotherOwnAccount(index.ownAccountIdsByDigits, token, tx.accountId)
    ) {
      return true
    }
  }

  if (!tx.connectionId) return false

  const oppositeMap = tx.amount < 0 ? index.creditsByBankAndAmount : index.debitsByBankAndAmount
  const candidates = oppositeMap.get(`${tx.connectionId}:${Math.abs(tx.amount)}`)
  if (!candidates || candidates.length === 0) return false

  const txTime = new Date(tx.date).getTime()
  const txDatePrefix = tx.date.slice(0, 10)

  return candidates.some((candidate: IndexedAmountEntry): boolean => {
    if (candidate.id === tx.id || candidate.accountId === tx.accountId) return false
    if (Number.isNaN(txTime) || Number.isNaN(candidate.timeMs)) {
      return txDatePrefix === candidate.datePrefix
    }
    return Math.abs(txTime - candidate.timeMs) <= TWO_DAYS_MS
  })
}

const isSameBankOrInternalTransferWithIndex = (tx: Transaction, index: InternalTransferIndex): boolean =>
  tx.amount < 0 && isInternalTransferTransaction(tx, index)

export const isSameBankOrInternalTransfer = (
  tx: Transaction,
  allTransactions: Transaction[],
  ownAccounts: BankAccount[] = [],
): boolean => isSameBankOrInternalTransferWithIndex(tx, buildInternalTransferIndex(allTransactions, ownAccounts))

const AKAHU_CATEGORY_RULES: ReadonlyArray<{
  category: Exclude<SpendingCategory, "Other">
  terms: ReadonlyArray<string>
}> = [
  {
    category: "Dining & Takeaway",
    terms: [
      "deli",
      "cafe",
      "coffee",
      "brew",
      "restaurant",
      "fast food",
      "takeaway",
      "bar",
      "pub",
      "tavern",
      "dining",
      "food delivery",
    ],
  },
  {
    category: "Groceries",
    terms: ["supermarket", "grocery", "groceries", "butcher", "bakery", "fruit", "vegetable", "dairy"],
  },
  {
    category: "Rent & Housing",
    terms: ["rent", "bond", "housing", "mortgage", "property", "real estate", "rates", "body corp", "landlord"],
  },
  {
    category: "Bills & Utilities",
    terms: [
      "utilities",
      "electricity",
      "power",
      "water",
      "gas",
      "internet",
      "broadband",
      "telecommunication",
      "mobile",
      "phone",
      "insurance",
    ],
  },
  {
    category: "Travel",
    terms: [
      "travel",
      "airline",
      "air transport",
      "passenger air",
      "flight",
      "hotel",
      "motel",
      "accommodation",
      "lodging",
      "holiday",
      "car rental",
    ],
  },
  {
    category: "Transport",
    terms: [
      "transport",
      "fuel",
      "petrol",
      "service station",
      "parking",
      "taxi",
      "rideshare",
      "public transport",
      "automotive",
      "vehicle",
      "toll",
    ],
  },
  {
    category: "Health & Personal Care",
    terms: [
      "health",
      "medical",
      "pharmacy",
      "chemist",
      "doctor",
      "dentist",
      "dental",
      "optometry",
      "optometrist",
      "physio",
      "hospital",
      "personal care",
      "beauty",
      "hair",
      "barber",
      "fitness",
      "gym",
      "psych",
    ],
  },
  {
    category: "Education & Childcare",
    terms: ["education", "school", "university", "tuition", "childcare", "daycare", "kindergarten", "stationery"],
  },
  {
    category: "Subscriptions & Entertainment",
    terms: [
      "entertainment",
      "streaming",
      "subscription",
      "media",
      "music",
      "cinema",
      "movie",
      "gaming",
      "fitness",
      "gym",
      "sport",
      "recreation",
    ],
  },
  {
    category: "Shopping",
    terms: [
      "shopping",
      "retail",
      "clothing",
      "apparel",
      "department store",
      "electronics",
      "hardware",
      "homeware",
      "furniture",
      "sporting goods",
      "bookshop",
      "bookstore",
      "gift",
      "variety",
    ],
  },
  {
    category: "Fees, Tax & Financial",
    terms: [
      "fee",
      "fees",
      "bank charge",
      "interest",
      "tax",
      "ird",
      "charity",
      "donation",
      "financial",
      "accounting",
      "legal",
    ],
  },
]

const AKAHU_GROUP_MAP: ReadonlyArray<{
  category: Exclude<SpendingCategory, "Other">
  terms: ReadonlyArray<string>
}> = [
  { category: "Rent & Housing", terms: ["housing"] },
  { category: "Bills & Utilities", terms: ["utilities", "household"] },
  { category: "Dining & Takeaway", terms: ["food"] },
  { category: "Transport", terms: ["transport"] },
  { category: "Subscriptions & Entertainment", terms: ["lifestyle", "entertainment"] },
  { category: "Health & Personal Care", terms: ["health"] },
  { category: "Travel", terms: ["travel"] },
  { category: "Education & Childcare", terms: ["education"] },
  { category: "Shopping", terms: ["shopping", "appearance"] },
  { category: "Fees, Tax & Financial", terms: ["professional", "financial", "tax", "fees"] },
]

const SPENDING_KEYWORD_RULES: ReadonlyArray<{
  category: Exclude<SpendingCategory, "Other">
  patterns: ReadonlyArray<RegExp>
}> = [
  {
    category: "Dining & Takeaway",
    patterns: [
      /\buber\s*eats\b/i,
      /\baunt(?:ie|y|hi)?\s*anne'?s?\b/i,
      /\bpoke\s*poke\b/i,
      /\bippudo\b/i,
      /\btexas\s*chicken\b/i,
      /\bippudo\b/i,
      /\btexas\s*chicken\b/i,
      /\bdoordash\b/i,
      /\bdelivereasy\b/i,
      /\bcafe\b/i,
      /\bcoffee\w*/i,
      /\bbrew\w*/i,
      /\brestaurant\b/i,
      /\btakeaway\b/i,
      /\bmcdonald'?s\b/i,
      /\bkfc\b/i,
      /\bburger\s*king\b/i,
      /\bsubway\b/i,
      /\bdomino'?s\b/i,
      /\bpizza\b/i,
      /\bsushi\b/i,
      /\bstarbucks\b/i,
    ],
  },
  {
    category: "Rent & Housing",
    patterns: [
      /\brent\b/i,
      /\bbond\b/i,
      /\bflat(?:ting)?\b/i,
      /\bboard\b/i,
      /\blandlord\b/i,
      /\bmortgage\b/i,
      /\bcouncil\s*rates\b/i,
      /\brates\b/i,
      /\bbody\s*corp\b/i,
      /\bproperty\s*(?:mgmt|management)\b/i,
    ],
  },
  {
    category: "Bills & Utilities",
    patterns: [
      /\bmercury\b/i,
      /\bcontact\s*energy\b/i,
      /\bgenesis\b/i,
      /\boctopus\b/i,
      /\bpowershop\b/i,
      /\bflick\b/i,
      /\bmeridian\b/i,
      /\bwatercare\b/i,
      /\bpower\b/i,
      /\belectric(?:ity)?\b/i,
      /\bgas\b/i,
      /\bbroadband\b/i,
      /\binternet\b/i,
      /\bspark\b/i,
      /\bone\s*nz\b/i,
      /\bvodafone\b/i,
      /\b2degrees\b/i,
      /\bskinny\b/i,
      /\bslingshot\b/i,
      /\borcon\b/i,
      /\binsurance\b/i,
      /\baa\s*ins(?:urance)?\b/i,
      /\baainsurance\b/i,
      /\bsouthern\s*cross\b/i,
      /\bami\b/i,
      /\bstate\s*insurance\b/i,
    ],
  },
  {
    category: "Shopping",
    patterns: [
      /\bk\s*mart\b/i,
      /\bthe\s*warehouse\b/i,
      /\bbriscoes\b/i,
      /\bnoel\s*leeming\b/i,
      /\bpb\s*tech\b/i,
      /\bjb\s*hi-?fi\b/i,
      /\btrade\s*me\b/i,
      /\bamazon\b/i,
      /\bbunnings\b/i,
      /\bmitre\s*10\b/i,
      /\bfarmers\b/i,
      /\brebel\s*sport\b/i,
      /\bmighty\s*ape\b/i,
      /\bafterpay\b/i,
      /\balibaba\b/i,
      /\baliexpress\b/i,
    ],
  },
  {
    category: "Groceries",
    patterns: [
      /\bwoolworths\b/i,
      /\bcountdown\b/i,
      /\bpak\s*'?n'?\s*save\b/i,
      /\bnew\s*world\b/i,
      /\bfour\s*square\b/i,
      /\bfresh\s*choice\b/i,
      /\bsupervalue\b/i,
      /\bfarro\b/i,
      /\bsupermarket\b/i,
      /\bgrocer(?:y|ies)\b/i,
      /\bbutcher\b/i,
      /\bbakery\b/i,
      /(?<![ks])mart/i,
      /\bstacks\b/i,
    ],
  },
  {
    category: "Transport",
    patterns: [
      /\btransport\b/i,
      /\buber\b/i,
      /\bola\b/i,
      /\bat\s*hop\b/i,
      /\bsnapper\b/i,
      /\bmetlink\b/i,
      /\bz\s*energy\b/i,
      /\bbp\b/i,
      /\bmobil\b/i,
      /\bgull\b/i,
      /\bnpd\b/i,
      /\bwaitomo\b/i,
      /\bcaltex\b/i,
      /\bfuel\b/i,
      /\bpetrol\b/i,
      /\bparking\b/i,
      /\bcar\s*par\w*/i,
      /\bwilson\s*parking\b/i,
      /\bwof\b/i,
      /\brego\b/i,
      /\bnzta\b/i,
      /car\s*wash/i,
    ],
  },
  {
    category: "Subscriptions & Entertainment",
    patterns: [
      /\bnetflix\b/i,
      /\bspotify\b/i,
      /\bdisney\b/i,
      /\byoutube\b/i,
      /\bapple\b/i,
      /\bicloud\b/i,
      /\bgoogle[\W_]*one\b/i,
      /\bgoogle\s*\*\s*[a-z0-9]+/i,
      /\bch?runchy\s*roll\b/i,
      /\bplaud(?:\s*ai)?\b/i,
      /\bsiteground\b/i,
      /\bneon\b/i,
      /\bsky\s*tv\b/i,
      /\bplaystation\b/i,
      /\bxbox\b/i,
      /\bsteam\b/i,
      /\beventfinda\b/i,
      /\bticketmaster\b/i,
      /\bhoyts\b/i,
      /\bevent\s*cinemas\b/i,
    ],
  },
  {
    category: "Health & Personal Care",
    patterns: [
      /\bchemist\s*warehouse\b/i,
      /\bpharmacy\b/i,
      /\bunichem\b/i,
      /\blife\s*pharmacy\b/i,
      /\bdoctor\b/i,
      /\bmedical\b/i,
      /\bdentist\b/i,
      /\bdental\b/i,
      /\bphysio\b/i,
      /\bspecsavers\b/i,
      /\bopsm\b/i,
      /\bbarber\b/i,
      /\bhair\b/i,
      /\bcity\s*fitness\b/i,
      /\bcityfitness\b/i,
      /\bles\s*mills\b/i,
      /\bgym\b/i,
      /\bpsych\w*/i,
      /health/i,
    ],
  },
  {
    category: "Travel",
    patterns: [
      /\btravel\b/i,
      /\bair\s*new\s*zealand\b/i,
      /\bair\s*nz\b/i,
      /\bjetstar\b/i,
      /\bairbnb\b/i,
      /\bbooking\.com\b/i,
      /\bexpedia\b/i,
      /\bhotel\b/i,
      /\bmotel\b/i,
      /\bflights?\b/i,
      /\bairport\b/i,
    ],
  },
  {
    category: "Education & Childcare",
    patterns: [
      /\bstudylink\b/i,
      /\buniversity\b/i,
      /\bpolytech\b/i,
      /\bschool\b/i,
      /\bdaycare\b/i,
      /\bchildcare\b/i,
      /\bkindergarten\b/i,
      /\btuition\b/i,
      /\bpaper\s*plus\b/i,
      /\bwarehouse\s*stationery\b/i,
    ],
  },
  {
    category: "Fees, Tax & Financial",
    patterns: [
      /\bird\b/i,
      /\binland\s*revenue\b/i,
      /\btax\b/i,
      /\bbank\s*fee\b/i,
      /\baccount\s*fee\b/i,
      /\bmonthly\s*fee\b/i,
      /\boverdraft\b/i,
      /\binterest\s*charge\b/i,
      /\bcharity\b/i,
      /\bdonation\b/i,
    ],
  },
]

const matchTermRule = (
  value: string,
  rules: ReadonlyArray<{ category: Exclude<SpendingCategory, "Other">; terms: ReadonlyArray<string> }>,
): SpendingCategory | null => {
  const normalized = value.trim().toLowerCase()
  if (!normalized) return null

  for (const rule of rules) {
    if (rule.terms.some((term: string): boolean => normalized.includes(term))) {
      return rule.category
    }
  }
  return null
}

export const resolveSpendingCategory = (tx: Transaction): SpendingCategory => {
  const normalizedRawCategory = tx.category.trim().toLowerCase()
  const searchableText = [tx.merchantName, tx.description, tx.meta?.particulars, tx.meta?.code, tx.meta?.reference]
    .filter((part): part is string => Boolean(part && part.trim()))
    .join(" ")

  if (
    normalizedRawCategory.includes("deli") ||
    normalizedRawCategory.includes("bread") ||
    /deli|bread/i.test(searchableText)
  ) {
    return "Dining & Takeaway"
  }

  if (!UNSURE_CATEGORY_NAMES.has(normalizedRawCategory)) {
    const fromCategory = matchTermRule(normalizedRawCategory, AKAHU_CATEGORY_RULES)
    if (fromCategory) return fromCategory
  }

  for (const rule of SPENDING_KEYWORD_RULES) {
    if (rule.patterns.some((pattern: RegExp): boolean => pattern.test(searchableText))) {
      return rule.category
    }
  }

  if (tx.categoryGroup) {
    const fromGroup = matchTermRule(tx.categoryGroup, AKAHU_GROUP_MAP)
    if (fromGroup) return fromGroup
  }

  return "Other"
}

const ORGANISATION_ALIASES: ReadonlyArray<{
  canonicalName: string
  patterns: ReadonlyArray<RegExp>
}> = [
  { canonicalName: "Air New Zealand", patterns: [/\bair\s*new\s*zealand\b/i, /\bair\s*nz\b/i, /\bairnz\b/i] },
  { canonicalName: "Jetstar", patterns: [/\bjetstar\b/i] },
  { canonicalName: "Woolworths", patterns: [/\bwoolworths\b/i, /\bcountdown\b/i] },
  { canonicalName: "PAK'nSAVE", patterns: [/\bpak\s*'?n'?\s*save\b/i] },
  { canonicalName: "New World", patterns: [/\bnew\s*world\b/i] },
  { canonicalName: "Four Square", patterns: [/\bfour\s*square\b/i] },
  { canonicalName: "Uber Eats", patterns: [/\buber\s*eats\b/i] },
  { canonicalName: "Uber", patterns: [/\buber\b/i] },
  { canonicalName: "BP", patterns: [/\bbp\b/i] },
  { canonicalName: "Z Energy", patterns: [/\bz\s*energy\b/i, /\bz\s+service\b/i] },
  { canonicalName: "Mobil", patterns: [/\bmobil\b/i] },
  { canonicalName: "Gull", patterns: [/\bgull\b/i] },
  { canonicalName: "Mercury Energy", patterns: [/\bmercury\b/i] },
  { canonicalName: "Contact Energy", patterns: [/\bcontact\s*energy\b/i] },
  { canonicalName: "Genesis Energy", patterns: [/\bgenesis\b/i] },
  { canonicalName: "Watercare", patterns: [/\bwatercare\b/i] },
  { canonicalName: "Spark", patterns: [/\bspark\b/i] },
  { canonicalName: "One NZ", patterns: [/\bone\s*nz\b/i, /\bvodafone\b/i] },
  { canonicalName: "2degrees", patterns: [/\b2degrees\b/i] },
  { canonicalName: "Skinny", patterns: [/\bskinny\b/i] },
  { canonicalName: "Kmart", patterns: [/\bkmart\b/i] },
  { canonicalName: "The Warehouse", patterns: [/\bthe\s*warehouse\b/i] },
  { canonicalName: "Briscoes", patterns: [/\bbriscoes\b/i] },
  { canonicalName: "PB Tech", patterns: [/\bpb\s*tech\b/i] },
  { canonicalName: "Noel Leeming", patterns: [/\bnoel\s*leeming\b/i] },
  { canonicalName: "Bunnings", patterns: [/\bbunnings\b/i] },
  { canonicalName: "Mitre 10", patterns: [/\bmitre\s*10\b/i] },
  { canonicalName: "Chemist Warehouse", patterns: [/\bchemist\s*warehouse\b/i] },
  { canonicalName: "McDonald's", patterns: [/\bmcdonald'?s\b/i] },
  { canonicalName: "Netflix", patterns: [/\bnetflix\b/i] },
  { canonicalName: "Spotify", patterns: [/\bspotify\b/i] },
  { canonicalName: "Apple", patterns: [/\bapple\b/i, /\bicloud\b/i] },
  { canonicalName: "Southern Cross", patterns: [/\bsouthern\s*cross\b/i] },
  { canonicalName: "AA Insurance", patterns: [/\baa\s*ins(?:urance)?\b/i, /\baainsurance\b/i] },
  { canonicalName: "Auckland Transport", patterns: [/\bauckland\s*transport\b/i, /\bat\s*hop\b/i] },
  { canonicalName: "Afterpay", patterns: [/\bafterpay\b/i] },
  { canonicalName: "CityFitness", patterns: [/\bcity\s*fitness\b/i, /\bcityfitness\b/i] },
  { canonicalName: "Auntie Anne's", patterns: [/\baunt(?:ie|y|hi)?\s*anne'?s?\b/i] },
  { canonicalName: "Google One", patterns: [/\bgoogle[\W_]*one\b/i] },
  { canonicalName: "Google", patterns: [/\bgoogle\s*\*\s*[a-z0-9]+/i] },
  { canonicalName: "Crunchyroll", patterns: [/\bch?runchy\s*roll\b/i] },
  { canonicalName: "Stacks Auckland", patterns: [/\bstacks\s*(?:auckland|akl)?\b/i] },
  { canonicalName: "Poke Poke", patterns: [/\bpoke\s*poke\b/i] },
  { canonicalName: "Plaud AI", patterns: [/\bplaud(?:\s*ai)?\b/i] },
  { canonicalName: "Wise", patterns: [/\b(?:wise|transferwise)\b/i] },
  { canonicalName: "Revolut", patterns: [/\brevolut\b/i] },
  { canonicalName: "Ippudo", patterns: [/\bippudo\b/i] },
  { canonicalName: "Ippudo", patterns: [/\bippudo\b/i] },
  { canonicalName: "Texas Chicken", patterns: [/\btexas\s*chicken\b/i] },
  { canonicalName: "Alibaba", patterns: [/\balibaba\b/i] },
  { canonicalName: "AliExpress", patterns: [/\baliexpress\b/i] },
  { canonicalName: "SiteGround", patterns: [/\bsiteground\b/i] },
]

const resolveOrganisationAlias = (value: string): string | null => {
  for (const entry of ORGANISATION_ALIASES) {
    if (entry.patterns.some((pattern: RegExp): boolean => pattern.test(value))) {
      return entry.canonicalName
    }
  }
  return null
}

const toTitleCase = (value: string): string =>
  value
    .split(/\s+/)
    .filter(Boolean)
    .map((word: string): string => `${word[0].toUpperCase()}${word.slice(1).toLowerCase()}`)
    .join(" ")

export const normalizePayeeName = (tx: Transaction): string => {
  const rawBase = tx.merchantName && tx.merchantName.trim() ? tx.merchantName.trim() : tx.description.trim()

  const aliasMatch = resolveOrganisationAlias(rawBase)
  if (aliasMatch) {
    return aliasMatch
  }

  const flattenedCents = Math.round(Math.abs(tx.amount) * 100)
  const flattenedAmountPattern =
    flattenedCents > 0 ? new RegExp(`(?<![a-z])[a-z]{3}\\s*${flattenedCents}(?!\\d)`, "gi") : null

  let cleaned = rawBase
    .replace(/^(?:ap|dd|eftpos|pos|visa|mastercard|debit)\s+/i, "")
    .replace(/(?<![a-z])(?:nzd|aud|usd|gbp|eur|cad|sgd|jpy|hkd|cny|rmb)\s*\d+(?:[.,]\d{1,2})?(?!\d)/gi, "")
    .replace(/\b(?:card|\*{2,})\s*\d{4}\b/gi, "")

  if (flattenedAmountPattern) {
    cleaned = cleaned.replace(flattenedAmountPattern, "")
  }

  cleaned = cleaned
    .replace(/\s+#?\d{3,}$/g, "")
    .replace(/[-_*/\s]+$/g, "")
    .replace(/\s{2,}/g, " ")
    .trim()

  if (!cleaned) {
    cleaned = tx.description.trim() || "Unknown Payee"
  }

  if (cleaned === cleaned.toUpperCase() && /[A-Z]/.test(cleaned)) {
    return toTitleCase(cleaned)
  }

  return cleaned
}

export const filterGroupedPayeesByKeyword = (
  payees: GroupedSpendingPayee[],
  keyword: string,
): GroupedSpendingPayee[] => {
  const normalizedKeyword = keyword.trim().toLowerCase()
  if (!normalizedKeyword) {
    return payees
  }

  return payees.filter((payee: GroupedSpendingPayee): boolean => {
    if (payee.displayName.toLowerCase().includes(normalizedKeyword)) return true
    if (payee.resolvedCategory.toLowerCase().includes(normalizedKeyword)) return true
    return payee.accountNames.some((name: string): boolean => name.toLowerCase().includes(normalizedKeyword))
  })
}

export const paginateItems = <T>(
  items: ReadonlyArray<T>,
  page: number,
  pageSize: number,
): {
  items: T[]
  currentPage: number
  totalPages: number
  totalItems: number
} => {
  const safePageSize = Math.max(1, pageSize)
  const totalItems = items.length
  const totalPages = Math.max(1, Math.ceil(totalItems / safePageSize))
  const currentPage = Math.min(Math.max(1, page), totalPages)
  const startIndex = (currentPage - 1) * safePageSize

  return {
    items: items.slice(startIndex, startIndex + safePageSize),
    currentPage,
    totalPages,
    totalItems,
  }
}

const getPayeeGroupKey = (tx: Transaction, displayName: string): string => {
  const otherDigits = normalizeAccountDigits(tx.meta?.otherAccount)
  if (otherDigits.length >= 6) {
    return `acct:${otherDigits}`
  }
  return `name:${displayName.toLowerCase()}`
}

export const groupSpendingTransactionsByPayee = (
  transactions: Transaction[],
  accountNameById?: Map<string, string>,
): GroupedSpendingPayee[] => {
  const grouped = new Map<
    string,
    {
      key: string
      displayName: string
      totalAmount: number
      transactionCount: number
      latestDate: string
      resolvedCategory: SpendingCategory
      accountNames: Set<string>
    }
  >()

  for (const tx of transactions) {
    const displayName = normalizePayeeName(tx)
    const key = getPayeeGroupKey(tx, displayName)
    const absAmount = Math.abs(tx.amount)
    const accountName = accountNameById?.get(tx.accountId)

    const existing = grouped.get(key)
    if (existing) {
      existing.totalAmount += absAmount
      existing.transactionCount += 1
      if (tx.date > existing.latestDate) {
        existing.latestDate = tx.date
      }
      if (accountName) {
        existing.accountNames.add(accountName)
      }
    } else {
      grouped.set(key, {
        key,
        displayName,
        totalAmount: absAmount,
        transactionCount: 1,
        latestDate: tx.date,
        resolvedCategory: resolveSpendingCategory(tx),
        accountNames: new Set<string>(accountName ? [accountName] : []),
      })
    }
  }

  return Array.from(grouped.values())
    .map((entry): GroupedSpendingPayee => ({
      key: entry.key,
      displayName: entry.displayName,
      totalAmount: entry.totalAmount,
      transactionCount: entry.transactionCount,
      latestDate: entry.latestDate,
      resolvedCategory: entry.resolvedCategory,
      accountNames: Array.from(entry.accountNames),
    }))
    .sort((a, b): number => b.totalAmount - a.totalAmount)
}

export const buildCategorySpendingFromTransactions = (
  transactions: Transaction[],
  ownAccounts: BankAccount[] = [],
): CategorySpendingSummary[] => {
  const transferIndex = buildInternalTransferIndex(transactions, ownAccounts)
  const grouped = new Map<SpendingCategory, CategorySpendingSummary>()

  for (const tx of transactions) {
    if (tx.amount >= 0) continue
    if (isSameBankOrInternalTransferWithIndex(tx, transferIndex)) continue

    const category = resolveSpendingCategory(tx)
    const absAmount = Math.abs(tx.amount)
    const existing = grouped.get(category)
    if (existing) {
      existing.totalAmount += absAmount
      existing.transactionCount += 1
    } else {
      grouped.set(category, {
        category,
        categoryGroup: category,
        totalAmount: absAmount,
        transactionCount: 1,
      })
    }
  }

  return Array.from(grouped.values()).sort((a, b): number => b.totalAmount - a.totalAmount)
}

export const filterTransactionsForSpendingSlice = (
  transactions: Transaction[],
  sliceId: string,
  primaryCategoryIds: ReadonlyArray<string>,
  ownAccounts: BankAccount[] = [],
): Transaction[] => {
  const transferIndex = buildInternalTransferIndex(transactions, ownAccounts)
  const debitTransactions = transactions.filter(
    (tx: Transaction): boolean => tx.amount < 0 && !isSameBankOrInternalTransferWithIndex(tx, transferIndex),
  )

  if (sliceId === "Other") {
    const primarySet = new Set<string>(primaryCategoryIds.filter((id: string): boolean => id !== "Other"))
    return debitTransactions.filter((tx: Transaction): boolean => {
      const resolved = resolveSpendingCategory(tx)
      return resolved === "Other" || !primarySet.has(resolved)
    })
  }

  return debitTransactions.filter((tx: Transaction): boolean => resolveSpendingCategory(tx) === sliceId)
}

export const buildSpendingOverview = (
  transactions: Transaction[],
  ownAccounts: BankAccount[] = [],
): SpendingOverview => {
  const accountNameById = new Map<string, string>(
    ownAccounts.map((acc: BankAccount): [string, string] => [acc.id, acc.name]),
  )
  const transferIndex = buildInternalTransferIndex(transactions, ownAccounts)
  const categoryTotals = new Map<SpendingCategory, CategorySpendingSummary>()
  const transactionsByCategory = new Map<SpendingCategory, Transaction[]>()

  for (const tx of transactions) {
    if (tx.amount >= 0) continue
    if (isSameBankOrInternalTransferWithIndex(tx, transferIndex)) continue

    const category = resolveSpendingCategory(tx)
    const absAmount = Math.abs(tx.amount)

    const existingSummary = categoryTotals.get(category)
    if (existingSummary) {
      existingSummary.totalAmount += absAmount
      existingSummary.transactionCount += 1
    } else {
      categoryTotals.set(category, {
        category,
        categoryGroup: category,
        totalAmount: absAmount,
        transactionCount: 1,
      })
    }

    const bucket = transactionsByCategory.get(category)
    if (bucket) {
      bucket.push(tx)
    } else {
      transactionsByCategory.set(category, [tx])
    }
  }

  const summaries = Array.from(categoryTotals.values()).sort((a, b): number => b.totalAmount - a.totalAmount)
  const slices = buildCategorySpendingDonutSlices(summaries)
  const legendItems = buildLegendItemsFromSlices(slices)
  const totalSpending = slices.reduce((sum: number, slice: DonutChartSlice): number => sum + slice.value, 0)

  const primaryIds = new Set<string>(slices.map((slice: DonutChartSlice): string => slice.id).filter((id: string) => id !== "Other"))
  const payeesBySliceId: Record<string, GroupedSpendingPayee[]> = {}
  const otherTransactions: Transaction[] = []

  for (const [category, txs] of transactionsByCategory.entries()) {
    if (category !== "Other" && primaryIds.has(category)) {
      payeesBySliceId[category] = groupSpendingTransactionsByPayee(txs, accountNameById)
    } else {
      otherTransactions.push(...txs)
    }
  }

  if (otherTransactions.length > 0) {
    payeesBySliceId.Other = groupSpendingTransactionsByPayee(otherTransactions, accountNameById)
  }

  return {
    slices,
    legendItems,
    totalSpending,
    payeesBySliceId,
  }
}

type TrendsBucketGranularity = "day" | "week" | "month"

const SAVINGS_ACCOUNT_TYPES = new Set<BankAccount["type"]>(["savings", "investment", "kiwisaver"])

const resolveTrendsGranularity = (range: DashboardDateRange): TrendsBucketGranularity => {
  if (range === "1M") return "day"
  if (range === "3M" || range === "6M") return "week"
  return "month"
}

const formatBucketLabel = (bucketKey: string, granularity: TrendsBucketGranularity): string => {
  if (granularity === "month") {
    const [year, month] = bucketKey.split("-")
    const date = new Date(Date.UTC(Number(year), Number(month) - 1, 1))
    if (Number.isNaN(date.getTime())) return bucketKey
    const monthShort = date.toLocaleDateString("en-NZ", { month: "short", timeZone: "UTC" })
    return `${monthShort} '${year.slice(2)}`
  }

  const date = new Date(`${bucketKey}T00:00:00.000Z`)
  if (Number.isNaN(date.getTime())) return bucketKey
  return date.toLocaleDateString("en-NZ", { day: "numeric", month: "short", timeZone: "UTC" })
}

const getTrendsBucketKey = (isoDate: string, granularity: TrendsBucketGranularity): string | null => {
  const parsed = new Date(isoDate)
  if (Number.isNaN(parsed.getTime())) return null

  const year = parsed.getUTCFullYear()
  const month = parsed.getUTCMonth()
  const day = parsed.getUTCDate()

  if (granularity === "month") {
    return `${year}-${String(month + 1).padStart(2, "0")}`
  }

  if (granularity === "week") {
    const dayOfWeek = parsed.getUTCDay()
    const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek
    const monday = new Date(Date.UTC(year, month, day + mondayOffset))
    return monday.toISOString().slice(0, 10)
  }

  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`
}

export const buildTrendsOverview = (
  transactions: Transaction[],
  ownAccounts: BankAccount[] = [],
  range: DashboardDateRange = "ALL",
): TrendsOverview => {
  const granularity = resolveTrendsGranularity(range)
  const transferIndex = buildInternalTransferIndex(transactions, ownAccounts)

  const currentNetWorth = ownAccounts.reduce((sum: number, acc: BankAccount): number => sum + acc.balance, 0)
  const savingsAccountIds = new Set<string>(
    ownAccounts.filter((acc: BankAccount): boolean => SAVINGS_ACCOUNT_TYPES.has(acc.type)).map((acc) => acc.id),
  )
  const currentSavings = ownAccounts
    .filter((acc: BankAccount): boolean => SAVINGS_ACCOUNT_TYPES.has(acc.type))
    .reduce((sum: number, acc: BankAccount): number => sum + acc.balance, 0)

  const buckets = new Map<
    string,
    {
      income: number
      spending: number
      savingsDelta: number
    }
  >()

  let totalIncome = 0
  let totalSpending = 0

  for (const tx of transactions) {
    const key = getTrendsBucketKey(tx.date, granularity)
    if (!key) continue

    let bucket = buckets.get(key)
    if (!bucket) {
      bucket = { income: 0, spending: 0, savingsDelta: 0 }
      buckets.set(key, bucket)
    }

    if (savingsAccountIds.has(tx.accountId)) {
      bucket.savingsDelta += tx.amount
    }

    if (isInternalTransferTransaction(tx, transferIndex)) continue

    if (tx.amount > 0) {
      bucket.income += tx.amount
      totalIncome += tx.amount
    } else if (tx.amount < 0) {
      const absAmount = Math.abs(tx.amount)
      bucket.spending += absAmount
      totalSpending += absAmount
    }
  }

  const sortedKeys = Array.from(buckets.keys()).sort()
  const netWorthPoints: LineChartPoint[] = new Array(sortedKeys.length)
  const savingsPoints: LineChartPoint[] = new Array(sortedKeys.length)
  const netGainPoints: LineChartPoint[] = new Array(sortedKeys.length)

  let runningNetWorth = currentNetWorth
  let runningSavings = currentSavings

  for (let index = sortedKeys.length - 1; index >= 0; index -= 1) {
    const key = sortedKeys[index]
    const bucket = buckets.get(key)!
    const label = formatBucketLabel(key, granularity)
    const netDelta = bucket.income - bucket.spending

    netWorthPoints[index] = { x: index, label, value: runningNetWorth }
    savingsPoints[index] = { x: index, label, value: runningSavings }
    netGainPoints[index] = { x: index, label, value: netDelta }

    runningNetWorth -= netDelta
    runningSavings -= bucket.savingsDelta
  }

  const netGainTotal = totalIncome - totalSpending
  const savingsRatePct = totalIncome > 0 ? (netGainTotal / totalIncome) * 100 : 0

  const netWorthSeries: LineChartSeries[] =
    netWorthPoints.length > 0 ? [{ id: "netWorth", label: "Net Worth", color: "#10B981", points: netWorthPoints }] : []
  const netGainSeries: LineChartSeries[] =
    netGainPoints.length > 0 ? [{ id: "netGain", label: "Net Gain", color: "#2563EB", points: netGainPoints }] : []
  const savingsSeries: LineChartSeries[] =
    savingsPoints.length > 0 ? [{ id: "savings", label: "Savings", color: "#8B5CF6", points: savingsPoints }] : []

  return {
    netWorthSeries,
    netGainSeries,
    savingsSeries,
    currentNetWorth,
    currentSavings,
    totalIncome,
    totalSpending,
    netGainTotal,
    savingsRatePct,
  }
}

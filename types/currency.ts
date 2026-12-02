const supportedCurrencies = ["NZD"] as const

export type SupportedCurrency = (typeof supportedCurrencies)[number]
export const defaultCurrency: SupportedCurrency = "NZD"

const KNOWN_NZ_BANK_COLORS: Record<string, string> = {
  anz: "#007DBA",
  asb: "#D99B00",
  bnz: "#0033A0",
  westpac: "#DA1710",
  kiwibank: "#008751",
  tsb: "#005596",
  "co-operative": "#008066",
  cooperative: "#008066",
  rabobank: "#002277",
  sbs: "#E31837",
  heartland: "#6D2077",
  sharesies: "#E11D48",
  simplicity: "#0F766E",
  kernel: "#1E293B",
  booster: "#0284C7",
}

export const getFallbackBankColor = (bankName?: string): string | null => {
  if (!bankName) return null
  const lower = bankName.toLowerCase()
  for (const [key, hex] of Object.entries(KNOWN_NZ_BANK_COLORS)) {
    if (lower.includes(key)) {
      return hex
    }
  }
  return null
}

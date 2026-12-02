import { getColors, type ImageColorsResult } from "react-native-image-colors"
import { getFallbackBankColor } from "./bank-colors"
import { downloadLogoFile, getLogoUriFromFileName } from "./logo-files"
import { getCachedConnectionsFromDb, getConnectionsNeedingBranding, updateConnectionBranding } from "./db"

export { getFallbackBankColor }

const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/
const MAX_BRAND_LUMINANCE = 0.85

export const getRelativeLuminance = (hex: string): number => {
  const channels = [1, 3, 5].map((start: number): number => {
    const value = parseInt(hex.slice(start, start + 2), 16) / 255
    return value <= 0.03928 ? value / 12.92 : Math.pow((value + 0.055) / 1.055, 2.4)
  })
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]
}

export const getReadableTextColor = (backgroundHex: string): string => {
  if (!HEX_COLOR_PATTERN.test(backgroundHex)) {
    return "#FFFFFF"
  }
  return getRelativeLuminance(backgroundHex) > 0.42 ? "#1C1917" : "#FFFFFF"
}

const pickBrandColor = (result: ImageColorsResult): string | null => {
  const candidates: Array<string | undefined> =
    result.platform === "ios"
      ? [result.primary, result.background, result.secondary]
      : [result.dominant, result.darkVibrant, result.vibrant]

  for (const candidate of candidates) {
    if (
      candidate &&
      HEX_COLOR_PATTERN.test(candidate) &&
      candidate.toUpperCase() !== "#000000" &&
      getRelativeLuminance(candidate) <= MAX_BRAND_LUMINANCE
    ) {
      return candidate.toUpperCase()
    }
  }
  return null
}

export const extractBrandColor = async (logoUri: string, bankName?: string): Promise<string | null> => {
  try {
    const result = await getColors(logoUri, { fallback: "#000000", cache: false })
    const sampled = pickBrandColor(result)
    if (sampled && sampled !== "#000000") {
      return sampled
    }
  } catch (error) {
    console.warn("Native image color extraction fallback:", error)
  }
  return getFallbackBankColor(bankName)
}

export const syncConnectionBranding = async (): Promise<void> => {
  const pending = await getConnectionsNeedingBranding()
  if (pending.length === 0) return

  const allConnections = await getCachedConnectionsFromDb()
  const nameById = new Map<string, string>(allConnections.map((c) => [c.id, c.name]))

  await Promise.all(
    pending.map(async (connection): Promise<void> => {
      const bankName = nameById.get(connection.id)
      const hasCachedLogo = Boolean(getLogoUriFromFileName(connection.logoFile))
      const logoFile = hasCachedLogo ? connection.logoFile : await downloadLogoFile(connection.id, connection.logoUrl)
      const logoUri = getLogoUriFromFileName(logoFile) || connection.logoUrl
      const primaryColor = logoUri ? await extractBrandColor(logoUri, bankName) : getFallbackBankColor(bankName)

      await updateConnectionBranding(connection.id, { logoFile, primaryColor })
    }),
  )
}

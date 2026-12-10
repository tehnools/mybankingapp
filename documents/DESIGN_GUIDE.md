# NZ Money Manager — UI & Design System Guide

This design guide defines the visual language, color palette, typography, spacing, and component rules for **NZ Money Manager**. All screens and components should consume colors through `useAppTheme()` ([lib/theme.ts](../lib/theme.ts)).

---

## 1. Brand & Color Palette

The color system is anchored by **`#E06D53` (Terracotta Coral)** as the primary accent, paired with warm stone neutrals and deep obsidian/charcoal headers for high financial contrast.

### Primary & Brand Accents
| Token | Light Mode | Dark Mode | Usage |
| :--- | :--- | :--- | :--- |
| `primary` | `TERRACOTTA_CORAL` (`#E06D53`) | `TERRACOTTA_CORAL` (`#E06D53`) | Primary CTA buttons, active tab icon/label, focus rings, filled PIN dots, interactive links |
| `primarySoft` | `#FDF0ED` | `#3D201A` | Icon container badges, secondary pill buttons (`Sync`, `Edit`, `Paste`), subtle highlight banners |

### Surfaces & Backgrounds
| Token | Light Mode | Dark Mode | Usage |
| :--- | :--- | :--- | :--- |
| `headerBackground` | `#1C1917` | `#121117` | Top navigation header bar, App Lock screen backdrop, Net Account Balance hero cards |
| `headerText` | `#FFFFFF` | `#FAF8F6` | Text and icons rendered inside `headerBackground` or hero balance cards |
| `background` | `#FAF8F6` | `#121117` | Screen canvas / scroll view background |
| `card` | `#FFFFFF` | `#1E1C26` | Elevated cards, account list rows, modals, bottom tab bar surface |
| `border` | `#ECE6E1` | `#2E2B3B` | Card outlines, input borders, dividers, top border of the bottom tab bar |

### Typography & Icon Hierarchy
| Token | Light Mode | Dark Mode | Usage |
| :--- | :--- | :--- | :--- |
| `text` | `#1C1917` | `#FAF8F6` | Primary headings, account titles, input values, keypad numerals |
| `subtext` | `#68615C` | `#A8A29E` | Descriptions, bank & account number metadata, secondary labels |
| `muted` | `#A09892` | `#78716C` | Inactive tab icons, input placeholders, disabled icons, trailing chevrons |

### Financial & Semantic States
| Token | Light Mode | Dark Mode | Usage |
| :--- | :--- | :--- | :--- |
| `positive` | `#2E7D5B` | `#34D399` | Positive account balances, income/credit amounts, non-negative trend values, "Akahu Connected" status |
| `positiveSoft` | `#ECFDF5` | `#064E3B` | Connected status card fill, success banners |
| `negative` | `#C94A4A` | `#F87171` | Overdrawn/negative balances, debit amounts, negative trend values, destructive actions (`Wipe`), error text |
| `negativeSoft` | `#FEF2F2` | `#7F1D1D` | Error banners, warning modal icon badge |
| `notification` | `TERRACOTTA_CORAL` (`#E06D53`) | `TERRACOTTA_CORAL` (`#E06D53`) | Badge counters and system alerts |

---

## 2. Typography Rules

All text must be rendered using the unified **`<Text>`** component from [`components/app-text.tsx`](../components/app-text.tsx), which automatically prevents single-word orphans (`\u00A0` on the final word pair) and applies balanced line breaking (`textBreakStrategy="balanced"`).

| Role | Size | Weight | Line Height | Notes |
| :--- | :--- | :--- | :--- | :--- |
| **Hero Balance Amount** | `34px` | `800` (ExtraBold) | `40px` | Used on Net Account Balance cards (`preventOrphans={false}`) |
| **Screen Title** | `22px` | `700` (Bold) | `28px` | Top section headers (`Your Bank Accounts`, `Unlock NZ Money Manager`) |
| **Card / Modal Title** | `18px–19px` | `700` (Bold) | `24px` | Settings card headers, modal headers |
| **Account Row Title / CTA** | `16px` | `600` (SemiBold) | `22px` | Account name in list rows, primary button text |
| **Body / Subtitle** | `14px` | `400` (Regular) | `20px` | Helper copy, modal descriptions, empty-state explanations |
| **Caption / Metadata** | `12px–13px` | `600` (SemiBold) | `18px` | Input labels, badges, `Bank • Account Number` metadata |

---

## 3. Layout, Spacing & Elevation

- **Screen Padding:** `20px` horizontal padding (`paddingHorizontal: 20`), `40px` bottom scroll padding.
- **Border Radius Scale:**
  - **Inputs & Pill Buttons:** `10px–12px`
  - **Standard Cards & Account Rows:** `16px`
  - **Hero Balance Cards & Modals:** `18px–22px`
  - **Icon Badges:** `12px` rounded square (`44x44` or `46x46`) or circular (`borderRadius: 9999`) for empty/modal hero icons.
- **Elevation / Shadows:**
  - Cards use soft elevation (`shadowOpacity: 0.05`, `shadowRadius: 4`, `shadowOffset: { width: 0, height: 1 }`, `elevation: 2`) paired with warm surface contrast (`#FFFFFF` card on `#FAF8F6` background).

---

## 4. Component Guidelines

1. **Primary Buttons:**
   - Background: `colors.primary` (`#E06D53`), Text/Icon: `#FFFFFF`, `borderRadius: 12`, `paddingVertical: 14`.
2. **Secondary / Action Pills (`Sync`, `Edit`, `Link Banks`, `Paste`):**
   - Background: `colors.primarySoft` (`#FDF0ED`), Text/Icon: `colors.primary` (`#E06D53`), `borderRadius: 10`.
3. **Account List Cards:**
   - Left: `46x46` icon badge (`backgroundColor: colors.primarySoft`, icon `colors.primary`).
   - Center: Account Name (`colors.text`) + Bank & Account Number (`colors.subtext`).
   - Right: Formatted NZD Balance (`colors.positive` or `colors.negative` if `< 0`) + Right Chevron (`>` in `colors.primary`).
4. **Hero Net Balance Card:**
   - Background: `colors.headerBackground` (`#1C1917`), Bank badge in translucent white (`rgba(255,255,255,0.12)`), Account Type badge tinted with `rgba(224, 109, 83, 0.28)` and `#F7B2A1` text.

---

## 5. Data Visualization & Chart Palette

Charts use a harmonized, high-contrast categorical palette ([`lib/chart-palette.ts`](../lib/chart-palette.ts), re-exported by [`lib/theme.ts`](../lib/theme.ts)) designed to pair with **Terracotta Coral (`#E06D53`)** in both Light (`#FFFFFF`) and Dark (`#1E1C26`) cards:

| Order | Color Name | Hex | Role / Notes |
| :--- | :--- | :--- | :--- |
| 1 | **Terracotta Coral** | `#E06D53` | Primary brand slice / top category |
| 2 | **Ocean Blue** | `#2563EB` | Distinct cool anchor (separates clearly from `#E06D53` for red-green CVD) |
| 3 | **Warm Amber** | `#D97706` | High-luminance warm accent |
| 4 | **Deep Teal** | `#0F766E` | Balanced mid-dark cool tone |
| 5 | **Muted Violet** | `#7C3AED` | Distinct purple hue |
| 6 | **Botanical Emerald** | `#059669` | Distinct green hue (separated from `#E06D53` by `#2563EB` & `#D97706`) |
| 7 | **Burnt Sienna** | `#B45309` | Secondary warm earth tone |
| 8 | **Sky Slate** | `#0284C7` | Secondary cool tone |
| Universal | **Neutral Stone Grey** | `#78716C` | **Universal color for all Uncategorized / `Other` / Unknown items** (`OTHER_CATEGORY_COLOR`) |

- **Accounts Pie Chart:** Prioritizes each bank's eyedropped `primaryColor` (with brightness shade steps if multiple accounts belong to the same bank) and falls back to `CHART_PALETTE` only for unknown banks.
- **Uncategorized / `Other` Rule:** Any uncategorized, unknown, or overflow tail bucket is always rendered in **Neutral Stone Grey (`#78716C`)** so users immediately recognize non-categorized spending.

---

## 6. Accessibility & Disability Guidelines

All UI and data visualizations must remain usable for people with visual, color-vision, motor, and cognitive disabilities:

1. **Color Vision Deficiency (Colorblindness):**
   - **Never rely on color alone** to convey meaning.
   - Always pair chart slice colors with **text labels, percentages, and a color-coded legend**.
   - Always pair financial states (`positive` / `negative`) with explicit `+` / `-` signs and icons (e.g. alert/checkmark icons in status banners).
2. **Contrast & Readability (WCAG AA):**
   - Body and secondary metadata text should maintain at least **4.5:1** contrast against its surface (`#68615C` on `#FAF8F6`/`#FFFFFF` in light mode; `#A8A29E` on `#121117`/`#1E1C26` in dark mode).
   - Dynamic bank-branded cards must compute foreground text via `getReadableTextColor()` (`#1C1917` vs `#FFFFFF`) so balances remain legible on light bank logos (e.g. ASB yellow/gold).
3. **Screen Readers (TalkBack & VoiceOver):**
   - Interactive controls, icon-only buttons (PIN pad keys, eye toggle, back/sync pills), and chart legend items should provide clear `accessibilityLabel` and `accessibilityRole` attributes.
   - Group multi-part rows (Account Name + Bank + Balance) so screen readers announce a single coherent summary.
4. **Motor & Touch Targets:**
   - All tappable targets must meet at least **44×44 pt** (`minHeight`/`minWidth` or `hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}` on compact chevrons and icon buttons).
5. **Dynamic Type & Reduced Motion:**
   - Avoid clipping text inside fixed-height boxes when OS font size is scaled up (`allowFontScaling` remains enabled by default).
   - Keep chart and modal animations subtle and functional without blocking interaction.

---

## 7. Positive / Negative Value & Line Chart Direction Rules

1. **Line Chart & Area Gradient:**
   - Keep the line, scrub dot, and vertical downward-fading area gradient (`top` → `bottom`) in **`colors.primary`** (`TERRACOTTA_CORAL` `#E06D53`), regardless of whether the trend is positive or negative.
   - Use a vertical-only dotted scrub indicator (`colors.text`, `[4, 4]` dash) when pressing/dragging along the chart (no horizontal axis crosshair line).
2. **Positive vs. Negative Numeric Readouts:**
   - Dynamic trend readouts (e.g., top-right metric values, scrubbed point values, Income/Spending KPIs, Net Gain) must color values `>= 0` with **`colors.positive`** (`#2E7D5B` Light — 5.00:1 AA, `#34D399` Dark — 8.74:1 AA) and values `< 0` with **`colors.negative`** (`#C94A4A` Light — 4.60:1 AA, `#F87171` Dark — 6.08:1 AA).
   - Always pair color with explicit signed NZD formatting (`formatCurrencyNzd`).

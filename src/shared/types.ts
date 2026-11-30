export const METALS = ['gold', 'silver', 'platinum'] as const
export type Metal = (typeof METALS)[number]

export const METAL_META: Record<
  Metal,
  { label: string; symbol: string; color: string; gradient: string; code: string }
> = {
  gold: {
    label: 'Gold',
    symbol: 'Au',
    code: 'XAU',
    color: '#d8b45a',
    gradient: 'linear-gradient(135deg, #f4dc9a 0%, #c99b32 55%, #8d671c 100%)'
  },
  silver: {
    label: 'Silber',
    symbol: 'Ag',
    code: 'XAG',
    color: '#b9c2cf',
    gradient: 'linear-gradient(135deg, #eef2f7 0%, #aab5c3 55%, #77828f 100%)'
  },
  platinum: {
    label: 'Platin',
    symbol: 'Pt',
    code: 'XPT',
    color: '#9fb4c9',
    gradient: 'linear-gradient(135deg, #dbe8f3 0%, #92a9be 55%, #5f7488 100%)'
  }
}

export const CURRENCIES = ['EUR', 'USD', 'CHF', 'GBP'] as const
export type Currency = (typeof CURRENCIES)[number]

export const CURRENCY_LABELS: Record<Currency, string> = {
  EUR: 'Euro (€)',
  USD: 'US-Dollar ($)',
  CHF: 'Schweizer Franken (CHF)',
  GBP: 'Britisches Pfund (£)'
}

export const ITEM_KINDS = ['coin', 'bar'] as const
export type ItemKind = (typeof ITEM_KINDS)[number]

export const THEMES = ['dark', 'light', 'system'] as const
export type Theme = (typeof THEMES)[number]

export const LANGUAGES = ['de', 'en', 'es', 'fr'] as const
export type Language = (typeof LANGUAGES)[number]

export const LANGUAGE_LABELS: Record<Language, string> = {
  de: 'Deutsch',
  en: 'English',
  es: 'Español',
  fr: 'Français'
}

export const OVERVIEW_RANGES = ['1M', '3M', '6M', '1Y', '5Y', 'MAX'] as const
export type OverviewRange = (typeof OVERVIEW_RANGES)[number]

export const SOURCE_ADAPTERS = [
  'yahoo',
  'gold-api',
  'goldprice-org',
  'stooq',
  'generic-json',
  'generic-csv'
] as const
export type SourceAdapterId = (typeof SOURCE_ADAPTERS)[number]

export interface SourceConfig {
  id: string
  name: string
  adapter: SourceAdapterId
  enabled: boolean
  /** Lower number = higher priority. */
  priority: number
  options: Record<string, string>
}

export interface PurchaseInfo {
  /** ISO date (YYYY-MM-DD) */
  date: string
  /** Total amount paid, in purchaseCurrency. */
  total: number
  currency: Currency
}

export interface Holding {
  id: string
  name: string
  kind: ItemKind
  metal: Metal
  catalogId?: string
  quantity: number
  /** Fine metal content per unit, in grams. */
  fineWeightG: number
  /** 0..1, e.g. 0.9999 */
  purity: number
  /** Optional collector/dealer premium in percent, applied on top of melt value. */
  premiumPct: number
  /** How the current position value is derived. Defaults to melt value. */
  priceMode?: 'melt' | 'ask' | 'bid'
  purchase?: PurchaseInfo
  note?: string
  /** ISO datetime; used as start of the value history when no purchase date exists. */
  addedAt: string
}

export interface SaleRecord {
  id: string
  /** Sale date (YYYY-MM-DD). */
  date: string
  name: string
  kind: ItemKind
  metal: Metal
  catalogId?: string
  quantity: number
  /** Fine metal content per unit, in grams. */
  fineWeightG: number
  /** Total proceeds in the sale currency. */
  proceeds: number
  currency: Currency
  /** Price basis that was selected when the sale was recorded. */
  priceMode: 'melt' | 'ask' | 'bid'
  createdAt: string
}

export interface Settings {
  currency: Currency
  theme: Theme
  language: Language
  /** Auto-refresh interval in minutes; 0 disables auto-refresh. */
  refreshMinutes: number
  /** Load retail sale/buyback prices for catalog items from GOLD.DE. */
  retailEnabled: boolean
  /** Metals whose spot price cards are shown on the overview. */
  visibleMetals: Metal[]
  /** Time range used by the overview value chart. */
  overviewRange: OverviewRange
  /** Hours between automatic update checks; 0 disables automatic checks. */
  updateCheckHours: number
  /** Public JSON manifest or GitHub release endpoint used for update checks. */
  updateFeedUrl: string
  sources: SourceConfig[]
}

export type UpdateCheckErrorCode =
  | 'no-feed'
  | 'invalid-url'
  | 'http'
  | 'network'
  | 'invalid-manifest'

export interface UpdateCheckResult {
  checkedAt: string
  currentVersion: string
  feedUrl: string
  latestVersion?: string
  updateAvailable: boolean
  downloadUrl?: string
  notes?: string
  publishedAt?: string
  errorCode?: UpdateCheckErrorCode
  errorDetail?: string
}

export interface AppData {
  schemaVersion: 1
  createdAt: string
  updatedAt: string
  settings: Settings
  holdings: Holding[]
  sales: SaleRecord[]
}

/** One daily close, USD per troy ounce. */
export interface PricePoint {
  date: string
  value: number
}

/** One ECB reference rate, units of currency per USD. */
export interface FxPoint {
  date: string
  value: number
}

export interface PriceQuote {
  metal: Metal
  priceUsdOz: number
  previousCloseUsdOz?: number
  date: string
  sourceId: string
  sourceName: string
  fetchedAt: string
}

export interface PriceSeries {
  metal: Metal
  points: PricePoint[]
  sourceId: string
  sourceName: string
}

export interface FxSeries {
  currency: Currency
  points: FxPoint[]
}

export interface FetchWarning {
  sourceId?: string
  metal?: Metal
  catalogId?: string
  message: string
}

export interface QuotesResult {
  quotes: Partial<Record<Metal, PriceQuote>>
  warnings: FetchWarning[]
}

export interface HistoryResult {
  series: PriceSeries | null
  warnings: FetchWarning[]
}

export interface FxResult {
  series: Partial<Record<Currency, FxSeries>>
  warnings: FetchWarning[]
}

export interface RetailQuote {
  catalogId: string
  /** Best dealer sale price (what the dealer charges), EUR per unit. */
  ask: number
  /** Best dealer buyback price, EUR per unit. */
  bid?: number
  currency: 'EUR'
  date?: string
  sourceName: string
  url: string
  fetchedAt: string
}

export interface RetailRequestArgs {
  catalogIds: string[]
}

export interface RetailResult {
  quotes: Record<string, RetailQuote>
  warnings: FetchWarning[]
}

export interface VaultInfo {
  path: string
  name: string
}

export interface VaultSessionInfo {
  path: string
  data: AppData
}

export interface RecentVault {
  path: string
  name: string
  exists: boolean
}

export interface CreateVaultArgs {
  path: string
  password: string
  data: AppData
}

export interface UnlockVaultArgs {
  path: string
  password: string
}

export interface ChangePasswordArgs {
  currentPassword: string
  newPassword: string
  data: AppData
}

export interface HistoryRequestArgs {
  metal: Metal
  from: string
  to: string
  sources: SourceConfig[]
}

export interface QuotesRequestArgs {
  metals: Metal[]
  sources: SourceConfig[]
}

export interface FxRequestArgs {
  currencies: Currency[]
  from: string
  to: string
}

export interface FxLatestArgs {
  currencies: Currency[]
}

export interface SourceTestArgs {
  source: SourceConfig
  metal: Metal
}

export interface SourceTestResult {
  ok: boolean
  message: string
  priceUsdOz?: number
  date?: string
  kind?: 'current' | 'history'
  elapsedMs?: number
}

export const TROY_OUNCE_GRAMS = 31.1034768

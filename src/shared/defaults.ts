import { METALS, type AppData, type Holding, type Settings, type SourceConfig } from './types'
import { catalogItem } from './catalog'
import { DEFAULT_UPDATE_FEED_URL } from './update'

export const DEFAULT_SOURCES: SourceConfig[] = [
  {
    id: 'yahoo-finance',
    name: 'Yahoo Finance',
    adapter: 'yahoo',
    enabled: true,
    priority: 10,
    options: {
      symbolGold: 'GC=F',
      symbolSilver: 'SI=F',
      symbolPlatinum: 'PL=F'
    }
  },
  {
    id: 'gold-api',
    name: 'Gold-API.com',
    adapter: 'gold-api',
    enabled: true,
    priority: 20,
    options: {
      baseUrl: 'https://api.gold-api.com'
    }
  },
  {
    id: 'goldprice-org',
    name: 'Goldprice.org',
    adapter: 'goldprice-org',
    enabled: true,
    priority: 30,
    options: {}
  },
  {
    id: 'stooq',
    name: 'Stooq (CSV)',
    adapter: 'stooq',
    enabled: false,
    priority: 40,
    options: {
      symbolGold: 'xauusd',
      symbolSilver: 'xagusd',
      symbolPlatinum: 'xptusd'
    }
  }
]

export function defaultSettings(): Settings {
  return {
    currency: 'EUR',
    theme: 'dark',
    language: 'en',
    refreshMinutes: 15,
    retailEnabled: true,
    visibleMetals: [...METALS],
    overviewRange: '3M',
    updateCheckHours: 24,
    updateFeedUrl: DEFAULT_UPDATE_FEED_URL,
    sources: DEFAULT_SOURCES.map((source) => ({
      ...source,
      options: { ...source.options }
    }))
  }
}

export function createEmptyData(): AppData {
  const now = new Date().toISOString()
  return {
    schemaVersion: 1,
    createdAt: now,
    updatedAt: now,
    settings: defaultSettings(),
    holdings: [],
    sales: []
  }
}

function holdingFromCatalog(
  catalogId: string,
  quantity: number,
  purchase?: { date: string; total: number }
): Holding {
  const entry = catalogItem(catalogId)
  if (!entry) throw new Error(`Unbekannter Katalogartikel: ${catalogId}`)
  return {
    id: `demo-${catalogId}`,
    name: entry.name,
    kind: entry.kind,
    metal: entry.metal,
    catalogId: entry.id,
    quantity,
    fineWeightG: entry.fineWeightG,
    purity: entry.purity,
    premiumPct: 0,
    priceMode: 'ask',
    addedAt: purchase?.date ? `${purchase.date}T12:00:00.000Z` : new Date().toISOString(),
    purchase: purchase
      ? { date: purchase.date, total: purchase.total, currency: 'EUR' }
      : undefined
  }
}

/** Demo portfolio used by the empty-state button and for development screenshots. */
export function createSampleData(): AppData {
  const data = createEmptyData()
  data.holdings = [
    holdingFromCatalog('gold-krugerrand-1oz', 2, { date: '2019-05-14', total: 3620 }),
    holdingFromCatalog('gold-bar-100g', 1, { date: '2021-11-02', total: 5480 }),
    holdingFromCatalog('silver-maple-1oz', 25, { date: '2020-03-18', total: 512 }),
    holdingFromCatalog('silver-bar-1000g', 1, { date: '2022-08-09', total: 742 }),
    holdingFromCatalog('platinum-maple-1oz', 1, { date: '2023-02-21', total: 1035 })
  ]
  return data
}

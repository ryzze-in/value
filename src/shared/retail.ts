import type { Metal } from './types'

export interface GoldDeReference {
  source: 'goldde'
  url: string
  unit: string
}

const GOLD_COINS = 'https://www.gold.de/kaufen/goldmuenzen'
const SILVER_COINS = 'https://www.gold.de/kaufen/silbermuenzen'
const PLATINUM_COINS = 'https://www.gold.de/kaufen/platinmuenzen'
const GOLD_BARS = 'https://www.gold.de/kaufen/goldbarren'
const SILVER_BARS = 'https://www.gold.de/kaufen/silberbarren'
const PLATINUM_BARS = 'https://www.gold.de/kaufen/platinbarren/'

function reference(url: string, unit: string): GoldDeReference {
  return { source: 'goldde', url, unit }
}

function coin(base: string, slug: string, unit: string): GoldDeReference {
  return reference(`${base}/${slug}/`, unit)
}

function bar(base: string, slug: string, unit: string): GoldDeReference {
  return reference(`${base}/${slug}/`, unit)
}

/**
 * Zuordnung der Katalogpositionen zu GOLD.DE-Produktseiten. Die Einheit wird als
 * `stkl`-Parameter übergeben, weil die Seite sonst die Standardstückelung zeigt.
 */
export const GOLD_DE_REFERENCES: Record<string, GoldDeReference> = {
  // Goldmünzen
  'gold-krugerrand-1oz': coin(GOLD_COINS, 'kruegerrand', '1 oz'),
  'gold-krugerrand-12oz': coin(GOLD_COINS, 'kruegerrand', '1/2 oz'),
  'gold-krugerrand-14oz': coin(GOLD_COINS, 'kruegerrand', '1/4 oz'),
  'gold-krugerrand-110oz': coin(GOLD_COINS, 'kruegerrand', '1/10 oz'),
  'gold-maple-1oz': coin(GOLD_COINS, 'maple-leaf', '1 oz'),
  'gold-maple-12oz': coin(GOLD_COINS, 'maple-leaf', '1/2 oz'),
  'gold-maple-14oz': coin(GOLD_COINS, 'maple-leaf', '1/4 oz'),
  'gold-maple-110oz': coin(GOLD_COINS, 'maple-leaf', '1/10 oz'),
  'gold-arche-noah-1oz': coin(GOLD_COINS, 'arche-noah', '1 oz'),
  'gold-arche-noah-12oz': coin(GOLD_COINS, 'arche-noah', '1/2 oz'),
  'gold-arche-noah-14oz': coin(GOLD_COINS, 'arche-noah', '1/4 oz'),
  'gold-eagle-1oz': coin(GOLD_COINS, 'american-eagle', '1 oz'),
  'gold-eagle-12oz': coin(GOLD_COINS, 'american-eagle', '1/2 oz'),
  'gold-eagle-14oz': coin(GOLD_COINS, 'american-eagle', '1/4 oz'),
  'gold-eagle-110oz': coin(GOLD_COINS, 'american-eagle', '1/10 oz'),
  'gold-philharmonic-1oz': coin(GOLD_COINS, 'wiener-philharmoniker', '1 oz'),
  'gold-philharmonic-12oz': coin(GOLD_COINS, 'wiener-philharmoniker', '1/2 oz'),
  'gold-philharmonic-14oz': coin(GOLD_COINS, 'wiener-philharmoniker', '1/4 oz'),
  'gold-philharmonic-110oz': coin(GOLD_COINS, 'wiener-philharmoniker', '1/10 oz'),
  'gold-britannia-1oz': coin(GOLD_COINS, 'britannia', '1 oz'),
  'gold-britannia-12oz': coin(GOLD_COINS, 'britannia', '1/2 oz'),
  'gold-britannia-14oz': coin(GOLD_COINS, 'britannia', '1/4 oz'),
  'gold-britannia-110oz': coin(GOLD_COINS, 'britannia', '1/10 oz'),
  'gold-kangaroo-1oz': coin(GOLD_COINS, 'kaenguru', '1 oz'),
  'gold-buffalo-1oz': coin(GOLD_COINS, 'buffalo', '1 oz'),
  'gold-panda-30g': coin(GOLD_COINS, 'china-panda', '30 g'),
  'gold-panda-1oz': coin(GOLD_COINS, 'china-panda', '1 oz'),
  'gold-sovereign': coin(GOLD_COINS, 'sovereign', '7,32 g'),
  'gold-half-sovereign': coin(GOLD_COINS, 'sovereign', '3,66 g'),
  'gold-ducat': coin(GOLD_COINS, 'dukaten', '3,44 g'),
  'gold-krone-20': coin(GOLD_COINS, 'kronen', '6,1 g'),
  'gold-krone-100': coin(GOLD_COINS, 'kronen', '30,49 g'),
  'gold-vreneli-20': coin(GOLD_COINS, 'vreneli', '5,81 g'),
  'gold-vreneli-10': coin(GOLD_COINS, 'vreneli', '2,9 g'),

  // Goldbarren
  'gold-bar-1g': bar(GOLD_BARS, '1-gramm', '1 g'),
  'gold-bar-2g': bar(GOLD_BARS, '2-gramm', '2 g'),
  'gold-bar-5g': bar(GOLD_BARS, '5-gramm', '5 g'),
  'gold-bar-10g': bar(GOLD_BARS, '10-gramm', '10 g'),
  'gold-bar-20g': bar(GOLD_BARS, '20-gramm', '20 g'),
  'gold-bar-50g': bar(GOLD_BARS, '50-gramm', '50 g'),
  'gold-bar-100g': bar(GOLD_BARS, '100-gramm', '100 g'),
  'gold-bar-250g': bar(GOLD_BARS, '250-gramm', '250 g'),
  'gold-bar-500g': bar(GOLD_BARS, '500-gramm', '500 g'),
  'gold-bar-1000g': bar(GOLD_BARS, '1kg', '1 kg'),
  'gold-bar-1oz': bar(GOLD_BARS, '1-oz', '1 oz'),

  // Silbermünzen
  'silver-maple-1oz': coin(SILVER_COINS, 'maple-leaf', '1 oz'),
  'silver-arche-noah-1oz': coin(SILVER_COINS, 'arche-noah', '1 oz'),
  'silver-arche-noah-12oz': coin(SILVER_COINS, 'arche-noah', '1/2 oz'),
  'silver-arche-noah-14oz': coin(SILVER_COINS, 'arche-noah', '1/4 oz'),
  'silver-arche-noah-5oz': coin(SILVER_COINS, 'arche-noah', '5 oz'),
  'silver-arche-noah-10oz': coin(SILVER_COINS, 'arche-noah', '10 oz'),
  'silver-arche-noah-1kg': coin(SILVER_COINS, 'arche-noah', '1 kg'),
  'silver-eagle-1oz': coin(SILVER_COINS, 'american-eagle', '1 oz'),
  'silver-philharmonic-1oz': coin(SILVER_COINS, 'wiener-philharmoniker', '1 oz'),
  'silver-britannia-1oz': coin(SILVER_COINS, 'britannia', '1 oz'),
  'silver-kookaburra-1oz': coin(SILVER_COINS, 'kookaburra', '1 oz'),
  'silver-koala-1oz': coin(SILVER_COINS, 'koala', '1 oz'),
  'silver-panda-30g': coin(SILVER_COINS, 'china-panda', '30 g'),
  'silver-krugerrand-1oz': coin(SILVER_COINS, 'kruegerrand-silber', '1 oz'),

  // Silberbarren
  'silver-bar-1oz': bar(SILVER_BARS, '1-oz', '1 oz'),
  'silver-bar-50g': bar(SILVER_BARS, '50-gramm', '50 g'),
  'silver-bar-100g': bar(SILVER_BARS, '100-gramm', '100 g'),
  'silver-bar-250g': bar(SILVER_BARS, '250-gramm', '250 g'),
  'silver-bar-500g': bar(SILVER_BARS, '500-gramm', '500 g'),
  'silver-bar-1000g': bar(SILVER_BARS, '1000-gramm', '1 kg'),

  // Platinmünzen
  'platinum-maple-1oz': coin(PLATINUM_COINS, 'maple-leaf', '1 oz'),
  'platinum-eagle-1oz': coin(PLATINUM_COINS, 'american-eagle-platin', '1 oz'),
  'platinum-britannia-1oz': coin(PLATINUM_COINS, 'britannia', '1 oz'),
  'platinum-philharmonic-1oz': coin(PLATINUM_COINS, 'wiener-philharmoniker', '1 oz'),

  // Platinbarren (250 g ist bei GOLD.DE nicht gelistet)
  'platinum-bar-1oz': reference(PLATINUM_BARS, '1 oz'),
  'platinum-bar-50g': reference(PLATINUM_BARS, '50 g'),
  'platinum-bar-100g': reference(PLATINUM_BARS, '100 g'),
  'platinum-bar-500g': reference(PLATINUM_BARS, '500 g'),
  'platinum-bar-1000g': reference(PLATINUM_BARS, '1 kg')
}

export function goldDeReference(catalogId: string | undefined): GoldDeReference | undefined {
  if (!catalogId) return undefined
  return GOLD_DE_REFERENCES[catalogId]
}

export function hasGoldDeReference(catalogId: string | undefined): boolean {
  return goldDeReference(catalogId) !== undefined
}

export function goldDeUrl(reference: GoldDeReference): string {
  const separator = reference.url.includes('?') ? '&' : '?'
  return `${reference.url}${separator}stkl=${encodeURIComponent(reference.unit)}`
}

export interface GoldDePrice {
  ask: number
  bid?: number
  unit: string
  date?: string
  offerCount: number
}

function normalizedUnit(value: string): string {
  return value
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/\s*,\s*/g, ',')
    .trim()
    .toLowerCase()
}

function offerUnit(row: string): string | undefined {
  const match = row.match(/pv-stkl[^>]*>\s*(?:Einheit|Gewicht):\s*([^<]+)/i)
  return match?.[1]?.trim()
}

function offerFlags(row: string): string[] {
  return [...row.matchAll(/pVsuvTXT[^>]*>([^<]*)/g)].map((match) => match[1]?.trim() ?? '')
}

const EXCLUDED_ASK_FLAGS = /2\.\s*Wahl|gebraucht|beschädigt|proof|polierte|gilded|privy/i
const EXCLUDED_BID_FLAGS = /2\.\s*Wahl|beschädigt|proof|polierte|gilded|privy/i

export function parseGoldDePage(html: string, expectedUnit: string): GoldDePrice {
  const unit = normalizedUnit(expectedUnit)
  const pageUnit = html.match(/id="cha_stueckelung" value="([^"]*)"/)?.[1]
  if (pageUnit && normalizedUnit(pageUnit) !== unit) {
    throw new Error(
      `GOLD.DE hat die Einheit ${expectedUnit} nicht geliefert (erhalten: ${pageUnit}).`
    )
  }

  const rows = html
    .split(/(?=<div class="pv-row)/)
    .filter((row) => row.includes('preis='))
  const offers: Array<{ ask: number; bid?: number; flags: string[] }> = []

  for (const row of rows) {
    const priceMatch = row.match(/preis=([\d.]+)&preis_ankauf=([\d.]+)/)
    if (!priceMatch) continue
    const rowUnit = offerUnit(row)
    if (!rowUnit || normalizedUnit(rowUnit) !== unit) continue
    const ask = Number(priceMatch[1])
    const bidRaw = Number(priceMatch[2])
    if (!Number.isFinite(ask) || ask <= 0) continue
    offers.push({
      ask,
      ...(Number.isFinite(bidRaw) && bidRaw > 0 ? { bid: bidRaw } : {}),
      flags: offerFlags(row)
    })
  }

  if (offers.length === 0) {
    throw new Error(`Für ${expectedUnit} wurden keine Händlerangebote gefunden.`)
  }

  const filteredAsks = offers.filter(
    (offer) => !offer.flags.some((flag) => EXCLUDED_ASK_FLAGS.test(flag))
  )
  const askOffers = filteredAsks.length > 0 ? filteredAsks : offers
  const ask = Math.min(...askOffers.map((offer) => offer.ask))

  const filteredBids = offers.filter(
    (offer) => offer.bid !== undefined && !offer.flags.some((flag) => EXCLUDED_BID_FLAGS.test(flag))
  )
  const bidCandidates = (filteredBids.length > 0 ? filteredBids : offers)
    .map((offer) => offer.bid)
    .filter((value): value is number => value !== undefined && value > 0)
  const plausibleBids = bidCandidates.filter((value) => value <= ask * 1.1)
  const bid = plausibleBids.length > 0 ? Math.max(...plausibleBids) : undefined

  const dateMatch = html.match(/Preise zuletzt geladen:\s*(\d{2})\.(\d{2})\.(\d{4})/)
  const date = dateMatch ? `${dateMatch[3]}-${dateMatch[2]}-${dateMatch[1]}` : undefined

  return {
    ask,
    ...(bid !== undefined ? { bid } : {}),
    unit: expectedUnit,
    ...(date ? { date } : {}),
    offerCount: offers.length
  }
}

export function referenceMetal(catalogId: string): Metal | undefined {
  if (catalogId.startsWith('silver-')) return 'silver'
  if (catalogId.startsWith('platinum-')) return 'platinum'
  if (catalogId.startsWith('gold-')) return 'gold'
  return undefined
}

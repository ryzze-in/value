import { describe, expect, it } from 'vitest'
import { TROY_OUNCE_GRAMS, type FxPoint, type Holding, type PricePoint } from '../src/shared/types'
import {
  computeHistory,
  computeSummary,
  convertCurrency,
  downsample,
  fxRateAt,
  normalizePoints,
  seriesChange,
  seriesSince,
  valueAt,
  type FxSeriesMap,
  type RetailQuoteMap
} from '../src/shared/valuation'

const eurRates: FxPoint[] = [
  { date: '2024-01-01', value: 0.9 },
  { date: '2024-01-02', value: 0.91 }
]

const chfRates: FxPoint[] = [{ date: '2024-01-01', value: 0.8 }]

const fx: FxSeriesMap = {
  EUR: eurRates,
  CHF: chfRates
}

const goldPrices: PricePoint[] = [
  { date: '2024-01-01', value: 1800 },
  { date: '2024-01-02', value: 1900 },
  { date: '2024-01-03', value: 2000 }
]

function holding(overrides: Partial<Holding> = {}): Holding {
  return {
    id: 'h1',
    name: 'Krügerrand 1 oz',
    kind: 'coin',
    metal: 'gold',
    quantity: 1,
    fineWeightG: TROY_OUNCE_GRAMS,
    purity: 0.9167,
    premiumPct: 0,
    addedAt: '2024-01-01T12:00:00.000Z',
    ...overrides
  }
}

describe('series helpers', () => {
  it('forward-fills the last known value', () => {
    expect(valueAt(goldPrices, '2024-01-02')).toBe(1900)
    expect(valueAt(goldPrices, '2024-02-15')).toBe(2000)
    expect(valueAt(goldPrices, '2023-12-31')).toBeUndefined()
  })

  it('sorts and deduplicates points', () => {
    const points = normalizePoints([
      { date: '2024-01-03', value: 3 },
      { date: '2024-01-01', value: 1 },
      { date: '2024-01-03', value: 4 },
      { date: '2024-01-02', value: 0 }
    ])
    expect(points).toEqual([
      { date: '2024-01-01', value: 1 },
      { date: '2024-01-03', value: 4 }
    ])
  })

  it('converts currencies through USD', () => {
    expect(convertCurrency(100, 'USD', 'EUR', '2024-01-01', fx)).toBeCloseTo(90)
    expect(convertCurrency(100, 'CHF', 'EUR', '2024-01-01', fx)).toBeCloseTo(112.5)
    expect(convertCurrency(100, 'EUR', 'EUR', '2024-01-01', fx)).toBe(100)
    expect(fxRateAt('USD', '2024-01-01', fx)).toBe(1)
  })

  it('downsamples while preserving first and last points', () => {
    const points = Array.from({ length: 100 }, (_, index) => ({
      date: `2024-01-${String((index % 28) + 1).padStart(2, '0')}`,
      value: index
    }))
    const sampled = downsample(points, 10)
    expect(sampled).toHaveLength(10)
    expect(sampled[0]).toBe(points[0])
    expect(sampled[sampled.length - 1]).toBe(points[points.length - 1])
  })

  it('filters a series from the selected range start', () => {
    const filtered = seriesSince(goldPrices, '2024-01-02')
    expect(filtered.map((point) => point.date)).toEqual(['2024-01-02', '2024-01-03'])
  })

  it('calculates percentage and absolute change over a series', () => {
    const change = seriesChange([{ value: 100 }, { value: 110 }])
    expect(change?.first).toBe(100)
    expect(change?.last).toBe(110)
    expect(change?.changeAbs).toBe(10)
    expect(change?.changePct).toBeCloseTo(10)
    expect(seriesChange([{ value: 200 }, { value: 170 }])?.changePct).toBeCloseTo(-15)
    expect(seriesChange([{ value: 100 }])).toBeUndefined()
    expect(seriesChange([{ value: 0 }, { value: 100 }])).toBeUndefined()
  })
})

describe('portfolio summary', () => {
  const quotes = {
    gold: {
      metal: 'gold' as const,
      priceUsdOz: 2000,
      previousCloseUsdOz: 1900,
      date: '2024-01-03',
      sourceId: 'test',
      sourceName: 'Test',
      fetchedAt: '2024-01-03T12:00:00Z'
    }
  }

  it('calculates value, gain and day change', () => {
    const item = holding({
      quantity: 2,
      premiumPct: 10,
      purchase: { date: '2024-01-01', total: 3000, currency: 'EUR' }
    })
    const summary = computeSummary({
      holdings: [item],
      quotes,
      prices: { gold: goldPrices },
      fx,
      displayCurrency: 'EUR',
      date: '2024-01-03'
    })

    expect(summary.currentValue).toBeCloseTo(4004)
    expect(summary.invested).toBeCloseTo(3000)
    expect(summary.gain).toBeCloseTo(1004)
    expect(summary.gainPct).toBeCloseTo((1004 / 3000) * 100)
    expect(summary.dayChange).toBeCloseTo(200.2)
    expect(summary.dayChangePct).toBeCloseTo((200.2 / 3803.8) * 100)
    expect(summary.fineWeightByMetal.gold).toBeCloseTo(2 * TROY_OUNCE_GRAMS)
  })

  it('does not report a total gain when one purchase cannot be converted', () => {
    const item = holding({
      purchase: { date: '2024-01-01', total: 1000, currency: 'GBP' }
    })
    const summary = computeSummary({
      holdings: [item],
      quotes,
      prices: { gold: goldPrices },
      fx,
      displayCurrency: 'EUR',
      date: '2024-01-03'
    })
    expect(summary.invested).toBe(0)
    expect(summary.gain).toBeUndefined()
  })

  it('uses the GOLD.DE retail price when configured', () => {
    const item = holding({
      quantity: 2,
      catalogId: 'gold-maple-1oz',
      priceMode: 'ask',
      premiumPct: 10,
      purchase: { date: '2024-01-01', total: 3000, currency: 'EUR' }
    })
    const retail: RetailQuoteMap = {
      'gold-maple-1oz': {
        catalogId: 'gold-maple-1oz',
        ask: 3500,
        bid: 3300,
        currency: 'EUR',
        sourceName: 'GOLD.DE',
        url: 'https://www.gold.de/kaufen/goldmuenzen/maple-leaf/',
        fetchedAt: '2024-01-03T12:00:00Z'
      }
    }
    const summary = computeSummary({
      holdings: [item],
      quotes,
      prices: { gold: goldPrices },
      fx,
      displayCurrency: 'EUR',
      date: '2024-01-03',
      retail
    })

    expect(summary.currentValue).toBeCloseTo(7000)
    expect(summary.gain).toBeCloseTo(4000)
    expect(summary.dayChange).toBeCloseTo(350)
  })

  it('uses the retail price automatically for catalog holdings without explicit mode', () => {
    const item = holding({
      catalogId: 'gold-maple-1oz',
      purchase: { date: '2024-01-01', total: 3000, currency: 'EUR' }
    })
    const retail: RetailQuoteMap = {
      'gold-maple-1oz': {
        catalogId: 'gold-maple-1oz',
        ask: 3500,
        currency: 'EUR',
        sourceName: 'GOLD.DE',
        url: 'https://www.gold.de/kaufen/goldmuenzen/maple-leaf/',
        fetchedAt: '2024-01-03T12:00:00Z'
      }
    }
    const summary = computeSummary({
      holdings: [item],
      quotes,
      prices: { gold: goldPrices },
      fx,
      displayCurrency: 'EUR',
      date: '2024-01-03',
      retail
    })
    expect(summary.currentValue).toBeCloseTo(3500)
  })
})

describe('value history', () => {
  it('starts at the purchase date and keeps the known cost as a step line', () => {
    const item = holding({
      quantity: 1,
      purchase: { date: '2024-01-02', total: 1700, currency: 'EUR' }
    })
    const points = computeHistory({
      holdings: [item],
      prices: { gold: goldPrices },
      fx,
      displayCurrency: 'EUR',
      from: '2024-01-01',
      to: '2024-01-03',
      includeInvested: true
    })

    expect(points.map((point) => point.date)).toEqual(['2024-01-02', '2024-01-03'])
    expect(points[0]?.value).toBeCloseTo(1900 * 0.91)
    expect(points[1]?.value).toBeCloseTo(2000 * 0.91)
    expect(points[0]?.invested).toBeCloseTo(1700)
    expect(points[1]?.invested).toBeCloseTo(1700)
  })

  it('uses addedAt when no purchase date exists', () => {
    const item = holding({ addedAt: '2024-01-03T09:00:00.000Z' })
    const points = computeHistory({
      holdings: [item],
      prices: { gold: goldPrices },
      fx,
      displayCurrency: 'EUR',
      from: '2024-01-01',
      to: '2024-01-03'
    })
    expect(points).toHaveLength(1)
    expect(points[0]?.date).toBe('2024-01-03')
    expect(points[0]?.invested).toBeUndefined()
  })

  it('applies the current retail premium to the historical melt value', () => {
    const item = holding({
      catalogId: 'gold-maple-1oz',
      priceMode: 'ask',
      purchase: { date: '2024-01-02', total: 1700, currency: 'EUR' }
    })
    const retail: RetailQuoteMap = {
      'gold-maple-1oz': {
        catalogId: 'gold-maple-1oz',
        ask: 3500,
        currency: 'EUR',
        sourceName: 'GOLD.DE',
        url: 'https://www.gold.de/kaufen/goldmuenzen/maple-leaf/',
        fetchedAt: '2024-01-03T12:00:00Z'
      }
    }
    const points = computeHistory({
      holdings: [item],
      prices: { gold: goldPrices },
      fx,
      displayCurrency: 'EUR',
      from: '2024-01-02',
      to: '2024-01-03',
      retail,
      includeInvested: true
    })
    const factor = 3500 / (2000 * 0.91)
    expect(points[0]?.value).toBeCloseTo(1900 * 0.91 * factor)
    expect(points[1]?.value).toBeCloseTo(3500)
    expect(points[1]?.invested).toBeCloseTo(1700)
  })
})

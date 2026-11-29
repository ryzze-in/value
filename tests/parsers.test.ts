import { describe, expect, it } from 'vitest'
import { getAdapter } from '../src/shared/sources/adapters'
import { applyUrlTokens } from '../src/shared/sources/utils'
import type { SourceConfig } from '../src/shared/types'

const yahooSource: SourceConfig = {
  id: 'yahoo',
  name: 'Yahoo',
  adapter: 'yahoo',
  enabled: true,
  priority: 10,
  options: {}
}

const yahooPayload = JSON.stringify({
  chart: {
    result: [
      {
        meta: {
          regularMarketPrice: 3668.5,
          regularMarketTime: 1795789800,
          chartPreviousClose: 3651.4
        },
        timestamp: [1795410000, 1795496400, 1795582800, 1795789800],
        indicators: {
          quote: [
            {
              close: [3651.4, 3561.9, 3535.8, 3668.5]
            }
          ]
        }
      }
    ],
    error: null
  }
})

describe('Yahoo Finance parser', () => {
  const adapter = getAdapter('yahoo')

  it('parses daily closes', () => {
    const points = adapter.parseHistory(
      yahooSource,
      'gold',
      yahooPayload,
      '2026-11-20',
      '2026-11-30'
    )
    expect(points).toHaveLength(4)
    expect(points[0]?.value).toBe(3651.4)
    expect(points[3]?.value).toBe(3668.5)
    expect(points[0]?.date).toBe('2026-11-23')
  })

  it('uses the previous trading day, not the range start, as previous close', () => {
    const quote = adapter.parseCurrent(yahooSource, 'gold', yahooPayload)
    expect(quote.priceUsdOz).toBe(3668.5)
    expect(quote.previousCloseUsdOz).toBe(3535.8)
    expect(quote.date).toBe('2026-11-27')
  })
})

describe('Gold-API parser', () => {
  const adapter = getAdapter('gold-api')
  const source: SourceConfig = {
    id: 'gold',
    name: 'Gold-API',
    adapter: 'gold-api',
    enabled: true,
    priority: 10,
    options: {}
  }

  it('reads price and date', () => {
    const quote = adapter.parseCurrent(
      source,
      'silver',
      JSON.stringify({
        price: 43.702,
        updatedAt: '2026-11-29T19:04:58Z'
      })
    )
    expect(quote.priceUsdOz).toBe(43.702)
    expect(quote.date).toBe('2026-11-29')
  })
})

describe('Goldprice.org parser', () => {
  const adapter = getAdapter('goldprice-org')
  const source: SourceConfig = {
    id: 'gpo',
    name: 'Goldprice',
    adapter: 'goldprice-org',
    enabled: true,
    priority: 10,
    options: {}
  }

  it('reads gold and previous close', () => {
    const quote = adapter.parseCurrent(
      source,
      'gold',
      JSON.stringify({
        ts: 1795979102398,
        items: [{ xauPrice: 3653.975, xauClose: 3568.635, xagPrice: 43.7452 }]
      })
    )
    expect(quote.priceUsdOz).toBe(3653.975)
    expect(quote.previousCloseUsdOz).toBe(3568.635)
  })
})

describe('Stooq CSV parser', () => {
  const adapter = getAdapter('stooq')
  const source: SourceConfig = {
    id: 'stooq',
    name: 'Stooq',
    adapter: 'stooq',
    enabled: true,
    priority: 10,
    options: {}
  }

  it('parses date and close columns', () => {
    const body = [
      'Date,Open,High,Low,Close,Volume',
      '2026-11-25,3600,3700,3500,3650,10',
      '2026-11-26,3650,3700,3500,3660,20'
    ].join('\n')
    const points = adapter.parseHistory(source, 'gold', body, '2026-11-01', '2026-11-30')
    expect(points).toEqual([
      { date: '2026-11-25', value: 3650 },
      { date: '2026-11-26', value: 3660 }
    ])
  })

  it('reports Cloudflare HTML instead of silently returning nothing', () => {
    expect(() =>
      adapter.parseHistory(source, 'gold', '<!DOCTYPE html><html></html>', '2026-11-01', '2026-11-30')
    ).toThrow(/HTML-Seite/)
  })
})

describe('generic JSON source', () => {
  const adapter = getAdapter('generic-json')
  const source: SourceConfig = {
    id: 'custom',
    name: 'Custom',
    adapter: 'generic-json',
    enabled: true,
    priority: 10,
    options: {
      historyUrl: 'https://example.test/{metal}?from={from}&to={to}',
      historyPath: 'data',
      datePath: 'date',
      valuePath: 'price',
      unit: 'g',
      dateFormat: 'auto',
      metals: 'gold'
    }
  }

  it('converts a price per gram to USD per troy ounce', () => {
    const points = adapter.parseHistory(
      source,
      'gold',
      JSON.stringify({ data: [{ date: '2026-11-20', price: 100 }] }),
      '2026-11-01',
      '2026-11-30'
    )
    expect(points[0]?.value).toBeCloseTo(3110.34768, 4)
  })

  it('filters unsupported metals', () => {
    expect(adapter.buildHistory(source, 'silver', '2026-11-01', '2026-11-30')).toBeNull()
  })
})

describe('generic CSV source', () => {
  const adapter = getAdapter('generic-csv')
  const source: SourceConfig = {
    id: 'csv',
    name: 'CSV',
    adapter: 'generic-csv',
    enabled: true,
    priority: 10,
    options: {
      historyUrl: 'https://example.test/history',
      delimiter: ';',
      hasHeader: 'true',
      dateColumn: 'Datum',
      valueColumn: 'Preis',
      dateFormat: 'dd.mm.yyyy',
      unit: 'oz',
      metals: 'gold,silver,platinum'
    }
  }

  it('parses semicolon CSV with German dates and decimals', () => {
    const points = adapter.parseHistory(
      source,
      'gold',
      'Datum;Preis\n20.11.2026;3.653,50\n23.11.2026;3.700,00\n',
      '2026-11-01',
      '2026-11-30'
    )
    expect(points).toEqual([
      { date: '2026-11-20', value: 3653.5 },
      { date: '2026-11-23', value: 3700 }
    ])
  })
})

describe('URL token replacement', () => {
  it('replaces metal and date placeholders', () => {
    const url = applyUrlTokens(
      'https://example.test/{metal}/{metalLower}?from={from}&to={to}&u={fromUnix}',
      'silver',
      '2026-11-01',
      '2026-11-30',
      {
        gold: 'XAU',
        silver: 'XAG',
        platinum: 'XPT'
      }
    )
    expect(url).toContain('/XAG/silver?')
    expect(url).toContain('from=2026-11-01')
    expect(url).toContain('to=2026-11-30')
  })
})

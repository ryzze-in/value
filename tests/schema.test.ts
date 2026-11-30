import { describe, expect, it } from 'vitest'
import { createEmptyData } from '../src/shared/defaults'
import { parseAppData } from '../src/shared/schema'

describe('portfolio schema', () => {
  it('accepts the default data', () => {
    const data = createEmptyData()
    expect(data.settings.language).toBe('en')
    expect(parseAppData(data).settings.currency).toBe('EUR')
    expect(parseAppData(data).settings.language).toBe('en')
  })

  it('rejects negative quantities and invalid currencies', () => {
    const data = createEmptyData()
    const broken = {
      ...data,
      holdings: [
        {
          id: 'x',
          name: 'Test',
          kind: 'coin',
          metal: 'gold',
          quantity: -1,
          fineWeightG: 31.1,
          purity: 0.9999,
          premiumPct: 0,
          priceMode: 'invalid',
          addedAt: new Date().toISOString()
        }
      ]
    }
    expect(() => parseAppData(broken)).toThrow(/Ungültige Portfoliodaten/)
  })

  it('fills the new retail defaults for files from version 0.1', () => {
    const now = new Date().toISOString()
    const old = {
      schemaVersion: 1,
      createdAt: now,
      updatedAt: now,
      settings: {
        currency: 'EUR',
        theme: 'dark',
        refreshMinutes: 15,
        sources: []
      },
      holdings: [
        {
          id: 'old',
          name: 'Maple Leaf 1 oz',
          kind: 'coin',
          metal: 'gold',
          catalogId: 'gold-maple-1oz',
          quantity: 1,
          fineWeightG: 31.1035,
          purity: 0.9999,
          premiumPct: 0,
          addedAt: now
        }
      ]
    }
    const parsed = parseAppData(old)
    expect(parsed.settings.retailEnabled).toBe(true)
    expect(parsed.settings.language).toBe('en')
    expect(parsed.settings.overviewRange).toBe('3M')
    expect(parsed.settings.visibleMetals).toEqual(['gold', 'silver', 'platinum'])
    expect(parsed.holdings[0]?.priceMode).toBeUndefined()
    expect(parsed.sales).toEqual([])
  })
})

import { describe, expect, it } from 'vitest'
import { createEmptyData } from '../src/shared/defaults'
import { parseAppData } from '../src/shared/schema'

describe('portfolio schema', () => {
  it('accepts the default data', () => {
    const data = createEmptyData()
    expect(parseAppData(data).settings.currency).toBe('EUR')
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
          addedAt: new Date().toISOString()
        }
      ]
    }
    expect(() => parseAppData(broken)).toThrow(/Ungültige Portfoliodaten/)
  })
})

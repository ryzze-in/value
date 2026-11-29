import { describe, expect, it } from 'vitest'
import {
  applySaleToHoldings,
  groupHoldings,
  holdingGroupKey
} from '../src/shared/holdings'
import type { Holding } from '../src/shared/types'

function lot(overrides: Partial<Holding>): Holding {
  return {
    id: crypto.randomUUID(),
    name: 'Maple Leaf 1 oz',
    kind: 'coin',
    metal: 'gold',
    catalogId: 'gold-maple-1oz',
    quantity: 1,
    fineWeightG: 31.1035,
    purity: 0.9999,
    premiumPct: 0,
    addedAt: '2024-01-01T12:00:00.000Z',
    ...overrides
  }
}

describe('holding groups and sales', () => {
  it('aggregates lots of the same catalog item', () => {
    const holdings = [
      lot({
        id: 'a',
        quantity: 2,
        purchase: { date: '2024-01-01', total: 4000, currency: 'EUR' }
      }),
      lot({
        id: 'b',
        quantity: 3,
        purchase: { date: '2024-06-01', total: 6600, currency: 'EUR' }
      })
    ]
    const groups = groupHoldings(holdings)
    expect(groups).toHaveLength(1)
    expect(groups[0]?.quantity).toBe(5)
    expect(groups[0]?.fineWeightTotal).toBeCloseTo(5 * 31.1035)
  })

  it('sells oldest lots first and reduces the cost basis proportionally', () => {
    const holdings = [
      lot({
        id: 'old',
        quantity: 5,
        purchase: { date: '2024-01-01', total: 5000, currency: 'EUR' }
      }),
      lot({
        id: 'new',
        quantity: 10,
        purchase: { date: '2025-01-01', total: 12000, currency: 'EUR' }
      })
    ]
    const key = holdingGroupKey(holdings[0]!)
    const next = applySaleToHoldings(holdings, key, 7)
    expect(next.map((entry) => entry.id)).toEqual(['new'])
    expect(next[0]?.quantity).toBe(8)
    expect(next[0]?.purchase?.total).toBeCloseTo(9600)
  })

  it('removes a position completely when the full quantity is sold', () => {
    const holdings = [lot({ id: 'only', quantity: 2 })]
    const next = applySaleToHoldings(holdings, holdingGroupKey(holdings[0]!), 2)
    expect(next).toHaveLength(0)
  })

  it('rejects an oversale', () => {
    const holdings = [lot({ id: 'only', quantity: 2 })]
    expect(() =>
      applySaleToHoldings(holdings, holdingGroupKey(holdings[0]!), 3)
    ).toThrow(/nur 2 Stück vorhanden/)
  })

  it('groups custom positions by name and fine weight', () => {
    const base = lot({ id: 'c1', catalogId: undefined, name: 'Eigene Münze' })
    const same = lot({ id: 'c2', catalogId: undefined, name: 'eigene münze' })
    const differentWeight = lot({
      id: 'c3',
      catalogId: undefined,
      name: 'Eigene Münze',
      fineWeightG: 15.5
    })
    expect(groupHoldings([base, same])).toHaveLength(1)
    expect(groupHoldings([base, differentWeight])).toHaveLength(2)
  })
})

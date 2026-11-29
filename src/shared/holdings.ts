import type { Holding, ItemKind, Metal } from './types'

export interface HoldingGroup {
  key: string
  name: string
  metal: Metal
  kind: ItemKind
  catalogId?: string
  fineWeightG: number
  purity: number
  quantity: number
  fineWeightTotal: number
  holdings: Holding[]
}

function normalizedName(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ')
}

export function holdingGroupKey(holding: Holding): string {
  if (holding.catalogId) return `catalog:${holding.catalogId}`
  return [
    'custom',
    holding.metal,
    holding.kind,
    normalizedName(holding.name),
    holding.fineWeightG.toFixed(4)
  ].join('|')
}

export function groupHoldings(holdings: Holding[]): HoldingGroup[] {
  const groups = new Map<string, HoldingGroup>()
  for (const holding of holdings) {
    const key = holdingGroupKey(holding)
    const existing = groups.get(key)
    if (existing) {
      existing.quantity += holding.quantity
      existing.fineWeightTotal += holding.quantity * holding.fineWeightG
      existing.holdings.push(holding)
    } else {
      groups.set(key, {
        key,
        name: holding.name,
        metal: holding.metal,
        kind: holding.kind,
        ...(holding.catalogId ? { catalogId: holding.catalogId } : {}),
        fineWeightG: holding.fineWeightG,
        purity: holding.purity,
        quantity: holding.quantity,
        fineWeightTotal: holding.quantity * holding.fineWeightG,
        holdings: [holding]
      })
    }
  }
  return [...groups.values()].sort((a, b) => a.name.localeCompare(b.name, 'de'))
}

export function findHoldingGroup(holdings: Holding[], key: string): HoldingGroup | undefined {
  return groupHoldings(holdings).find((group) => group.key === key)
}

function lotDate(holding: Holding): string {
  return holding.purchase?.date ?? holding.addedAt.slice(0, 10)
}

/**
 * Removes a sold quantity from a holding group, oldest lots first. Purchase cost is
 * reduced proportionally so the remaining lot keeps its per-unit cost basis.
 */
export function applySaleToHoldings(
  holdings: Holding[],
  groupKey: string,
  quantity: number
): Holding[] {
  if (!Number.isFinite(quantity) || quantity <= 0) {
    throw new Error('Die Verkaufsmenge muss größer als 0 sein.')
  }
  const group = findHoldingGroup(holdings, groupKey)
  if (!group) throw new Error('Die ausgewählte Position wurde nicht gefunden.')
  if (quantity > group.quantity + 1e-9) {
    throw new Error(
      `Es sind nur ${group.quantity} Stück vorhanden – es können nicht ${quantity} verkauft werden.`
    )
  }

  const lots = [...group.holdings].sort((a, b) => {
    const byDate = lotDate(a).localeCompare(lotDate(b))
    return byDate !== 0 ? byDate : a.addedAt.localeCompare(b.addedAt)
  })
  const replacements = new Map<string, Holding | null>()
  let remaining = quantity

  for (const lot of lots) {
    if (remaining <= 1e-9) break
    const take = Math.min(remaining, lot.quantity)
    const left = lot.quantity - take
    if (left <= 1e-9) {
      replacements.set(lot.id, null)
    } else {
      const factor = left / lot.quantity
      replacements.set(lot.id, {
        ...lot,
        quantity: left,
        ...(lot.purchase
          ? { purchase: { ...lot.purchase, total: lot.purchase.total * factor } }
          : {})
      })
    }
    remaining -= take
  }

  return holdings
    .map((holding) => {
      if (!replacements.has(holding.id)) return holding
      return replacements.get(holding.id) ?? null
    })
    .filter((holding): holding is Holding => holding !== null)
}

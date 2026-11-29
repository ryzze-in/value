import { catalogItem } from '@shared/catalog'
import { formatNumber } from './format'

type Translate = (key: string, vars?: Record<string, string | number>) => string

function barWeightLabel(fineWeightG: number, isOunce: boolean): string {
  if (isOunce) return '1 oz'
  if (fineWeightG >= 1000) return `${formatNumber(fineWeightG / 1000, 3)} kg`
  return `${formatNumber(fineWeightG, 2)} g`
}

export function catalogDisplayName(catalogId: string | undefined, fallback: string, t: Translate): string {
  if (!catalogId) return fallback
  const item = catalogItem(catalogId)
  if (!item) return fallback
  if (item.id.startsWith('gold-bar-')) {
    return t('catalog.goldBar', { weight: barWeightLabel(item.fineWeightG, item.id.endsWith('1oz')) })
  }
  if (item.id.startsWith('silver-bar-')) {
    return t('catalog.silverBar', { weight: barWeightLabel(item.fineWeightG, item.id.endsWith('1oz')) })
  }
  if (item.id.startsWith('platinum-bar-')) {
    return t('catalog.platinumBar', { weight: barWeightLabel(item.fineWeightG, item.id.endsWith('1oz')) })
  }
  return item.name
}

export function holdingDisplayName(
  holding: { catalogId?: string; name: string },
  t: Translate
): string {
  return catalogDisplayName(holding.catalogId, holding.name, t)
}

export function saleDisplayName(
  sale: { catalogId?: string; name: string },
  t: Translate
): string {
  return catalogDisplayName(sale.catalogId, sale.name, t)
}

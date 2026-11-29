import type { Currency, Metal } from '@shared/types'

const LOCALE = 'de-DE'

export function formatMoney(
  value: number | undefined,
  currency: Currency,
  options?: { maximumFractionDigits?: number; sign?: boolean }
): string {
  if (value === undefined || !Number.isFinite(value)) return '–'
  return new Intl.NumberFormat(LOCALE, {
    style: 'currency',
    currency,
    minimumFractionDigits: options?.maximumFractionDigits === 0 ? 0 : 2,
    maximumFractionDigits: options?.maximumFractionDigits ?? 2,
    ...(options?.sign ? { signDisplay: 'exceptZero' as const } : {})
  }).format(value)
}

export function formatNumber(value: number | undefined, digits = 2): string {
  if (value === undefined || !Number.isFinite(value)) return '–'
  return new Intl.NumberFormat(LOCALE, {
    minimumFractionDigits: 0,
    maximumFractionDigits: digits
  }).format(value)
}

export function formatMoneyCompact(value: number | undefined, currency: Currency): string {
  if (value === undefined || !Number.isFinite(value)) return '–'
  return new Intl.NumberFormat(LOCALE, {
    style: 'currency',
    currency,
    notation: 'compact',
    maximumFractionDigits: 1
  }).format(value)
}

export function formatGrams(value: number | undefined): string {
  if (value === undefined || !Number.isFinite(value)) return '–'
  if (value >= 1000) {
    return `${new Intl.NumberFormat(LOCALE, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 3
    }).format(value / 1000)} kg`
  }
  return `${new Intl.NumberFormat(LOCALE, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2
  }).format(value)} g`
}

export function formatPercent(
  value: number | undefined,
  options?: { sign?: boolean; digits?: number }
): string {
  if (value === undefined || !Number.isFinite(value)) return '–'
  return new Intl.NumberFormat(LOCALE, {
    style: 'percent',
    minimumFractionDigits: options?.digits ?? 1,
    maximumFractionDigits: options?.digits ?? 1,
    ...(options?.sign ? { signDisplay: 'exceptZero' as const } : {})
  }).format(value / 100)
}

export function formatDate(iso: string | undefined): string {
  if (!iso) return '–'
  const date = new Date(`${iso.slice(0, 10)}T12:00:00`)
  if (Number.isNaN(date.getTime())) return iso
  return new Intl.DateTimeFormat(LOCALE, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  }).format(date)
}

export function formatDateShort(iso: string | undefined): string {
  if (!iso) return '–'
  const date = new Date(`${iso.slice(0, 10)}T12:00:00`)
  if (Number.isNaN(date.getTime())) return iso
  return new Intl.DateTimeFormat(LOCALE, {
    day: '2-digit',
    month: 'short'
  }).format(date)
}

export function formatDateTime(iso: string | undefined): string {
  if (!iso) return '–'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '–'
  return new Intl.DateTimeFormat(LOCALE, {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  }).format(date)
}

export function formatClock(iso: string | undefined): string {
  if (!iso) return '–'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '–'
  return new Intl.DateTimeFormat(LOCALE, {
    hour: '2-digit',
    minute: '2-digit'
  }).format(date)
}

export const METAL_LABEL: Record<Metal, string> = {
  gold: 'Gold',
  silver: 'Silber',
  platinum: 'Platin'
}

export function metalLabel(metal: Metal): string {
  return METAL_LABEL[metal]
}

export function errorText(error: unknown): string {
  let message = error instanceof Error ? error.message : String(error)
  message = message.replace(/^Error invoking remote method '[^']+':\s*/i, '')
  message = message.replace(/^Error:\s*/i, '')
  return message
}

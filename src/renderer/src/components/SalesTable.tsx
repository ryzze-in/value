import { formatDate, formatGrams, formatMoney, formatNumber } from '../lib/format'
import { useI18n } from '../lib/useI18n'
import { saleDisplayName } from '../lib/catalogNames'
import { MetalBadge } from './MetalBadge'
import type { SaleRecord } from '@shared/types'

export function SalesTable({ sales }: { sales: SaleRecord[] }): React.JSX.Element {
  const { t } = useI18n()
  const sorted = [...sales].sort((a, b) => {
    const byDate = b.date.localeCompare(a.date)
    return byDate !== 0 ? byDate : b.createdAt.localeCompare(a.createdAt)
  })
  const basis = (mode: SaleRecord['priceMode']): string =>
    mode === 'ask' ? t('sales.ask') : mode === 'bid' ? t('sales.bid') : t('sales.melt')

  return (
    <div className="sales-table">
      <div className="sales-head">
        <span>{t('sales.date')}</span>
        <span>{t('sales.position')}</span>
        <span>{t('sales.quantity')}</span>
        <span className="align-right">{t('sales.proceeds')}</span>
        <span>{t('sales.priceBasis')}</span>
      </div>
      <div className="sales-body">
        {sorted.map((sale) => (
          <div className="sale-row" key={sale.id}>
            <div className="sale-date">{formatDate(sale.date)}</div>
            <div className="sale-position">
              <MetalBadge metal={sale.metal} size={28} />
              <div>
                <strong>{saleDisplayName(sale, t)}</strong>
                <span>
                  {sale.kind === 'coin' ? t('kind.coin') : t('kind.bar')} ·{' '}
                  {formatGrams(sale.quantity * sale.fineWeightG)} {t('common.fine')}
                </span>
              </div>
            </div>
            <div className="sale-quantity">
              {formatNumber(sale.quantity, 4)} {t('common.pieces')}
            </div>
            <div className="sale-proceeds align-right">
              {formatMoney(sale.proceeds, sale.currency)}
            </div>
            <div className="sale-basis">
              <span>{basis(sale.priceMode)}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

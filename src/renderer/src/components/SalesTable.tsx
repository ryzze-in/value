import { formatDate, formatGrams, formatMoney, formatNumber } from '../lib/format'
import { MetalBadge } from './MetalBadge'
import type { SaleRecord } from '@shared/types'

const PRICE_BASIS: Record<SaleRecord['priceMode'], string> = {
  ask: 'Händlerverkauf',
  bid: 'Händlerankauf',
  melt: 'Metallwert'
}

export function SalesTable({ sales }: { sales: SaleRecord[] }): React.JSX.Element {
  const sorted = [...sales].sort((a, b) => {
    const byDate = b.date.localeCompare(a.date)
    return byDate !== 0 ? byDate : b.createdAt.localeCompare(a.createdAt)
  })

  return (
    <div className="sales-table">
      <div className="sales-head">
        <span>Datum</span>
        <span>Position</span>
        <span>Menge</span>
        <span className="align-right">Erlös</span>
        <span>Preisbasis</span>
      </div>
      <div className="sales-body">
        {sorted.map((sale) => (
          <div className="sale-row" key={sale.id}>
            <div className="sale-date">{formatDate(sale.date)}</div>
            <div className="sale-position">
              <MetalBadge metal={sale.metal} size={28} />
              <div>
                <strong>{sale.name}</strong>
                <span>
                  {sale.kind === 'coin' ? 'Münze' : 'Barren'} ·{' '}
                  {formatGrams(sale.quantity * sale.fineWeightG)} fein
                </span>
              </div>
            </div>
            <div className="sale-quantity">{formatNumber(sale.quantity, 4)} Stk.</div>
            <div className="sale-proceeds align-right">
              {formatMoney(sale.proceeds, sale.currency)}
            </div>
            <div className="sale-basis">
              <span>{PRICE_BASIS[sale.priceMode]}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

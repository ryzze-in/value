import { ArrowDownRight, ArrowUpRight, Pencil, Trash2 } from 'lucide-react'
import type { Currency, Holding } from '@shared/types'
import type { HoldingValuation } from '@shared/valuation'
import { formatGrams, formatMoney, formatNumber, formatPercent } from '../lib/format'
import { useI18n } from '../lib/useI18n'
import { holdingDisplayName } from '../lib/catalogNames'
import { MetalBadge } from './MetalBadge'

export function HoldingsTable({
  valuations,
  currency,
  onEdit,
  onDelete
}: {
  valuations: HoldingValuation[]
  currency: Currency
  onEdit: (holding: Holding) => void
  onDelete: (holding: Holding) => void
}): React.JSX.Element {
  const { t } = useI18n()
  return (
    <div className="holdings-table">
      <div className="holdings-head">
        <span>{t('holdings.position')}</span>
        <span>{t('holdings.quantity')}</span>
        <span>{t('holdings.fineWeight')}</span>
        <span className="align-right">{t('holdings.value')}</span>
        <span className="align-right">{t('holdings.gain')}</span>
        <span aria-hidden="true" />
      </div>
      <div className="holdings-body">
        {valuations.map((valuation) => {
          const { holding } = valuation
          const positive = (valuation.gain ?? 0) >= 0
          const name = holdingDisplayName(holding, t)
          return (
            <div className="holding-row" key={holding.id}>
              <div className="holding-name-cell">
                <MetalBadge metal={holding.metal} size={36} />
                <div className="holding-name-copy">
                  <strong>{name}</strong>
                  <span>
                    {holding.kind === 'coin' ? t('kind.coin') : t('kind.bar')} ·{' '}
                    {formatPercent(holding.purity * 100, { digits: 2 })} ·{' '}
                    {formatGrams(holding.fineWeightG)} {t('common.fine')}
                  </span>
                </div>
              </div>
              <div className="holding-cell" data-label={t('holdings.quantity')}>
                {formatNumber(holding.quantity, 4)}
              </div>
              <div className="holding-cell" data-label={t('holdings.fineWeight')}>
                {formatGrams(valuation.fineWeightTotal)}
              </div>
              <div className="holding-cell align-right holding-value" data-label={t('holdings.value')}>
                {formatMoney(valuation.value, currency)}
                {valuation.valueSource !== 'melt' ? (
                  <span
                    className="mini-note retail-note"
                    title={t('holdings.pricePerUnitTitle')}
                  >
                    {valuation.valueSource === 'bid'
                      ? t('holdings.retailBuy', {
                          price: formatMoney(
                            valuation.retailBidDisplay ?? valuation.retailAskDisplay,
                            currency
                          )
                        })
                      : t('holdings.retailSale', {
                          price: formatMoney(valuation.retailAskDisplay, currency)
                        })}
                  </span>
                ) : holding.premiumPct !== 0 ? (
                  <span className="mini-note">
                    {t('holdings.premiumIncluded', {
                      percent: formatPercent(holding.premiumPct, { digits: 1 })
                    })}
                  </span>
                ) : null}
              </div>
              <div className="holding-cell align-right" data-label={t('holdings.gain')}>
                {valuation.gain !== undefined ? (
                  <span className={`gain ${positive ? 'positive' : 'negative'}`}>
                    <span>
                      {positive ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}
                      {formatMoney(valuation.gain, currency, { sign: true })}
                    </span>
                    <span className="gain-pct">
                      {formatPercent(valuation.gainPct, { sign: true, digits: 1 })}
                    </span>
                  </span>
                ) : (
                  <span className="mini-note">{t('holdings.withoutPurchase')}</span>
                )}
              </div>
              <div className="holding-actions">
                <button
                  type="button"
                  className="icon-button subtle"
                  onClick={() => onEdit(holding)}
                  title={t('common.edit')}
                  aria-label={t('holdings.edit', { name })}
                >
                  <Pencil size={15} />
                </button>
                <button
                  type="button"
                  className="icon-button subtle danger-hover"
                  onClick={() => onDelete(holding)}
                  title={t('common.delete')}
                  aria-label={t('holdings.delete', { name })}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

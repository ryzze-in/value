import { ArrowDownRight, ArrowUpRight, Pencil, Trash2 } from 'lucide-react'
import type { Currency, Holding } from '@shared/types'
import type { HoldingValuation } from '@shared/valuation'
import { formatGrams, formatMoney, formatNumber, formatPercent } from '../lib/format'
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
  return (
    <div className="holdings-table">
      <div className="holdings-head">
        <span>Position</span>
        <span>Anzahl</span>
        <span>Feingewicht</span>
        <span className="align-right">Wert</span>
        <span className="align-right">G/V</span>
        <span aria-hidden="true" />
      </div>
      <div className="holdings-body">
        {valuations.map((valuation) => {
          const { holding } = valuation
          const positive = (valuation.gain ?? 0) >= 0
          return (
            <div className="holding-row" key={holding.id}>
              <div className="holding-name-cell">
                <MetalBadge metal={holding.metal} size={36} />
                <div className="holding-name-copy">
                  <strong>{holding.name}</strong>
                  <span>
                    {holding.kind === 'coin' ? 'Münze' : 'Barren'} ·{' '}
                    {formatPercent(holding.purity * 100, { digits: 2 })} ·{' '}
                    {formatGrams(holding.fineWeightG)} fein
                  </span>
                </div>
              </div>
              <div className="holding-cell" data-label="Anzahl">
                {formatNumber(holding.quantity, 4)}
              </div>
              <div className="holding-cell" data-label="Feingewicht">
                {formatGrams(valuation.fineWeightTotal)}
              </div>
              <div className="holding-cell align-right holding-value" data-label="Wert">
                {formatMoney(valuation.value, currency)}
                {valuation.valueSource !== 'melt' ? (
                  <span
                    className="mini-note retail-note"
                    title="Händlerpreis je Stück"
                  >
                    GOLD.DE {valuation.valueSource === 'bid' ? 'Ankauf' : 'Verkauf'}{' '}
                    {formatMoney(
                      valuation.valueSource === 'bid'
                        ? valuation.retailBidDisplay ?? valuation.retailAskDisplay
                        : valuation.retailAskDisplay,
                      currency
                    )}
                  </span>
                ) : holding.premiumPct !== 0 ? (
                  <span className="mini-note">inkl. {formatPercent(holding.premiumPct, { digits: 1 })} Aufschlag</span>
                ) : null}
              </div>
              <div className="holding-cell align-right" data-label="G/V">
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
                  <span className="mini-note">ohne Kaufdaten</span>
                )}
              </div>
              <div className="holding-actions">
                <button
                  type="button"
                  className="icon-button subtle"
                  onClick={() => onEdit(holding)}
                  title="Bearbeiten"
                  aria-label={`${holding.name} bearbeiten`}
                >
                  <Pencil size={15} />
                </button>
                <button
                  type="button"
                  className="icon-button subtle danger-hover"
                  onClick={() => onDelete(holding)}
                  title="Löschen"
                  aria-label={`${holding.name} löschen`}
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

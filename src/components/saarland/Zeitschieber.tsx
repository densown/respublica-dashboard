import { useTheme } from '../../design-system'
import { fonts, fontSize, spacing } from '../../design-system/tokens'

type Props = {
  /** Zeitpunkte, aelteste zuerst, wie die API sie liefert */
  werte: string[]
  wert: string
  beschriftung: (w: string) => string
  onChange: (w: string) => void
  ariaLabel: string
}

/**
 * Schieber ueber die Zeitpunkte einer Kennzahl oder die Jahre einer Wahlart.
 * Ersetzt die Jahresliste, sobald es mehr als zwei Zeitpunkte gibt: Ziehen
 * zeigt die Veraenderung auf der Karte, ohne dass man Jahr fuer Jahr waehlt.
 */
export function Zeitschieber({ werte, wert, beschriftung, onChange, ariaLabel }: Props) {
  const { c } = useTheme()
  const i = Math.max(0, werte.indexOf(wert))
  const klein = { fontFamily: fonts.mono, fontSize: fontSize.xs, color: c.muted, fontVariantNumeric: 'tabular-nums' } as const
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr) auto', alignItems: 'center', columnGap: spacing.md, margin: `0 0 ${spacing.lg}px` }}>
      <span style={klein}>{beschriftung(werte[0])}</span>
      <input
        type="range"
        min={0}
        max={werte.length - 1}
        step={1}
        value={i}
        onChange={(e) => onChange(werte[Number(e.target.value)])}
        aria-label={ariaLabel}
        aria-valuetext={beschriftung(werte[i])}
        style={{ width: '100%', minHeight: 44, accentColor: c.red, cursor: 'pointer' }}
      />
      <span style={klein}>{beschriftung(werte[werte.length - 1])}</span>
    </div>
  )
}

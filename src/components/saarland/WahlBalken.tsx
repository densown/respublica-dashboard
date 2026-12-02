import { useTheme } from '../../design-system'
import { fonts, fontSize, lineHeight, spacing } from '../../design-system/tokens'
import { partyColorsForTheme, partyTextColorsForTheme } from '../../pages/elections/partyColors'
import { datumKurz, fuelle } from '../europa/format'
import { parteiAnteile, parteiName, prozent, WAHL_KENNZAHL, type WahlZeile } from './wahlen'
import { wertZahl } from './werte'

export type WahlBalkenProps = {
  wahl: WahlZeile
  /** Dieselbe Wahlart davor, fuer die Veraenderung in Punkten. */
  davor?: WahlZeile | null
  /** Ueberschrift der Grafik, etwa "Landtagswahl 2022". */
  titel: string
}

/**
 * Die eine Grafik des Abschnitts Wahlen im Steckbrief: ein Balken je Partei,
 * groesste zuerst, rechts der Anteil und die Veraenderung zur Wahl davor.
 * Darunter die Wahlbeteiligung. Reicht fuer die Leserfrage "Wer hat hier
 * gewonnen, und was hat sich bewegt", ohne Diagrammbibliothek.
 */
export function WahlBalken({ wahl, davor, titel }: WahlBalkenProps) {
  const { c, t, lang, theme } = useTheme()
  const dunkel = theme === 'dark'
  const flaeche = partyColorsForTheme(dunkel)
  const schrift = partyTextColorsForTheme(dunkel)
  const zeilen = parteiAnteile(wahl)
  const max = Math.max(10, ...zeilen.map((z) => z.anteil))
  const beteiligung = prozent(wahl.turnout)
  const beteiligungDavor = davor ? prozent(davor.turnout) : null

  const punkte = (jetzt: number, vor: number | null) => {
    if (vor == null) return null
    const d = jetzt - vor
    const z = wertZahl(Math.abs(d), WAHL_KENNZAHL, lang)
    return `${d > 0 ? '+' : d < 0 ? '−' : '±'}${z}`
  }

  return (
    <figure style={{ margin: 0 }}>
      <figcaption style={{ display: 'flex', justifyContent: 'space-between', gap: spacing.md, alignItems: 'baseline', marginBottom: spacing.md }}>
        <span style={{ fontFamily: fonts.display, fontWeight: 700, fontSize: fontSize.md, color: c.ink }}>{titel}</span>
        {wahl.election_date && (
          <span style={{ fontFamily: fonts.mono, fontSize: fontSize.xs, color: c.muted, whiteSpace: 'nowrap' }}>{datumKurz(wahl.election_date, lang)}</span>
        )}
      </figcaption>
      <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: spacing.sm }}>
        {zeilen.map((z) => {
          const vor = davor ? prozent(davor[z.partei] as number | string | null | undefined) : null
          const delta = punkte(z.anteil, vor)
          return (
            <li
              key={z.partei}
              style={{ display: 'grid', gridTemplateColumns: 'minmax(72px, 7em) minmax(0, 1fr) auto', columnGap: spacing.md, alignItems: 'center' }}
              aria-label={`${parteiName(z.partei, lang)}: ${wertZahl(z.anteil, WAHL_KENNZAHL, lang)} %${delta ? ` (${delta})` : ''}`}
            >
              <span style={{ fontFamily: fonts.mono, fontSize: fontSize.xs, fontWeight: 700, color: schrift[z.partei] ?? c.ink, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {parteiName(z.partei, lang)}
              </span>
              <span aria-hidden style={{ display: 'block', height: 14, background: c.bgHover, border: `1px solid ${c.border}` }}>
                <span style={{ display: 'block', height: '100%', width: `${(z.anteil / max) * 100}%`, background: flaeche[z.partei] ?? flaeche.other }} />
              </span>
              <span style={{ fontFamily: fonts.mono, fontSize: fontSize.sm, fontVariantNumeric: 'tabular-nums', color: c.ink, textAlign: 'right', whiteSpace: 'nowrap' }}>
                <strong>{wertZahl(z.anteil, WAHL_KENNZAHL, lang)} %</strong>
                {delta && <span style={{ color: c.muted, fontSize: fontSize.xs, marginLeft: spacing.xs }}>{delta}</span>}
              </span>
            </li>
          )
        })}
      </ol>
      <p style={{ margin: `${spacing.md}px 0 0`, fontFamily: fonts.mono, fontSize: fontSize.xs, lineHeight: lineHeight.normal, color: c.muted }}>
        {beteiligung != null
          ? fuelle(t('saWahlBeteiligung'), { wert: wertZahl(beteiligung, WAHL_KENNZAHL, lang) })
          : t('saWahlBeteiligungFehlt')}
        {beteiligung != null && beteiligungDavor != null && ` (${punkte(beteiligung, beteiligungDavor)})`}
        {davor && ` · ${fuelle(t('saWahlVeraenderung'), { jahr: davor.year })}`}
      </p>
    </figure>
  )
}

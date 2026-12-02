import { useTheme } from '../../design-system'
import { useIsMobile } from '../../hooks/useMediaQuery'
import { fonts, fontSize, lineHeight, spacing } from '../../design-system/tokens'
import { partyColorsForTheme, partyTextColorsForTheme } from '../../pages/elections/partyColors'
import { datumKurz, fuelle } from '../europa/format'
import { achsenSkala } from '../europa/skala'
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
 * groesste zuerst, auf einer Prozentachse ab null mit runden Skalenwerten und
 * durchgezogenen Hilfslinien (DESIGN.md 9a). Ein senkrechter Strich je Balken
 * zeigt den Anteil bei der Wahl davor, rechts stehen Anteil und Veraenderung
 * in Prozentpunkten. Darunter die Wahlbeteiligung.
 */
export function WahlBalken({ wahl, davor, titel }: WahlBalkenProps) {
  const { c, t, lang, theme } = useTheme()
  const schmal = useIsMobile()
  const dunkel = theme === 'dark'
  const flaeche = partyColorsForTheme(dunkel)
  const schrift = partyTextColorsForTheme(dunkel)
  const zeilen = parteiAnteile(wahl)
  const vorAnteil = (p: string) => (davor ? prozent(davor[p] as number | string | null | undefined) : null)
  const groesste = Math.max(10, ...zeilen.flatMap((z) => [z.anteil, vorAnteil(z.partei) ?? 0]))
  const skala = achsenSkala(0, groesste, true, 4)
  const x = (v: number) => (v / skala.hi) * 100
  const beteiligung = prozent(wahl.turnout)
  const beteiligungDavor = davor ? prozent(davor.turnout) : null
  const hatVor = !!davor && zeilen.some((z) => vorAnteil(z.partei) != null)

  const punkte = (jetzt: number, vor: number | null) => {
    if (vor == null) return null
    const d = jetzt - vor
    const z = wertZahl(Math.abs(d), WAHL_KENNZAHL, lang)
    return `${d > 0 ? '+' : d < 0 ? '−' : '±'}${z}`
  }

  // Feste Spaltenbreiten: jede Zeile ist ein eigenes Raster, nur so liegen Hilfslinien und Skala uebereinander
  const spalten = schmal ? '5.5em minmax(0, 1fr) 4.5em' : '6.5em minmax(0, 1fr) 7.5em'
  const klein = { fontFamily: fonts.mono, fontSize: fontSize.xs, color: c.muted, lineHeight: 1 } as const
  // Hilfslinien je Zeile, damit sie ueber alle Balken durchlaufen
  const linien = (
    <>
      {skala.marken.map((v) => (
        <span key={v} aria-hidden style={{ position: 'absolute', top: 0, bottom: 0, left: `${x(v)}%`, borderLeft: `1px solid ${v === 0 ? c.ink : c.border}` }} />
      ))}
    </>
  )

  return (
    <figure style={{ margin: 0 }}>
      <figcaption style={{ display: 'flex', justifyContent: 'space-between', gap: spacing.md, alignItems: 'baseline', marginBottom: spacing.sm }}>
        <span style={{ fontFamily: fonts.display, fontWeight: 700, fontSize: fontSize.md, color: c.ink }}>{titel}</span>
        {wahl.election_date && (
          <span style={{ fontFamily: fonts.mono, fontSize: fontSize.xs, color: c.muted, whiteSpace: 'nowrap' }}>{datumKurz(wahl.election_date, lang)}</span>
        )}
      </figcaption>
      {/* Legende: Balken = diese Wahl, Strich = Wahl davor */}
      <div style={{ ...klein, display: 'flex', flexWrap: 'wrap', gap: `${spacing.xs}px ${spacing.lg}px`, alignItems: 'center', marginBottom: spacing.md, lineHeight: 1.4 }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: spacing.sm }}>
          <span aria-hidden style={{ width: 16, height: 10, background: c.inkSoft }} />
          {fuelle(t('saWahlLegendeJetzt'), { jahr: wahl.year })}
        </span>
        {hatVor && (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: spacing.sm }}>
            <span aria-hidden style={{ width: 0, height: 16, borderLeft: `2px solid ${c.ink}` }} />
            {fuelle(t('saWahlLegendeVor'), { jahr: davor!.year })}
          </span>
        )}
        <span>{davor ? fuelle(t('saWahlSpalte'), { jahr: davor.year }) : t('saWahlSpalteOhne')}</span>
      </div>
      <ol style={{ listStyle: 'none', margin: 0, padding: 0 }}>
        {zeilen.map((z) => {
          const vor = vorAnteil(z.partei)
          const delta = punkte(z.anteil, vor)
          return (
            <li
              key={z.partei}
              style={{ display: 'grid', gridTemplateColumns: spalten, columnGap: spacing.md, alignItems: 'stretch' }}
              aria-label={`${parteiName(z.partei, lang)}: ${wertZahl(z.anteil, WAHL_KENNZAHL, lang)} %${vor != null ? `, ${davor!.year}: ${wertZahl(vor, WAHL_KENNZAHL, lang)} %` : ''}`}
            >
              <span style={{ alignSelf: 'center', fontFamily: fonts.mono, fontSize: fontSize.xs, fontWeight: 700, color: schrift[z.partei] ?? c.ink, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {parteiName(z.partei, lang)}
              </span>
              <span aria-hidden style={{ position: 'relative', display: 'block', height: schmal ? 34 : 26 }}>
                {linien}
                <span style={{ position: 'absolute', left: 0, top: schmal ? 10 : 6, height: 14, width: `${x(z.anteil)}%`, background: flaeche[z.partei] ?? flaeche.other, borderRadius: '0 2px 2px 0' }} />
                {vor != null && (
                  <span style={{ position: 'absolute', top: schmal ? 6 : 2, height: 22, left: `${x(vor)}%`, borderLeft: `2px solid ${c.ink}`, transform: 'translateX(-1px)' }} />
                )}
              </span>
              <span style={{ alignSelf: 'center', fontFamily: fonts.mono, fontSize: fontSize.sm, fontVariantNumeric: 'tabular-nums', color: c.ink, textAlign: 'right', whiteSpace: 'nowrap' }}>
                <strong>{wertZahl(z.anteil, WAHL_KENNZAHL, lang)}</strong>
                {delta && <span style={{ display: schmal ? 'block' : 'inline', color: c.muted, fontSize: fontSize.xs, marginLeft: schmal ? 0 : spacing.xs }}>{delta}</span>}
              </span>
            </li>
          )
        })}
      </ol>
      {/* Prozentachse */}
      <div aria-hidden style={{ display: 'grid', gridTemplateColumns: spalten, columnGap: spacing.md }}>
        <span />
        <span style={{ position: 'relative', height: 22, ...klein }}>
          {skala.marken.map((v, i) => (
            <span key={v}>
              <span style={{ position: 'absolute', left: `${x(v)}%`, top: 0, height: 5, borderLeft: `1px solid ${c.muted}` }} />
              <span style={{ position: 'absolute', top: 9, left: `${x(v)}%`, transform: i === 0 ? 'none' : i === skala.marken.length - 1 ? 'translateX(-100%)' : 'translateX(-50%)' }}>
                {v.toLocaleString(lang === 'de' ? 'de-DE' : 'en-GB')}
              </span>
            </span>
          ))}
        </span>
        <span />
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: spalten, columnGap: spacing.md }}>
        <span />
        <span style={{ ...klein, gridColumn: '2 / -1', color: c.inkSoft, lineHeight: 1.4 }}>{t('saWahlAchse')}</span>
      </div>
      <p style={{ margin: `${spacing.md}px 0 0`, fontFamily: fonts.mono, fontSize: fontSize.xs, lineHeight: lineHeight.normal, color: c.muted }}>
        {beteiligung != null
          ? fuelle(t('saWahlBeteiligung'), { wert: wertZahl(beteiligung, WAHL_KENNZAHL, lang) })
          : t('saWahlBeteiligungFehlt')}
        {beteiligung != null && beteiligungDavor != null && ` (${punkte(beteiligung, beteiligungDavor)} ${t('saPunkte')} ${fuelle(t('saGegenueber'), { jahr: davor!.year })})`}
      </p>
    </figure>
  )
}

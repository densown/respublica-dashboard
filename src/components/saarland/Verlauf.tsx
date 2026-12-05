import { useMemo } from 'react'
import { useTheme } from '../../design-system'
import { REIHEN, REIHEN_STRICH } from '../../design-system/palettes'
import { fonts, fontSize, lineHeight, spacing } from '../../design-system/tokens'
import { fuelle } from '../europa/format'
import { ReihenMarke, Zeitreihe, type ZeitreihenReihe } from '../europa/Zeitreihe'
import type { Kennzahl } from './typen'
import { wertText, wertZahl, zeitMarke } from './werte'

export type Reihe = {
  kennzahl: Kennzahl
  reihen: {
    ags: string
    name: string | null
    /** Kreis oder Land ohne eigene Werte: Summe der Gemeinden (API). */
    summe?: boolean
    werte: { zeitpunkt: string; wert: number | null; wert_status: string | null }[]
  }[]
}

export type VerlaufProps = {
  reihe: Reihe
  /**
   * Index statt Rohwert: jede Reihe geteilt durch ihren Wert im ersten
   * gemeinsamen Jahr, mal 100. So stehen Gemeinde, Kreis und Land mit ganz
   * verschiedenen Groessen auf einer Achse, ohne zweite Skala.
   */
  index?: boolean
}

/**
 * Wie sich eine Kennzahl im Gebiet entwickelt hat, im Vergleich mit Kreis und
 * Saarland. Baut auf `Zeitreihe` (DESIGN.md 9a): Achsentitel mit Einheit,
 * runde Skalenwerte, Hilfslinien, Zeitmarken mit Jahr, Luecken bleiben
 * Luecken, Farbe plus Strichmuster plus Legende, Werte als Tabelle.
 *
 * Darunter eine kleine Tabelle mit den Rohwerten am Anfang und am Ende und
 * der Veraenderung: der Index zeigt die Richtung, die Tabelle die Groesse.
 */
export function Verlauf({ reihe, index = false }: VerlaufProps) {
  const { c, t, lang, theme } = useTheme()
  const kz = reihe.kennzahl
  const ort = lang === 'de' ? 'de-DE' : 'en-GB'

  const bild = useMemo(() => {
    const gefuellt = reihe.reihen.filter((r) => r.werte.some((w) => w.wert != null))
    if (!gefuellt.length) return null
    const zeiten = [...new Set(gefuellt.flatMap((r) => r.werte.map((w) => w.zeitpunkt)))].sort()
    const roh = gefuellt.map((r) => {
      const m = new Map(r.werte.map((w) => [w.zeitpunkt, w.wert]))
      return zeiten.map((z) => m.get(z) ?? null)
    })
    // Basis: erster Zeitpunkt, an dem jede Reihe einen Wert hat
    const basis = index ? zeiten.findIndex((_, i) => roh.every((w) => w[i] != null && w[i] !== 0)) : -1
    if (index && basis < 0) return null
    const werte = index ? roh.map((w) => w.map((v) => (v == null ? null : (v / (w[basis] as number)) * 100))) : roh
    return { gefuellt, zeiten, roh, werte, basis }
  }, [reihe, index])

  if (!bild || bild.zeiten.length < 2) return null
  const { gefuellt, zeiten, roh, werte, basis } = bild

  // Das Gebiet selbst in Rot und durchgezogen, der Kreis blau gestrichelt, das Land gepunktet in Tinte
  const stil = (r: Reihe['reihen'][number], i: number) =>
    i === 0
      ? { farbe: c.red, strich: REIHEN_STRICH[0] }
      : r.ags.length === 2
        ? { farbe: c.ink, strich: REIHEN_STRICH[2] }
        : { farbe: REIHEN[theme][0], strich: REIHEN_STRICH[1] }
  const sternchen = (r: Reihe['reihen'][number]) => (r.summe ? '*' : '')
  const reihen: ZeitreihenReihe[] = gefuellt.map((r, i) => ({ name: `${r.name ?? r.ags}${sternchen(r)}`, ...stil(r, i), werte: werte[i] }))

  const monatlich = kz.takt === 'monat' || kz.takt === 'quartal'
  const achse = zeiten.map((z) => zeitMarke(z, kz.takt, lang))
  const achseKurz = zeiten.map((z) => z.slice(0, 4))
  const jahre = zeiten.map((z) => Number(z.slice(0, 4)))
  const spanne = jahre[jahre.length - 1] - jahre[0]
  const takt = spanne > 12 ? 5 : spanne > 5 ? 2 : 1
  // Marken an runden Jahren, bei Monatsreihen jeweils am ersten Monat des Jahres
  const marken = zeiten
    .map((z, i) => ({ i, j: jahre[i], monat: z.slice(5, 7) }))
    .filter((m) => m.j % takt === 0 && (!monatlich || m.monat === '01'))
    .map((m) => m.i)

  const komma = (v: number, d = 1) => v.toLocaleString(ort, { minimumFractionDigits: d, maximumFractionDigits: d })
  const vorzeichen = (v: number) => (v > 0 ? '+' : v < 0 ? '−' : '±')
  const einheit = kz.einheit === '%' ? '%' : kz.einheit
  const yTitel = index
    ? fuelle(t('saIndexTitel'), { name: kz.name, basis: achse[basis] })
    : einheit
      ? fuelle(t('saAchseIn'), { name: kz.name, einheit })
      : kz.name

  // Erste und letzte Werte je Reihe fuer die Tabelle darunter
  const ende = gefuellt.map((r, i) => {
    const w = roh[i]
    const a = w.findIndex((v) => v != null)
    let b = w.length - 1
    while (b >= 0 && w[b] == null) b--
    const va = w[a] as number
    const vb = w[b] as number
    const diff = kz.einheit === '%' ? `${vorzeichen(vb - va)}${komma(Math.abs(vb - va))} ${t('saPunkte')}` : va ? `${vorzeichen(vb - va)}${komma(Math.abs(((vb - va) / va) * 100))} %` : `${vorzeichen(vb - va)}${wertText(Math.abs(vb - va), kz, lang)}`
    return { r, i, a, b, va, vb, diff }
  })
  const gleicheEnden = ende.every((e) => e.a === ende[0].a && e.b === ende[0].b)
  const zelle = { padding: `${spacing.xs}px ${spacing.md}px`, textAlign: 'right', whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' } as const

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: spacing.md, marginBottom: spacing.lg, maxWidth: 760 }}>
      <Zeitreihe
        achse={achse}
        achseKurz={achseKurz}
        marken={marken.length >= 2 ? marken : undefined}
        reihen={reihen}
        format={(v) => (index ? komma(v) : wertText(v, kz, lang))}
        formatMarke={(v) => (index ? v.toLocaleString(ort) : wertZahl(v, { dezimalen: Number.isInteger(v) ? 0 : 1 }, lang))}
        yTitel={yTitel}
        abNull={!index}
        hoehe={200}
        ariaLabel={fuelle(t('saVerlaufAria'), { name: kz.name, von: achse[0], bis: achse[achse.length - 1] })}
      />
      <div style={{ overflowX: 'auto' }}>
      <table style={{ borderCollapse: 'collapse', fontFamily: fonts.mono, fontSize: fontSize.xs, color: c.ink, width: '100%', maxWidth: 560 }}>
        <caption style={{ captionSide: 'top', textAlign: 'left', paddingBottom: spacing.xs, color: c.muted }}>
          {index ? t('saVerlaufRohwerte') : t('saVerlaufEnden')}
          {kz.einheit && kz.einheit !== '%' ? ` ${fuelle(t('saInEinheit'), { einheit: kz.einheit })}` : ''}
        </caption>
        <thead>
          <tr style={{ borderBottom: `1px solid ${c.ink}` }}>
            <th scope="col" style={{ ...zelle, textAlign: 'left', paddingLeft: 0, fontWeight: 400, color: c.muted }}>
              {t('saGebiet')}
            </th>
            <th scope="col" style={{ ...zelle, fontWeight: 400, color: c.muted }}>{gleicheEnden ? achse[ende[0].a] : t('saAnfang')}</th>
            <th scope="col" style={{ ...zelle, fontWeight: 400, color: c.muted }}>{gleicheEnden ? achse[ende[0].b] : t('saEnde')}</th>
            <th scope="col" style={{ ...zelle, paddingRight: 0, fontWeight: 400, color: c.muted }}>{t('saVeraenderung')}</th>
          </tr>
        </thead>
        <tbody>
          {ende.map(({ r, i, a, b, va, vb, diff }) => (
            <tr key={r.ags} style={{ borderBottom: `1px solid ${c.border}` }}>
              <th scope="row" style={{ ...zelle, textAlign: 'left', paddingLeft: 0, whiteSpace: 'normal', fontWeight: i === 0 ? 700 : 400 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: spacing.sm }}>
                  <ReihenMarke farbe={reihen[i].farbe} strich={reihen[i].strich} />
                  {reihen[i].name}
                </span>
              </th>
              <td style={zelle}>
                {wertZahl(va, kz, lang)}{kz.einheit === '%' ? ' %' : ''}
                {!gleicheEnden && <span style={{ color: c.muted }}> ({achse[a]})</span>}
              </td>
              <td style={zelle}>
                {wertZahl(vb, kz, lang)}{kz.einheit === '%' ? ' %' : ''}
                {!gleicheEnden && <span style={{ color: c.muted }}> ({achse[b]})</span>}
              </td>
              <td style={{ ...zelle, paddingRight: 0, fontWeight: 700 }}>{diff}</td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
      {(gefuellt.some((r) => r.summe) || kz.beschreibung) && (
        <p style={{ margin: 0, fontFamily: fonts.mono, fontSize: fontSize.xs, lineHeight: lineHeight.normal, color: c.muted, maxWidth: '70ch' }}>
          {gefuellt.some((r) => r.summe) && <>{t('saSummeHinweis')} </>}
          {kz.beschreibung}
        </p>
      )}
    </div>
  )
}

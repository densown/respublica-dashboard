import { useMemo } from 'react'
import { useTheme } from '../../design-system'
import { fonts, fontSize, spacing } from '../../design-system/tokens'
import { fuelle } from '../europa/format'
import type { Kennzahl } from './typen'
import { wertText, zeitMarke } from './werte'

export type Reihe = {
  kennzahl: Kennzahl
  reihen: { ags: string; name: string | null; werte: { zeitpunkt: string; wert: number | null; wert_status: string | null }[] }[]
}

/**
 * Eine Linie: wie sich eine Kennzahl in diesem Gebiet entwickelt hat.
 * Darunter ein Satz mit erstem und letztem Wert und der Veraenderung in Prozent.
 * Die y-Achse beginnt nicht bei null, sondern knapp unter dem kleinsten Wert:
 * Einwohnerzahlen schwanken um wenige Prozent, bei null waere die Linie flach.
 * Das steht als Hinweis unter der Grafik.
 */
export function Verlauf({ reihe, hoehe = 140 }: { reihe: Reihe; hoehe?: number }) {
  const { c, t, lang } = useTheme()
  const kz = reihe.kennzahl
  const punkte = useMemo(
    () => (reihe.reihen[0]?.werte ?? []).filter((w): w is { zeitpunkt: string; wert: number; wert_status: string | null } => w.wert != null),
    [reihe],
  )
  if (punkte.length < 2) return null

  const B = 320
  const H = hoehe
  const rand = { l: 4, r: 4, o: 8, u: 6 }
  const min = Math.min(...punkte.map((p) => p.wert))
  const max = Math.max(...punkte.map((p) => p.wert))
  const spanne = max - min || Math.abs(max) || 1
  const unten = min - spanne * 0.15
  const oben = max + spanne * 0.15
  const x = (i: number) => rand.l + (i / (punkte.length - 1)) * (B - rand.l - rand.r)
  const y = (v: number) => rand.o + (1 - (v - unten) / (oben - unten)) * (H - rand.o - rand.u)
  const linie = punkte.map((p, i) => `${x(i).toFixed(1)},${y(p.wert).toFixed(1)}`).join(' ')
  const erst = punkte[0]
  const letzt = punkte[punkte.length - 1]
  const prozent = erst.wert ? ((letzt.wert - erst.wert) / erst.wert) * 100 : null
  const ort = lang === 'de' ? 'de-DE' : 'en-GB'
  const prozentText =
    prozent == null ? '' : `${prozent > 0 ? '+' : prozent < 0 ? '−' : '±'}${Math.abs(prozent).toLocaleString(ort, { maximumFractionDigits: 1, minimumFractionDigits: 1 })} %`

  return (
    <figure style={{ margin: `0 0 ${spacing.md}px` }}>
      <svg viewBox={`0 0 ${B} ${H}`} width="100%" role="img" aria-label={fuelle(t('saVerlaufAria'), { name: kz.name, von: zeitMarke(erst.zeitpunkt, kz.takt, lang), bis: zeitMarke(letzt.zeitpunkt, kz.takt, lang), aenderung: prozentText })} style={{ display: 'block', maxWidth: 560 }}>
        <line x1={rand.l} x2={B - rand.r} y1={H - rand.u} y2={H - rand.u} stroke={c.border} strokeWidth={1} />
        <polyline points={linie} fill="none" stroke={c.red} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        <circle cx={x(0)} cy={y(erst.wert)} r={3} fill={c.red} />
        <circle cx={x(punkte.length - 1)} cy={y(letzt.wert)} r={3} fill={c.red} />
      </svg>
      <div aria-hidden style={{ display: 'flex', justifyContent: 'space-between', maxWidth: 560, fontFamily: fonts.mono, fontSize: fontSize.xs, color: c.muted }}>
        <span>{zeitMarke(erst.zeitpunkt, kz.takt, lang)}</span>
        <span>{zeitMarke(letzt.zeitpunkt, kz.takt, lang)}</span>
      </div>
      <figcaption style={{ marginTop: spacing.sm, fontFamily: fonts.mono, fontSize: fontSize.sm, color: c.inkSoft, fontVariantNumeric: 'tabular-nums' }}>
        {zeitMarke(erst.zeitpunkt, kz.takt, lang)}: {wertText(erst.wert, kz, lang)} · {zeitMarke(letzt.zeitpunkt, kz.takt, lang)}: <strong style={{ color: c.ink }}>{wertText(letzt.wert, kz, lang)}</strong>
        {prozentText && (
          <>
            {' '}
            · <strong style={{ color: c.ink }}>{prozentText}</strong>
          </>
        )}
        <span style={{ display: 'block', marginTop: spacing.xs, fontSize: fontSize.xs, color: c.muted }}>{t('saVerlaufAchse')}</span>
      </figcaption>
    </figure>
  )
}

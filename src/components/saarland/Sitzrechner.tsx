import { useMemo, useState } from 'react'
import { useTheme } from '../../design-system'
import { fonts, fontSize, lineHeight, radius, spacing } from '../../design-system/tokens'
import { PARTY_LABELS, partyColorsForTheme, partyTextColorsForTheme } from '../../pages/elections/partyColors'
import { sitzKoalitionen } from '../../pages/elections/resultMath'
import { SeatCoalitions } from '../../pages/elections/SeatCoalitions'
import type { Ergebnis } from '../../pages/elections/pollTypes'
import { fuelle } from '../europa/format'
import { dhondt, LTW_SAARLAND, summe } from './sitze'
import { WAHL_KENNZAHL } from './wahlen'
import { wertZahl } from './werte'

export type Vorlage = { schluessel: string; label: string; werte: Record<string, number> }

export type SitzrechnerProps = {
  /** Parteien in der Reihenfolge der Zeilen. */
  parteien: string[]
  /** Vorbelegungen: Umfragestand, Ergebnis 2022. Die erste ist der Start. */
  vorlagen: Vorlage[]
}

const SCHRITT = 0.5
const MAX = 60

/**
 * Sitzrechner fuer den Landtag: Prozent je Partei eintippen oder schieben,
 * darunter sofort die Sitze nach d'Hondt (51 Sitze, 5-Prozent-Huerde), die
 * Mehrheitslinie bei 26 und alle rechnerischen Mehrheiten. Eine Grafik, eine
 * Frage: Wer koennte nach dem 18. April 2027 regieren.
 */
export function Sitzrechner({ parteien, vorlagen }: SitzrechnerProps) {
  const { c, t, lang, theme } = useTheme()
  const dunkel = theme === 'dark'
  const flaeche = partyColorsForTheme(dunkel)
  const schrift = partyTextColorsForTheme(dunkel)
  const [vorlage, setVorlage] = useState(vorlagen[0]?.schluessel ?? '')
  const [anteile, setAnteile] = useState<Record<string, number>>(() => ({ ...(vorlagen[0]?.werte ?? {}) }))

  const verteilung = useMemo(() => dhondt(anteile), [anteile])
  const gesamt = summe(anteile)
  const sitzeVon = new Map(verteilung.sitze.map((s) => [s.partei, s.sitze]))

  // Rechnerische Mehrheiten ueber dieselbe Logik wie das Wahlergebnis
  const koalitionen = useMemo(() => {
    const ergebnis: Ergebnis = {
      status: 'vorlaeufig',
      stand: null,
      wahlbeteiligung: null,
      sitze_gesamt: verteilung.gesamt,
      quelle: { name: null, url: null },
      parteien: verteilung.sitze.map((s) => ({ kuerzel: s.partei, prozent: s.anteil, stimmen: null, sitze: s.sitze, sitze_direkt: null, sitze_liste: null })),
    }
    return sitzKoalitionen(ergebnis)
  }, [verteilung])

  const setzeWert = (partei: string, roh: string) => {
    const v = Number(roh.replace(',', '.'))
    setVorlage('')
    setAnteile((a) => ({ ...a, [partei]: Number.isFinite(v) ? Math.max(0, Math.min(MAX, v)) : 0 }))
  }
  const waehleVorlage = (v: Vorlage) => {
    setVorlage(v.schluessel)
    setAnteile({ ...v.werte })
  }

  const name = (p: string) => PARTY_LABELS[p]?.[lang] ?? p
  const eingabeStil = {
    fontFamily: fonts.mono,
    fontSize: fontSize.sm,
    fontVariantNumeric: 'tabular-nums',
    width: '5.5em',
    minHeight: 40,
    padding: `0 ${spacing.sm}px`,
    border: `1px solid ${c.border}`,
    borderRadius: radius.md,
    background: c.inputBg,
    color: c.ink,
    textAlign: 'right',
  } as const

  return (
    <div style={{ display: 'grid', gap: spacing.lg }}>
      {vorlagen.length > 1 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: spacing.sm, alignItems: 'center' }}>
          <span style={{ fontFamily: fonts.mono, fontSize: fontSize.xs, color: c.muted }}>{t('saRechnerVorbelegen')}</span>
          {vorlagen.map((v) => {
            const aktiv = v.schluessel === vorlage
            return (
              <button
                key={v.schluessel}
                type="button"
                onClick={() => waehleVorlage(v)}
                aria-pressed={aktiv}
                style={{
                  fontFamily: fonts.mono,
                  fontSize: fontSize.xs,
                  fontWeight: aktiv ? 700 : 400,
                  minHeight: 36,
                  padding: `0 ${spacing.md}px`,
                  border: `1px solid ${aktiv ? c.red : c.border}`,
                  borderRadius: radius.lg,
                  background: c.bg,
                  color: aktiv ? c.red : c.ink,
                  cursor: 'pointer',
                }}
              >
                {v.label}
              </button>
            )
          })}
        </div>
      )}

      {/* Eingabe je Partei: Schieber, Zahl, Sitze */}
      <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: spacing.sm }}>
        {parteien.map((p) => {
          const v = anteile[p] ?? 0
          const sitze = sitzeVon.get(p)
          const unter = v > 0 && v < LTW_SAARLAND.huerde
          const id = `sitz-${p}`
          return (
            <li key={p} style={{ display: 'grid', gridTemplateColumns: 'minmax(64px, 6em) minmax(0, 1fr) auto auto', columnGap: spacing.md, alignItems: 'center' }}>
              <label htmlFor={id} style={{ fontFamily: fonts.mono, fontSize: fontSize.xs, fontWeight: 700, color: schrift[p] ?? c.ink, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {name(p)}
              </label>
              <input
                type="range"
                min={0}
                max={MAX}
                step={SCHRITT}
                value={v}
                onChange={(e) => setzeWert(p, e.target.value)}
                aria-label={`${name(p)} ${t('saRechnerProzent')}`}
                style={{ width: '100%', accentColor: flaeche[p] ?? c.red, minHeight: 40, margin: 0 }}
              />
              <input id={id} type="number" inputMode="decimal" min={0} max={MAX} step={SCHRITT} value={v} onChange={(e) => setzeWert(p, e.target.value)} style={eingabeStil} />
              <span
                style={{ fontFamily: fonts.mono, fontSize: fontSize.md, fontWeight: 700, fontVariantNumeric: 'tabular-nums', minWidth: '4.5em', textAlign: 'right', color: sitze ? c.ink : c.subtle }}
                aria-live="polite"
              >
                {sitze ? fuelle(t('saRechnerSitze'), { n: sitze }) : unter ? t('saRechnerUnterHuerde') : '–'}
              </span>
            </li>
          )
        })}
      </ol>

      {/* Sitzbalken: 51 Sitze, Linie bei der Mehrheit */}
      <figure style={{ margin: 0 }}>
        <div style={{ position: 'relative', height: 28 }}>
          <div style={{ position: 'absolute', inset: 0, display: 'flex', border: `1px solid ${c.border}`, background: c.bgHover, overflow: 'hidden' }} aria-hidden>
            {verteilung.sitze.map((s) => (
              <span key={s.partei} style={{ width: `${(s.sitze / verteilung.gesamt) * 100}%`, background: flaeche[s.partei] ?? flaeche.other, borderRight: `1px solid ${c.bg}` }} />
            ))}
          </div>
          <span
            aria-hidden
            style={{ position: 'absolute', top: -4, bottom: -4, left: `${(verteilung.mehrheit / verteilung.gesamt) * 100}%`, width: 2, background: c.ink }}
          />
        </div>
        <figcaption style={{ marginTop: spacing.sm, fontFamily: fonts.mono, fontSize: fontSize.xs, lineHeight: lineHeight.normal, color: c.muted }}>
          {verteilung.sitze.map((s) => `${name(s.partei)} ${s.sitze}`).join(' · ')}
          {verteilung.sitze.length > 0 && ' · '}
          {fuelle(t('saRechnerMehrheit'), { mehrheit: verteilung.mehrheit, gesamt: verteilung.gesamt })}
          {verteilung.draussen.length > 0 && (
            <>
              {' · '}
              {fuelle(t('saRechnerDraussen'), { parteien: verteilung.draussen.map((d) => `${name(d.partei)} ${wertZahl(d.anteil, WAHL_KENNZAHL, lang)} %`).join(', ') })}
            </>
          )}
        </figcaption>
        {gesamt > 100.05 && (
          <p role="status" style={{ margin: `${spacing.sm}px 0 0`, fontFamily: fonts.body, fontSize: fontSize.sm, color: c.red }}>
            {fuelle(t('saRechnerUeber100'), { summe: wertZahl(gesamt, WAHL_KENNZAHL, lang) })}
          </p>
        )}
      </figure>

      <div>
        <h3 style={{ margin: `0 0 ${spacing.sm}px`, fontFamily: fonts.display, fontSize: fontSize.md, fontWeight: 700, color: c.ink }}>{t('electionPollsCoalitions')}</h3>
        <SeatCoalitions koalitionen={koalitionen} mehrheit={verteilung.mehrheit} lang={lang} t={t} />
      </div>

      <p style={{ margin: 0, fontFamily: fonts.body, fontSize: fontSize.sm, lineHeight: lineHeight.normal, color: c.muted, maxWidth: '62ch' }}>{t('saRechnerMethode')}</p>
    </div>
  )
}

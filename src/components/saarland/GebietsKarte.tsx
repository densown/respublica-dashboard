import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTheme } from '../../design-system'
import { fonts, fontSize } from '../../design-system/tokens'
import type { GebietsKarte as Karte } from './typen'

export type GebietsKarteProps = {
  karte: Karte
  /** Flaechenfarbe eines Gebiets. Ohne Wert: Papier ohne Daten. */
  farbe?: (ags: string) => string | null | undefined
  /** Kurze Zahl auf dem Gebiet, nur wo es gross genug ist. */
  beschriftung?: (ags: string) => string | null | undefined
  /** Text fuer Vorlesehilfen und Tooltip, etwa "Voelklingen: 1.234 je km2". */
  ariaText?: (ags: string) => string
  /** Ziel eines Tipps. Ohne Angabe ist die Karte nur Bild. */
  pfad?: (ags: string) => string
  /** Dieses Gebiet hervorheben (Lagekarte im Steckbrief). */
  hervor?: string
  /** Lagekarte: keine Links, keine Beschriftung, Kreise nur als Linien. */
  still?: boolean
  schmal?: boolean
  /** Zeile oben links: was die Zahlen bedeuten, mit Einheit. */
  kopf?: ReactNode
  ariaLabel: string
}

/**
 * Kreise oder Gemeinden eines Landes als SVG mit echten Grenzen, Muster
 * EuropaKarte. Die Kreisgrenzen liegen als zweite Linie darueber, damit sich
 * auf der Gemeindekarte die Kreise lesen lassen. Zahlen stehen als HTML ueber
 * der Karte, damit die Schrift auf dem Handy nicht mitschrumpft. Kleine
 * Gemeinden trifft kein Finger: dafuer gibt es Suche und Liste darunter.
 */
export function GebietsKarte({ karte, farbe, beschriftung, ariaText, pfad, hervor, still, schmal, kopf, ariaLabel }: GebietsKarteProps) {
  const { c } = useTheme()
  const navigate = useNavigate()
  const grenze = karte.ebene === 'kreis' ? 0 : schmal ? 0.012 : 0.006
  const aktiv = !still && !!pfad

  return (
    <div style={{ position: 'relative', width: '100%', aspectRatio: `${karte.breite} / ${karte.hoehe}` }}>
      <svg
        viewBox={`0 0 ${karte.breite} ${karte.hoehe}`}
        role={aktiv ? 'group' : 'img'}
        aria-label={ariaLabel}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block' }}
      >
        {karte.gebiete.map((g) => {
          const leer = `color-mix(in srgb, ${c.ink} 8%, ${c.bg})`
          const fuellung = still ? (g.ags === hervor ? c.red : leer) : (farbe?.(g.ags) ?? leer)
          const form = (
            <path
              d={g.d}
              fill={fuellung}
              stroke={c.bg}
              strokeWidth={karte.ebene === 'kreis' ? 1.5 : 0.8}
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          )
          if (!aktiv) return <g key={g.ags}>{form}</g>
          const text = ariaText?.(g.ags) ?? g.name
          const ziel = pfad!(g.ags)
          return (
            <a
              key={g.ags}
              href={ziel}
              aria-label={text}
              className="rp-kartenland"
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey) return
                e.preventDefault()
                navigate(ziel)
              }}
            >
              <title>{text}</title>
              {form}
            </a>
          )
        })}
        {/* Kreisgrenzen als Linie darueber, ohne Flaeche, damit sie keinen Tipp fangen */}
        {karte.ebene === 'gemeinde' &&
          karte.kreise.map((k) => (
            <path
              key={`kreis${k.ags}`}
              d={k.d}
              fill="none"
              stroke={c.ink}
              strokeOpacity={0.55}
              strokeWidth={1.4}
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
              pointerEvents="none"
            />
          ))}
        {hervor &&
          !still &&
          karte.gebiete
            .filter((g) => g.ags === hervor)
            .map((g) => (
              <path
                key={`hervor${g.ags}`}
                d={g.d}
                fill="none"
                stroke={c.ink}
                strokeWidth={2.2}
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
                pointerEvents="none"
              />
            ))}
      </svg>
      {!still &&
        beschriftung &&
        karte.gebiete
          .filter((g) => g.flaeche >= grenze)
          .map((g) => {
            const text = beschriftung(g.ags)
            if (!text) return null
            return (
              <span
                key={g.ags}
                aria-hidden
                style={{
                  position: 'absolute',
                  left: `${g.x * 100}%`,
                  top: `${g.y * 100}%`,
                  transform: 'translate(-50%, -50%)',
                  pointerEvents: 'none',
                  fontFamily: fonts.mono,
                  fontWeight: 700,
                  fontSize: schmal ? fontSize.micro : fontSize.xs,
                  fontVariantNumeric: 'tabular-nums',
                  color: c.ink,
                  whiteSpace: 'nowrap',
                  textShadow: `0 0 3px ${c.bg}, 0 0 3px ${c.bg}`,
                }}
              >
                {text}
              </span>
            )
          })}
      {kopf && (
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            maxWidth: '46%',
            fontFamily: fonts.mono,
            fontSize: fontSize.xs,
            lineHeight: 1.4,
            color: c.ink,
            pointerEvents: 'none',
          }}
        >
          {kopf}
        </div>
      )}
    </div>
  )
}

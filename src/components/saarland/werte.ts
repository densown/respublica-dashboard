/**
 * Zahlen und Farben des Gemeindeatlas. Eine Stelle, damit Karte, Legende,
 * Steckbrief und Liste denselben Wert gleich schreiben und gleich faerben.
 */
import type { ThemeColors } from '../../design-system/tokens'
import type { Sprache } from '../europa/format'
import type { KartenSkala, Kennzahl } from './typen'

/** Wert mit den Nachkommastellen der Kennzahl, ohne Einheit. */
export function wertZahl(v: number | null | undefined, k: Pick<Kennzahl, 'dezimalen'>, lang: Sprache): string {
  if (v == null) return '–'
  return v.toLocaleString(lang === 'de' ? 'de-DE' : 'en-GB', {
    minimumFractionDigits: k.dezimalen,
    maximumFractionDigits: k.dezimalen,
  })
}

/** Wert mit Einheit: "1.234,5 je km²", "12,3 %". */
export function wertText(v: number | null | undefined, k: Pick<Kennzahl, 'dezimalen' | 'einheit'>, lang: Sprache): string {
  const z = wertZahl(v, k, lang)
  if (v == null || !k.einheit) return z
  return k.einheit === '%' ? `${z} %` : `${z} ${k.einheit}`
}

/** Stichtag oder Monat der Kennzahl als kurze Marke: "2024", "Okt. 2026". */
export function zeitMarke(iso: string | null | undefined, takt: Kennzahl['takt'], lang: Sprache): string {
  if (!iso) return ''
  const d = new Date(`${iso}T00:00:00`)
  const ort = lang === 'de' ? 'de-DE' : 'en-GB'
  if (takt === 'jahr' || takt === 'stichtag') return String(d.getFullYear())
  if (takt === 'quartal') return `Q${Math.floor(d.getMonth() / 3) + 1} ${d.getFullYear()}`
  return d.toLocaleDateString(ort, { month: 'short', year: 'numeric' })
}

/**
 * Fuenf Klassen nach Quintilen der Werte eines Zeitpunkts. Quintile statt
 * gleicher Spannen, damit ein Ausreisser (Saarbruecken) nicht alle anderen
 * Gemeinden in eine Klasse drueckt. Die Grenzen stehen in der Legende.
 */
export function klasse(v: number | null | undefined, s: KartenSkala | null): number | null {
  if (v == null || !s) return null
  if (v <= s.q20) return 0
  if (v <= s.q40) return 1
  if (v <= s.q60) return 2
  if (v <= s.q80) return 3
  return 4
}

export const KLASSEN = 5

/** Eine Farbe, fuenf Staerken: je hoeher die Klasse, desto mehr Rot auf dem Papier. */
export function klassenFarbe(k: number | null, c: ThemeColors): string {
  if (k == null) return c.mapLandNoData
  const anteil = [8, 20, 33, 47, 62][Math.max(0, Math.min(KLASSEN - 1, k))]
  return `color-mix(in srgb, ${c.red} ${anteil}%, ${c.cardBg})`
}

/** Grenzen der Klassen fuer die Legende: [min, q20, q40, q60, q80, max] */
export function klassenGrenzen(s: KartenSkala): number[] {
  return [s.min, s.q20, s.q40, s.q60, s.q80, s.max]
}

export const SAARLAND = '10'

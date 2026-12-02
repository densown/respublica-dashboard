/**
 * Wahlergebnisse im Gemeindeatlas: welche Wahlen und Kenngroessen die Karte
 * einfaerben kann, wie ein Wert aus /api/wahlen aussieht und wie er geschrieben
 * wird. Die Daten kommen aus GERDA (Zeilen mit ebene = 'gemeinde', Schritt 1.4).
 */
import type { I18nKey } from '../../design-system/i18n'
import type { Sprache } from '../europa/format'
import type { Quelle } from '../europa/typen'
import { MAIN_PARTIES, PARTY_LABELS } from '../../pages/elections/partyColors'
import type { KartenSkala, Kennzahl } from './typen'

/** Wahlarten mit Gemeindeergebnissen, in der Reihenfolge der Auswahl. */
export const WAHL_TYPEN = ['state', 'federal', 'european', 'municipal'] as const
export type WahlTyp = (typeof WAHL_TYPEN)[number]

/** Name der Wahlart als Uebersetzungsschluessel. */
export const WAHL_TYP_KEY: Record<WahlTyp, I18nKey> = {
  state: 'saWahl_state',
  federal: 'saWahl_federal',
  european: 'saWahl_european',
  municipal: 'saWahl_municipal',
}

/** Was die Karte zeigen kann: staerkste Partei, Beteiligung oder ein Parteianteil. */
export const WAHL_METRIKEN = ['winning_party', 'turnout', ...MAIN_PARTIES] as const
export type WahlMetrik = (typeof WAHL_METRIKEN)[number]

/** Kennung in der Adresse: ?kennzahl=wahl:turnout */
export const WAHL_PRAEFIX = 'wahl:'

export function wahlMetrikAus(param: string | null): WahlMetrik | null {
  if (!param || !param.startsWith(WAHL_PRAEFIX)) return null
  const m = param.slice(WAHL_PRAEFIX.length)
  return (WAHL_METRIKEN as readonly string[]).includes(m) ? (m as WahlMetrik) : null
}

export function wahlTypAus(param: string | null, vorgabe: WahlTyp = 'state'): WahlTyp {
  return param && (WAHL_TYPEN as readonly string[]).includes(param) ? (param as WahlTyp) : vorgabe
}

export type WahlKartenZeile = {
  ags: string
  ags_name: string
  value: string | number | null
  winning_party: string | null
  turnout: number | null
}

/** Eine Wahl eines Gebiets aus /api/wahlen/region/:ags. Anteile als 0 bis 1 oder schon in Prozent. */
export type WahlZeile = {
  year: number
  typ: string
  election_date: string | null
  turnout: number | null
  winning_party: string | null
  [partei: string]: string | number | null
}

export type WahlRegion = { ags: string; ags_name: string; state_name: string | null; elections: WahlZeile[] }

/** GERDA liefert Anteile meist als Dezimalzahl 0 bis 1, Werte ueber 1 sind schon Prozent. */
export function prozent(raw: number | string | null | undefined): number | null {
  if (raw == null || raw === '') return null
  const n = typeof raw === 'number' ? raw : Number(raw)
  if (!Number.isFinite(n)) return null
  return n >= 0 && n <= 1 ? n * 100 : n
}

/** Die Kennzahl-Beschreibung, mit der werte.ts Wahlwerte schreibt: eine Nachkommastelle, Prozent, Jahr. */
export const WAHL_KENNZAHL: Pick<Kennzahl, 'dezimalen' | 'einheit' | 'takt'> = { dezimalen: 1, einheit: '%', takt: 'jahr' }

export function parteiName(slug: string | null | undefined, lang: Sprache): string {
  if (!slug) return '–'
  return PARTY_LABELS[slug]?.[lang] ?? slug
}

/** Quintile ueber die Werte einer Karte, gleiches Schema wie /api/regional/karte. */
export function skalaAus(werte: (number | null)[]): KartenSkala | null {
  const v = werte.filter((x): x is number => x != null && Number.isFinite(x)).sort((a, b) => a - b)
  if (v.length < 2) return null
  const q = (p: number) => v[Math.min(v.length - 1, Math.max(0, Math.ceil(p * v.length) - 1))]
  return {
    min: v[0],
    max: v[v.length - 1],
    q20: q(0.2),
    q40: q(0.4),
    q60: q(0.6),
    q80: q(0.8),
    mittel: v.reduce((s, x) => s + x, 0) / v.length,
  }
}

/** Parteien einer Wahlzeile mit Anteil, groesster zuerst, Sonstige zuletzt. */
export function parteiAnteile(z: WahlZeile): { partei: string; anteil: number }[] {
  const aus: { partei: string; anteil: number }[] = []
  for (const p of [...MAIN_PARTIES, 'freie_waehler', 'piraten', 'die_partei', 'npd', 'other']) {
    const a = prozent(z[p] as number | string | null | undefined)
    if (a != null && a > 0) aus.push({ partei: p, anteil: a })
  }
  aus.sort((a, b) => (a.partei === 'other' ? 1 : b.partei === 'other' ? -1 : b.anteil - a.anteil))
  return aus
}

/** Quelle fuer jede Wahlansicht im Atlas. Lizenz CC BY 4.0, Nennung ist Pflicht. */
export const GERDA: Quelle = {
  slug: 'gerda',
  name: 'GERDA, German Election Database',
  daten: 'Landes- und Bundeswahlleitungen',
  url: 'https://www.german-elections.com/',
  lizenz: 'CC BY 4.0',
  lizenz_url: 'https://creativecommons.org/licenses/by/4.0/',
}

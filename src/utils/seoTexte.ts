import { anzeigeTitel, ueberBeschlussempfehlung } from '../components/bundestag/abstimmungText'
import { shortFraktionName } from '../components/bundestag/fraktion'
import { kiText } from './kiText'

/**
 * Titel und Beschreibungen der Einzelseiten fuer Suchergebnisse.
 *
 * Dieselben Muster setzt die API in die ausgelieferte index.html
 * (respublica-api, api/routes/seiten.js). Google liest beides: erst das
 * HTML, nach dem Rendern den Titel aus useSeo. Weichen sie ab, nimmt Google
 * mal den einen, mal den anderen. Aendern also immer an beiden Stellen, die
 * Tests dort (api/test/seiten.test.js) nennen die erwarteten Saetze.
 *
 * Nur Deutsch: Die Seiten sind unter einer Adresse deutsch indexiert, und
 * die App startet auf Deutsch. Wer auf Englisch umstellt, behaelt die
 * bisherigen englischen Texte (siehe die Seiten).
 *
 * Grundsatz: vorne, wonach Leute suchen (Gesetz, Thema, Name), dahinter,
 * was sie hier bekommen. Beschreibungen beginnen mit Ergebnis oder Zahl.
 */

const MONATE = [
  'Januar', 'Februar', 'März', 'April', 'Mai', 'Juni',
  'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember',
]

/** Google zeigt etwa 150 bis 160 Zeichen, mobil mehr. */
const BESCHREIBUNG_MAX = 200

/** Auf ganze Woerter kuerzen, wie kuerzen() in der API. */
export function kuerzen(text: string | null | undefined, max: number): string {
  const t = String(text ?? '').replace(/\s+/g, ' ').trim()
  if (t.length <= max) return t
  const schnitt = t.slice(0, max - 1)
  const ende = schnitt.lastIndexOf(' ')
  return `${schnitt.slice(0, ende > max * 0.6 ? ende : schnitt.length).replace(/[,;:.\s]+$/, '')}…`
}

/** "Mai 2026" aus "2026-05-04". */
export function monatJahr(iso: string | null | undefined): string {
  const m = /^(\d{4})-(\d{2})/.exec(String(iso ?? ''))
  if (!m) return ''
  const monat = MONATE[Number(m[2]) - 1]
  return monat ? `${monat} ${m[1]}` : ''
}

/** "4. Mai 2026", wie datumLang() in der API. */
function datumDe(iso: string | null | undefined): string {
  if (!iso) return ''
  const d = new Date(`${String(iso).slice(0, 10)}T12:00:00Z`)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleDateString('de-DE', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
}

const zahlDe = (n: number) => Number(n || 0).toLocaleString('de-DE')

function fraktionKurz(roh: string | null | undefined): string {
  return roh ? shortFraktionName(roh) : ''
}

/** "Verfassungsschutz begrenzen (Änderungsantrag): So stimmten die Fraktionen" */
export function titelAbstimmung(pollTitel: string): string {
  return `${kuerzen(anzeigeTitel(pollTitel).trim(), 80)}: So stimmten die Fraktionen`
}

export function beschreibungAbstimmung(a: {
  pollTitel: string
  angenommen?: boolean | null
  ja: number
  nein: number
  datum?: string | null
  kurztext?: string | null
}): string {
  let wort: string
  if (ueberBeschlussempfehlung(a.pollTitel)) {
    wort = a.ja > a.nein ? 'Beschlussempfehlung angenommen' : 'Beschlussempfehlung abgelehnt'
  } else {
    wort = (a.angenommen ?? a.ja > a.nein) ? 'Angenommen' : 'Abgelehnt'
  }
  const am = a.datum ? ` am ${datumDe(a.datum)}` : ''
  const kern = `${wort}${am} mit ${zahlDe(a.ja)} zu ${zahlDe(a.nein)} Stimmen. Wer wie stimmte, nach Fraktion und Abgeordneten.`
  const zusatz = kiText(a.kurztext)
  return kuerzen(zusatz ? `${kern} ${zusatz}` : kern, BESCHREIBUNG_MAX)
}

/** "Futtermittelverordnung: Was sich ändert (Mai 2026)" */
export function titelGesetz(name: string, datum?: string | null): string {
  const wann = monatJahr(datum)
  return `${kuerzen(name, 70)}: Was sich ändert${wann ? ` (${wann})` : ''}`
}

export function beschreibungGesetz(g: {
  name: string
  datum?: string | null
  zusammenfassung?: string | null
}): string {
  const text = kiText(g.zusammenfassung)
  const lang = datumDe(g.datum)
  if (text) return kuerzen(`${lang ? `Änderung vom ${lang}: ` : ''}${text}`, BESCHREIBUNG_MAX)
  return kuerzen(
    `Was sich am Gesetz ${g.name} geändert hat${lang ? `, Stand ${lang}` : ''}, mit Fundstelle und Wortlaut im Vergleich.`,
    BESCHREIBUNG_MAX,
  )
}

/** "Alexander Arpaschi (AfD): Abstimmungen und Anfragen im Bundestag" */
export function titelAbgeordnete(name: string, fraktion?: string | null): string {
  const f = fraktionKurz(fraktion)
  return `${name}${f ? ` (${f})` : ''}: Abstimmungen und Anfragen im Bundestag`
}

export function beschreibungAbgeordnete(p: {
  name: string
  fraktion?: string | null
  teilgenommen: number
  gesamt: number
}): string {
  const f = fraktionKurz(p.fraktion)
  const wer = `${p.name}${f ? ` (${f})` : ''}`
  const teilnahme =
    p.gesamt > 0
      ? `${wer} hat an ${zahlDe(p.teilgenommen)} von ${zahlDe(p.gesamt)} namentlichen Abstimmungen im Bundestag teilgenommen. `
      : `${wer} im Bundestag. `
  return kuerzen(
    `${teilnahme}Alle Stimmen, Abweichungen von der eigenen Fraktion und Kleine Anfragen auf einen Blick.`,
    BESCHREIBUNG_MAX,
  )
}

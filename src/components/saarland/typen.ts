/** Antworten der Regional-Endpunkte (respublica-api, Migration 025) und die Gebietskarte. */

import type { Quelle } from '../europa/typen'

export type RegionQuelle = Quelle & {
  herausgeber?: string | null
  /** Letzter erfolgreicher Abruf, ISO. */
  stand: string | null
}

export type Ebene = 'land' | 'kreis' | 'gemeinde'

export type Region = {
  ags: string
  ebene: Ebene
  name: string
  typ: string | null
  land: string
  kreis: string | null
  flaeche_km2: number | null
  einwohner: number | null
  einwohner_stand: string | null
  lat: number | null
  lon: number | null
  gueltig_bis: string | null
}

export type RegionenListe = { land: string; ebene: Ebene; regionen: Region[] }

export type Treffer = {
  ags: string
  ebene: Ebene
  name: string
  typ: string | null
  land: string
  kreis: string | null
  einwohner: number | null
  plz: string | null
}

export type Suche = { q: string; treffer: Treffer[] }

export type Kennzahl = {
  slug: string
  name: string
  einheit: string | null
  dezimalen: number
  takt: 'monat' | 'quartal' | 'jahr' | 'stichtag'
  ebene_min: 'kreis' | 'gemeinde'
  bereich: string | null
  beschreibung: string | null
  sortierung: number
}

export type KennzahlImKatalog = Kennzahl & {
  von: string | null
  bis: string | null
  zeitpunkte: number
  quelle: RegionQuelle | null
}

export type Katalog = { land: string | null; kennzahlen: KennzahlImKatalog[] }

export type KartenSkala = { min: number; max: number; q20: number; q40: number; q60: number; q80: number; mittel: number }

export type KartenWert = { ags: string; name: string; wert: number | null; wert_status: string | null }

export type Karte = {
  kennzahl: Kennzahl
  land: string
  ebene: Ebene
  zeitpunkt: string
  zeitpunkte: string[]
  skala: KartenSkala | null
  gebiete: KartenWert[]
  quelle: RegionQuelle | null
}

export type SteckbriefKennzahl = Kennzahl & {
  quelle_slug: string | null
  wert: number | null
  wert_status: string | null
  zeitpunkt: string | null
  vorwert: { wert: number | null; zeitpunkt: string | null } | null
  vergleich: { mittel: number | null; rang: number; von: number; ebene: Ebene; land: string } | null
  quelle: RegionQuelle | null
}

export type Steckbrief = {
  region: Region
  uebergeordnet: { ags: string; ebene: Ebene; name: string; typ: string | null }[]
  nachbarn_im_kreis: { ags: string; name: string; typ: string | null; einwohner: number | null }[]
  plz: string[]
  kennzahlen: SteckbriefKennzahl[]
  quelle_stammdaten: RegionQuelle | null
}

/** public/data/<ebene>-<land>.json, erzeugt von scripts/gemeinden-karte.mjs */
export type KartenGebiet = {
  ags: string
  name: string
  typ: string | null
  kreis: string | null
  d: string
  /** Mittelpunkt in Anteilen der Karte */
  x: number
  y: number
  /** Anteil an der Kartenflaeche */
  flaeche: number
}

export type GebietsKarte = {
  land: string
  ebene: 'kreis' | 'gemeinde'
  breite: number
  hoehe: number
  gebiete: KartenGebiet[]
  kreise: { ags: string; name: string; d: string }[]
}
